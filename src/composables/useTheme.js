import { ref, reactive, computed, readonly } from 'vue';
import { saveThemeOptions } from '../utils/api.js';
import { P5_BACKGROUNDS, getCharacterById, sanitizeImageUrl } from '../utils/p5Assets.js';

export const DEFAULT_THEME_OPTIONS = {
  layoutMode: 'grid', // 'grid' | 'compact'
  accentColor: 'crimson', // 'crimson' | 'royal' | 'velvet' | 'cyber'
  cardDensity: 'normal', // 'normal' | 'dense'
  p5Background: 'metaverse', // 'metaverse' | 'velvet' | 'calling' | 'none'
  heroCharacter: 'joker',
  showCharacterArt: true,
  useCustomHeroArt: true,
  customHeroArtUrl: '',
  showHalftone: true,
  showSparklines: true,
  showGpuBadges: true,
};

const ACCENT_PALETTES = {
  crimson: {
    primary: '#E60012',
    primaryStrong: '#FF172B',
    primaryDark: '#99000C',
    secondary: '#FFE600',
    glow: 'rgba(230, 0, 18, 0.35)',
  },
  royal: {
    primary: '#D99B00',
    primaryStrong: '#FFB800',
    primaryDark: '#8F6200',
    secondary: '#E60012',
    glow: 'rgba(217, 155, 0, 0.35)',
  },
  velvet: {
    primary: '#2563EB',
    primaryStrong: '#3B82F6',
    primaryDark: '#1E3A8A',
    secondary: '#FFE600',
    glow: 'rgba(37, 99, 235, 0.35)',
  },
  cyber: {
    primary: '#00A8CC',
    primaryStrong: '#00E5FF',
    primaryDark: '#006B84',
    secondary: '#A3E635',
    glow: 'rgba(0, 229, 255, 0.3)',
  },
};

const themeOptions = reactive({ ...DEFAULT_THEME_OPTIONS });
// The Worker replaces the entire theme_options object on save. Keep other
// themes' keys out of our editable draft, but include them in the next write.
let storedOptions = {};
// Keep the tab's preview out of the saved options and the admin settings draft.
const temporaryCharacterId = ref(null);
const hasTemporaryCharacter = computed(() => temporaryCharacterId.value !== null);
const activeCharacter = computed(() => getCharacterById(temporaryCharacterId.value ?? themeOptions.heroCharacter));
const savedCustomCover = computed(() => themeOptions.useCustomHeroArt ? themeOptions.customHeroArtUrl : '');
const activeCustomCover = computed(() => hasTemporaryCharacter.value ? '' : savedCustomCover.value);

function setTemporaryCharacter(id) {
  if (id == null || (id === themeOptions.heroCharacter && !savedCustomCover.value)) {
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

/**
 * Strictly obeys AGENTS.md:
 * Backend /api/config background_image ALWAYS takes precedence over built-in P5 background.
 * Only when backend background_image is not set does the built-in P5 artwork serve as background.
 */
const effectiveBackgroundUrl = computed(() => {
  if (backendBackgroundImage.value) {
    return backendBackgroundImage.value;
  }
  const preset = P5_BACKGROUNDS[themeOptions.p5Background] || P5_BACKGROUNDS.metaverse;
  return preset.url || '';
});

export function applyDomTheme() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', resolvedMode.value);
  root.setAttribute('data-halftone', themeOptions.showHalftone ? 'on' : 'off');
  root.setAttribute('data-density', themeOptions.cardDensity || 'normal');

  const palette = ACCENT_PALETTES[themeOptions.accentColor] || ACCENT_PALETTES.crimson;
  root.style.setProperty('--p5-accent', palette.primary);
  root.style.setProperty('--p5-accent-bright', palette.primaryStrong);
  root.style.setProperty('--p5-accent-dark', palette.primaryDark);
  root.style.setProperty('--p5-secondary', palette.secondary);
  root.style.setProperty('--p5-accent-glow', palette.glow);

  const bgUrl = effectiveBackgroundUrl.value;
  if (bgUrl) {
    const safeUrl = bgUrl.replace(/"/g, '%22');
    root.style.setProperty('--p5-bg-image', `url("${safeUrl}")`);
    root.setAttribute('data-has-bg', 'true');
    root.setAttribute('data-bg-source', backendBackgroundImage.value ? 'backend' : 'p5-builtin');
  } else {
    root.style.removeProperty('--p5-bg-image');
    root.setAttribute('data-has-bg', 'false');
    root.setAttribute('data-bg-source', 'none');
  }
}

function normalizeThemeOptions(raw) {
  const opts = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const defaults = DEFAULT_THEME_OPTIONS;
  return {
    layoutMode: opts.layoutMode === 'compact' ? 'compact' : defaults.layoutMode,
    accentColor: Object.hasOwn(ACCENT_PALETTES, opts.accentColor) ? opts.accentColor : defaults.accentColor,
    cardDensity: opts.cardDensity === 'dense' ? 'dense' : defaults.cardDensity,
    p5Background: Object.hasOwn(P5_BACKGROUNDS, opts.p5Background) ? opts.p5Background : defaults.p5Background,
    heroCharacter: getCharacterById(opts.heroCharacter).id,
    showCharacterArt: typeof opts.showCharacterArt === 'boolean' ? opts.showCharacterArt : defaults.showCharacterArt,
    customHeroArtUrl: sanitizeImageUrl(opts.customHeroArtUrl),
    // Preserve existing custom covers until the administrator selects an inbuilt portrait.
    useCustomHeroArt: opts.useCustomHeroArt !== false,
    showHalftone: typeof opts.showHalftone === 'boolean' ? opts.showHalftone : defaults.showHalftone,
    showSparklines: typeof opts.showSparklines === 'boolean' ? opts.showSparklines : defaults.showSparklines,
    showGpuBadges: typeof opts.showGpuBadges === 'boolean' ? opts.showGpuBadges : defaults.showGpuBadges,
  };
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
  storedOptions = options && typeof options === 'object' && !Array.isArray(options) ? { ...options } : {};
  Object.assign(themeOptions, normalizeThemeOptions(storedOptions));
  temporaryCharacterId.value = null;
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

// Changing the list layout leaves the cover and server portraits intact.
function setLayoutMode(mode) {
  if (mode === 'grid' || mode === 'compact') themeOptions.layoutMode = mode;
}

export async function persistThemeOptions(nextOptions) {
  const payload = { ...storedOptions, ...normalizeThemeOptions(nextOptions) };
  const result = await saveThemeOptions(payload);
  if (result?.success !== true) throw new Error(result?.message || 'Theme settings were not saved');
  storedOptions = result.theme_options ?? payload;
  const saved = normalizeThemeOptions(storedOptions);
  Object.assign(themeOptions, saved);
  temporaryCharacterId.value = null;
  applyDomTheme();
  return saved;
}

export function useTheme() {
  return {
    themeOptions: readonly(themeOptions),
    activeCharacter,
    activeCustomCover,
    hasTemporaryCharacter,
    setTemporaryCharacter,
    colorSchemePreference,
    resolvedMode,
    backgroundImage: backendBackgroundImage,
    effectiveBackgroundUrl,
    initThemeFromConfig,
    setColorSchemeMode,
    toggleColorScheme,
    setLayoutMode,
    persistThemeOptions,
    applyDomTheme,
  };
}
