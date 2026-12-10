import { ref, reactive, computed } from 'vue';
import { saveThemeOptions } from '../utils/api.js';
import { P5_BACKGROUNDS, P5_CHARACTERS, sanitizeImageUrl } from '../utils/p5Assets.js';

export const DEFAULT_THEME_OPTIONS = {
  layoutMode: 'grid', // 'grid' | 'compact'
  accentColor: 'crimson', // 'crimson' | 'royal' | 'velvet' | 'cyber'
  cardDensity: 'normal', // 'normal' | 'dense'
  p5Background: 'metaverse', // 'metaverse' | 'velvet' | 'calling' | 'none'
  heroCharacter: 'joker', // 'joker' | 'oracle' | 'panther' | 'queen' | 'fox' | 'mona'
  showCharacterArt: true,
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

export function initThemeFromConfig(sysConfig) {
  attachSystemThemeListener();

  const pref = String(sysConfig.preferred_theme || 'auto').toLowerCase();
  if (pref === 'dark' || pref === 'light') {
    colorSchemePreference.value = pref;
  } else {
    colorSchemePreference.value = 'auto';
  }

  backendBackgroundImage.value = sysConfig.background_image || '';

  // Hydrate theme_options from /api/config (defaulting every key cleanly)
  const opts =
    sysConfig.theme_options && typeof sysConfig.theme_options === 'object' && !Array.isArray(sysConfig.theme_options)
      ? sysConfig.theme_options
      : {};

  themeOptions.layoutMode = opts.layoutMode === 'compact' ? 'compact' : DEFAULT_THEME_OPTIONS.layoutMode;
  themeOptions.accentColor = opts.accentColor in ACCENT_PALETTES ? opts.accentColor : DEFAULT_THEME_OPTIONS.accentColor;
  themeOptions.cardDensity = opts.cardDensity === 'dense' ? 'dense' : DEFAULT_THEME_OPTIONS.cardDensity;
  themeOptions.p5Background = opts.p5Background in P5_BACKGROUNDS ? opts.p5Background : DEFAULT_THEME_OPTIONS.p5Background;
  themeOptions.heroCharacter = opts.heroCharacter in P5_CHARACTERS ? opts.heroCharacter : DEFAULT_THEME_OPTIONS.heroCharacter;
  themeOptions.showCharacterArt =
    typeof opts.showCharacterArt === 'boolean' ? opts.showCharacterArt : DEFAULT_THEME_OPTIONS.showCharacterArt;
  themeOptions.customHeroArtUrl = sanitizeImageUrl(opts.customHeroArtUrl || '');
  themeOptions.showHalftone =
    typeof opts.showHalftone === 'boolean' ? opts.showHalftone : DEFAULT_THEME_OPTIONS.showHalftone;
  themeOptions.showSparklines =
    typeof opts.showSparklines === 'boolean' ? opts.showSparklines : DEFAULT_THEME_OPTIONS.showSparklines;
  themeOptions.showGpuBadges =
    typeof opts.showGpuBadges === 'boolean' ? opts.showGpuBadges : DEFAULT_THEME_OPTIONS.showGpuBadges;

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

export function updateLocalThemeOptions(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return;
  Object.assign(themeOptions, patch);
  applyDomTheme();
}

export async function persistThemeOptions(nextOptions) {
  const cleanPayload = {
    layoutMode: nextOptions.layoutMode === 'compact' ? 'compact' : 'grid',
    accentColor: nextOptions.accentColor in ACCENT_PALETTES ? nextOptions.accentColor : 'crimson',
    cardDensity: nextOptions.cardDensity === 'dense' ? 'dense' : 'normal',
    p5Background: nextOptions.p5Background in P5_BACKGROUNDS ? nextOptions.p5Background : 'metaverse',
    heroCharacter: nextOptions.heroCharacter in P5_CHARACTERS ? nextOptions.heroCharacter : 'joker',
    showCharacterArt: Boolean(nextOptions.showCharacterArt),
    customHeroArtUrl: sanitizeImageUrl(nextOptions.customHeroArtUrl || ''),
    showHalftone: Boolean(nextOptions.showHalftone),
    showSparklines: Boolean(nextOptions.showSparklines),
    showGpuBadges: Boolean(nextOptions.showGpuBadges),
  };

  // Persist to backend strictly via POST /api/theme_options
  await saveThemeOptions(cleanPayload);
  Object.assign(themeOptions, cleanPayload);
  applyDomTheme();
  return cleanPayload;
}

export function useTheme() {
  return {
    themeOptions,
    colorSchemePreference,
    resolvedMode,
    backgroundImage: backendBackgroundImage,
    effectiveBackgroundUrl,
    initThemeFromConfig,
    setColorSchemeMode,
    toggleColorScheme,
    updateLocalThemeOptions,
    persistThemeOptions,
    applyDomTheme,
  };
}
