import { ref, reactive, computed } from 'vue';
import { getConfig } from '../utils/api.js';
import { configureHttpAuth } from '../utils/http.js';
import { getMetaBackgroundImage, getMetaTitle, getPrimaryApiBase } from '../utils/config.js';

const DEFAULT_LIVE_MINUTES = 10;

// Older Workers can omit this field. An explicit zero always means unlimited.
export function liveTimeoutMinutes(value) {
  if (typeof value !== 'number' && !(typeof value === 'string' && value.trim())) return DEFAULT_LIVE_MINUTES;
  const minutes = Number(value);
  return Number.isFinite(minutes) && minutes >= 0 ? minutes : DEFAULT_LIVE_MINUTES;
}

const sysConfig = reactive({
  is_public: true,
  authorization: false,
  turnstile_enabled: false,
  turnstile_site_key: '',
  frontend_ws_timeout_minutes: DEFAULT_LIVE_MINUTES,
  show_three_net_details: false,
  preferred_theme: 'auto',
  default_language: 'zh',
  site_title: '',
  background_image: '',
  custom_head: '',
  custom_script: '',
  custom_ct_name: '',
  custom_cu_name: '',
  custom_cm_name: '',
  custom_bgp_name: '',
  node_1_name: '',
  node_2_name: '',
  node_3_name: '',
  node_4_name: '',
  theme_options: {},
  version: '',
  raw: {},
});

const configLoaded = ref(false);
const configLoading = ref(false);
const configError = ref(null);
// In-memory toggle so logged-in admins can reveal prices/assets on demand without exposing them on screenshots.
const adminBillingVisible = ref(false);
const showBilling = computed(() => sysConfig.authorization === true && adminBillingVisible.value === true);

export function toggleAdminBilling() {
  if (sysConfig.authorization === true) {
    adminBillingVisible.value = !adminBillingVisible.value;
  }
}

let loadPromise = null;
let customAssetsInjected = false;

function normalizeConfigPayload(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const merged = {
    ...(raw.config && typeof raw.config === 'object' ? raw.config : {}),
    ...(raw.sysConfig && typeof raw.sysConfig === 'object' ? raw.sysConfig : {}),
    ...(raw.site_options && typeof raw.site_options === 'object' ? raw.site_options : {}),
    ...raw,
  };
  return merged;
}

function injectCustomHeadAndScript(cfg) {
  if (customAssetsInjected || typeof document === 'undefined') return;
  customAssetsInjected = true;

  const customHead = cfg.custom_head || cfg.custom_css || '';
  if (typeof customHead === 'string' && customHead.trim()) {
    const trimmed = customHead.trim();
    if (trimmed.startsWith('<')) {
      const tpl = document.createElement('template');
      tpl.innerHTML = trimmed;
      const nodes = Array.from(tpl.content.childNodes);
      for (const node of nodes) {
        if (node.nodeName === 'SCRIPT') {
          const s = document.createElement('script');
          for (const attr of node.attributes || []) {
            s.setAttribute(attr.name, attr.value);
          }
          s.textContent = node.textContent;
          document.head.appendChild(s);
        } else {
          document.head.appendChild(node.cloneNode(true));
        }
      }
    } else {
      const style = document.createElement('style');
      style.setAttribute('data-cfsm-custom', 'true');
      style.textContent = trimmed;
      document.head.appendChild(style);
    }
  }

  const customScript = cfg.custom_script || cfg.custom_js || '';
  if (typeof customScript === 'string' && customScript.trim()) {
    const trimmed = customScript.trim();
    if (trimmed.startsWith('<script')) {
      const tpl = document.createElement('template');
      tpl.innerHTML = trimmed;
      const scripts = tpl.content.querySelectorAll('script');
      scripts.forEach((orig) => {
        const s = document.createElement('script');
        for (const attr of orig.attributes || []) {
          s.setAttribute(attr.name, attr.value);
        }
        s.textContent = orig.textContent;
        document.body.appendChild(s);
      });
    } else {
      const s = document.createElement('script');
      s.setAttribute('data-cfsm-custom-script', 'true');
      s.textContent = trimmed;
      document.body.appendChild(s);
    }
  }
}

/**
 * Fetches GET /api/config ONCE per entire page lifecycle and caches in memory.
 */
export function ensureConfigLoaded() {
  if (configLoaded.value) {
    return Promise.resolve(sysConfig);
  }
  if (loadPromise) {
    return loadPromise;
  }

  configLoading.value = true;
  configError.value = null;

  loadPromise = getConfig(getPrimaryApiBase())
    .then((raw) => {
      const cfg = normalizeConfigPayload(raw);

      sysConfig.raw = cfg;
      sysConfig.authorization = cfg.authorization === true;
      sysConfig.is_public = cfg.is_public === true || cfg.is_public === '1' || cfg.is_public === 1;
      sysConfig.turnstile_enabled =
        cfg.turnstile_enabled === true || cfg.turnstile_enabled === '1' || cfg.turnstile_enabled === 1;
      sysConfig.turnstile_site_key = String(cfg.turnstile_site_key || '');
      sysConfig.frontend_ws_timeout_minutes = liveTimeoutMinutes(cfg.frontend_ws_timeout_minutes);
      sysConfig.show_three_net_details =
        cfg.show_three_net_details === true ||
        cfg.show_three_net_details === '1' ||
        cfg.show_three_net_details === 1;
      sysConfig.preferred_theme = cfg.preferred_theme || 'auto';
      sysConfig.default_language = cfg.default_language || 'zh';
      sysConfig.site_title = cfg.site_title || cfg.title || cfg.site_name || getMetaTitle() || 'CF Server Monitor';
      sysConfig.background_image = cfg.background_image || cfg.bg_image || getMetaBackgroundImage() || '';
      sysConfig.custom_head = cfg.custom_head || cfg.custom_css || '';
      sysConfig.custom_script = cfg.custom_script || cfg.custom_js || '';
      sysConfig.custom_ct_name = cfg.custom_ct_name || '';
      sysConfig.custom_cu_name = cfg.custom_cu_name || '';
      sysConfig.custom_cm_name = cfg.custom_cm_name || '';
      sysConfig.custom_bgp_name = cfg.custom_bd_name || cfg.custom_bgp_name || '';
      sysConfig.node_1_name = cfg.node_1_name || '';
      sysConfig.node_2_name = cfg.node_2_name || '';
      sysConfig.node_3_name = cfg.node_3_name || '';
      sysConfig.node_4_name = cfg.node_4_name || '';
      sysConfig.theme_options =
        cfg.theme_options && typeof cfg.theme_options === 'object' && !Array.isArray(cfg.theme_options)
          ? { ...cfg.theme_options }
          : {};
      sysConfig.version = cfg.version || '';

      // Configure http auth strictly driven by /api/config
      configureHttpAuth({
        turnstileEnabled: sysConfig.turnstile_enabled === true,
      });

      if (sysConfig.site_title && typeof document !== 'undefined') {
        document.title = sysConfig.site_title;
      }

      injectCustomHeadAndScript(sysConfig);

      configLoaded.value = true;
      return sysConfig;
    })
    .catch((err) => {
      configError.value = err;
      loadPromise = null; // allow manual retry only if user clicks Retry on fatal error
      throw err;
    })
    .finally(() => {
      configLoading.value = false;
    });

  return loadPromise;
}

// Per-site flags arrive with /api/servers. Reuse them when opening a
// single node without fetching the dashboard again or mixing sites.
const displayConfigBySite = new Map();
function resolveDisplayConfig(index, config) {
  const display = { ...config };
  if (index === 0) {
    for (const key of ['show_price', 'show_expire', 'show_tf', 'show_three_net_details', 'latency_window']) {
      if (display[key] === undefined) display[key] = sysConfig.raw[key];
    }
    for (const key of Object.keys(sysConfig)) {
      if (key.endsWith('_name') && sysConfig[key]) display[key] = sysConfig[key];
    }
    if (sysConfig.custom_bgp_name) display.custom_bd_name = sysConfig.custom_bgp_name;
  }
  return display;
}

export function rememberDisplayConfig(index, config) {
  const display = resolveDisplayConfig(index, config);
  displayConfigBySite.set(index, display);
  return display;
}

export function getDisplayConfig(index, detailConfig) {
  // Direct detail links may only include long_history_points. A missing
  // visibility flag must never be treated as permission to show billing.
  return displayConfigBySite.get(index) || resolveDisplayConfig(index, detailConfig);
}

export function useConfig() {
  return {
    sysConfig,
    configLoaded,
    configLoading,
    configError,
    showBilling,
    toggleAdminBilling,
    ensureConfigLoaded,
  };
}
