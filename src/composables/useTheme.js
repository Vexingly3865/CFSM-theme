import { ref, computed, readonly, shallowRef, watch } from 'vue';
import { saveThemeOptions } from '../utils/api.js';
import { getPrimaryApiBase } from '../utils/config.js';
import { getCharacterById } from '../utils/p5Assets.js';

// The Worker replaces the whole object. Both editors must merge into the
// latest successful snapshot, including options belonging to other themes.
const storedOptions = shallowRef({});
let pendingSave = Promise.resolve();
const assetKeys = ['costPremiums', 'costIgnoredNodes', 'p5AssetRates', 'p5AssetRateDate',
  'renewalReminderDays', 'showCostSummary', 'showAssetOverview', 'showAssetRating'];
let adminChannel;

function pickOptions(options, keys) {
  return Object.fromEntries(keys.filter(key => Object.hasOwn(options, key)).map(key => [key, options[key]]));
}

// The API replaces the whole settings object. Keep open same-origin editor
// tabs in sync without additional config reads or persistent browser copies.
function syncAdminTabs(config) {
  adminChannel?.close();
  adminChannel = null;
  if (!config.authorization || typeof window === 'undefined' ||
      !window.BroadcastChannel || window.location.protocol === 'file:') return;
  adminChannel = new window.BroadcastChannel('p5-settings:' + getPrimaryApiBase().origin);
  adminChannel.onmessage = ({ data }) => {
    if (!data || typeof data !== 'object') return;
    const patch = pickOptions(data, [...assetKeys, 'heroCharacter']);
    storedOptions.value = { ...storedOptions.value, ...patch };
    if (patch.heroCharacter) savedCharacter.value = getCharacterById(patch.heroCharacter).id;
  };
}
const savedCharacter = ref('joker');
const temporaryCharacterId = ref(null);
// The admin picker can preview a draft without replacing a visitor's temporary choice.
const draftCharacterId = ref(null);
const hasTemporaryCharacter = computed(() =>
  temporaryCharacterId.value !== null && temporaryCharacterId.value !== savedCharacter.value
);
const activeCharacter = computed(() => getCharacterById(
  draftCharacterId.value ?? temporaryCharacterId.value ?? savedCharacter.value
));

function previewDefaultCharacter(id) {
  draftCharacterId.value = id == null ? null : getCharacterById(id).id;
}

// Single root handles both router views, native dialogs and SVG charts without
// remounting the dashboard, reloading any metrics or resetting active filters.
watch(() => activeCharacter.value.id, id => {
  if (typeof document !== 'undefined') document.documentElement.setAttribute('data-character', id);
}, { flush: 'sync' });

function setTemporaryCharacter(id) {
  if (id == null || id === savedCharacter.value) {
    temporaryCharacterId.value = null;
  } else if (getCharacterById(id).id === id) {
    temporaryCharacterId.value = id;
  }
}

const colorSchemePreference = ref('auto'); // 'dark' | 'light' | 'auto'
const systemPrefersDark = ref(
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : true
);
const backendBackgroundImage = ref('');

let mediaListenerAttached = false;

function attachSystemThemeListener() {
  if (mediaListenerAttached || typeof window === 'undefined' || !window.matchMedia) return;
  mediaListenerAttached = true;
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  systemPrefersDark.value = mq.matches;
  const handler = (e) => {
    systemPrefersDark.value = e.matches;
    applyDomTheme();
  };
  if (mq.addEventListener) {
    mq.addEventListener('change', handler);
  } else if (mq.addListener) {
    mq.addListener(handler);
  }
}

const resolvedMode = computed(() => {
  if (colorSchemePreference.value === 'dark') return 'dark';
  if (colorSchemePreference.value === 'light') return 'light';
  return systemPrefersDark.value ? 'dark' : 'light';
});

export function applyDomTheme() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', resolvedMode.value);
  root.setAttribute('data-character', activeCharacter.value.id);
  const bg = backendBackgroundImage.value;
  root.style.setProperty('--p5-bg-image', bg ? `url("${bg.replace(/"/g, '%22')}")` : 'none');
  root.setAttribute('data-bg-source', backendBackgroundImage.value ? 'backend' : 'p5-builtin');
}

export function initThemeFromConfig(sysConfig) {
  attachSystemThemeListener();

  const pref = String(sysConfig.preferred_theme || 'auto').toLowerCase();
  if (pref === 'dark' || pref === 'light') {
    colorSchemePreference.value = pref;
  } else {
    colorSchemePreference.value = 'auto';
  }

  backendBackgroundImage.value = sysConfig.background_image || '';

  const options = sysConfig.theme_options;
  storedOptions.value = options && typeof options === 'object' && !Array.isArray(options) ? { ...options } : {};
  syncAdminTabs(sysConfig);
  savedCharacter.value = getCharacterById(storedOptions.value.heroCharacter).id;
  temporaryCharacterId.value = null;
  draftCharacterId.value = null;
  applyDomTheme();
}

export function setColorSchemeMode(mode) {
  if (mode === 'dark' || mode === 'light' || mode === 'auto') {
    colorSchemePreference.value = mode;
    applyDomTheme();
  }
}

export function toggleColorScheme() {
  setColorSchemeMode(resolvedMode.value === 'dark' ? 'light' : 'dark');
}

function savePatch(patch) {
  const operation = pendingSave.then(async () => {
    // Check inside the queue so two identical saves produce one D1 write.
    const unchanged = Object.keys(patch).every(key =>
      JSON.stringify(patch[key]) === JSON.stringify(storedOptions.value[key]));
    if (unchanged) return;
    const payload = { ...storedOptions.value, ...patch };
    const result = await saveThemeOptions(payload);
    if (result?.success !== true) throw new Error(result?.message || 'Theme settings were not saved');
    storedOptions.value = { ...payload, ...result.theme_options };
    // Vue can wrap draft entries in proxies. Post only plain saved fields.
    const changed = pickOptions(storedOptions.value, Object.keys(patch));
    adminChannel?.postMessage(JSON.parse(JSON.stringify(changed)));
  });
  pendingSave = operation.catch(() => {});
  return operation;
}

export function persistAssetOptions(patch) {
  return savePatch(pickOptions(patch, assetKeys));
}

export async function persistThemeOptions(id) {
  if (getCharacterById(id).id !== id) throw new Error('Invalid theme character');
  await savePatch({ heroCharacter: id });
  savedCharacter.value = getCharacterById(storedOptions.value.heroCharacter).id;
  temporaryCharacterId.value = null;
  draftCharacterId.value = null;
}

export function useTheme() {
  return {
    savedCharacter: readonly(savedCharacter),
    storedOptions: readonly(storedOptions),
    persistAssetOptions,
    activeCharacter,
    hasTemporaryCharacter,
    setTemporaryCharacter,
    previewDefaultCharacter,
    resolvedMode,
    backgroundImage: readonly(backendBackgroundImage),
    initThemeFromConfig,
    toggleColorScheme,
    persistThemeOptions,
  };
}
