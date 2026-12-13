<template>
  <div class="p5-app-shell">
    <PageBackdrop v-if="configLoaded" />
    <P5Header
      :ws-state="connectionState"
      :can-toggle="hasSubscription"
      @toggle-live="toggle"
      @open-theme-drawer="drawerOpen = true"
    />

    <CharacterSwitcher v-if="configLoaded" />

    <!-- Booting /api/config -->
    <main v-if="!configLoaded && !configError" class="p5-main">
      <P5LoadingState />
    </main>

    <!-- Config fatal error (exposed clearly, never silent redirect) -->
    <main v-else-if="configError && !configLoaded" class="p5-main">
      <section class="p5-error-banner" role="alert">
        <div class="p5-error-head">
          <span class="p5-error-code">CONFIG ERR {{ configError.status || 'NET' }}</span>
          <strong>{{ t('loadError') }}</strong>
        </div>
        <p class="p5-error-msg">{{ configError.message }}</p>
        <p v-if="!configError.status" class="p5-error-hint">{{ t('corsHint') }}</p>
        <button type="button" class="p5-btn p5-btn-primary" @click="bootApp">
          {{ t('retry') }}
        </button>
      </section>
    </main>

    <!-- Main Router View (mounted only after /api/config loaded once) -->
    <RouterView v-else v-slot="{ Component }">
      <KeepAlive include="Dashboard">
        <component :is="Component" />
      </KeepAlive>
    </RouterView>

    <P5Footer />
    <WsTimeoutModal :visible="timeoutPrompt" :minutes="timeoutMinutesValue"
      @continue="resume" @stay-paused="stayPaused" />

    <!-- Theme Options Drawer (POST /api/theme_options) -->
    <ThemeOptionsDrawer v-if="sysConfig.authorization && drawerOpen" :suspended="turnstileVisible" @close="drawerOpen = false" />

    <!-- Turnstile Gate (rendered ONLY when sysConfig.turnstile_enabled === true and requested by http.js) -->
    <TurnstileGate
      v-if="sysConfig.turnstile_enabled === true"
      :visible="turnstileVisible"
      :site-key="sysConfig.turnstile_site_key"
      @verified="handleTurnstileVerified"
      @error="handleTurnstileError"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, provide } from 'vue';
import PageBackdrop from './components/PageBackdrop.vue';
import CharacterSwitcher from './components/CharacterSwitcher.vue';
import WsTimeoutModal from './components/WsTimeoutModal.vue';
import { provideLiveMonitor } from './composables/useWebSocket.js';
import P5Header from './components/P5Header.vue';
import P5Footer from './components/P5Footer.vue';
import P5LoadingState from './components/P5LoadingState.vue';
import ThemeOptionsDrawer from './components/ThemeOptionsDrawer.vue';
import TurnstileGate from './components/TurnstileGate.vue';
import { useConfig } from './composables/useConfig.js';
import { useTheme } from './composables/useTheme.js';
import { useI18n } from './composables/useI18n.js';
import { configureHttpAuth } from './utils/http.js';

const { sysConfig, configLoaded, configError, ensureConfigLoaded } = useConfig();
const { initThemeFromConfig } = useTheme();
const { initLanguageFromConfig, t } = useI18n();

const { connectionState, hasSubscription, timeoutPrompt, timeoutMinutesValue, toggle, resume, stayPaused } =
  provideLiveMonitor(() => sysConfig.frontend_ws_timeout_minutes);
const drawerOpen = ref(false);
const turnstileVisible = ref(false);
provide('turnstileVisible', turnstileVisible);

let turnstileResolve = null;
let turnstileReject = null;

function requestTurnstileFromUser() {
  turnstileVisible.value = true;
  return new Promise((resolve, reject) => {
    turnstileResolve = resolve;
    turnstileReject = reject;
  });
}

function handleTurnstileVerified(token) {
  turnstileVisible.value = false;
  if (turnstileResolve) {
    const res = turnstileResolve;
    turnstileResolve = null;
    turnstileReject = null;
    res(token);
  }
}

function handleTurnstileError(err) {
  if (turnstileReject) {
    const rej = turnstileReject;
    turnstileResolve = null;
    turnstileReject = null;
    rej(err);
  }
}

async function bootApp() {
  configureHttpAuth({
    onNeedTurnstile: requestTurnstileFromUser,
  });

  try {
    const cfg = await ensureConfigLoaded();
    initLanguageFromConfig(cfg.default_language);
    initThemeFromConfig(cfg);
  } catch {
    // Error is exposed via configError banner
  }
}

// Tabs opened in the background need no CFSM calls until first viewed.
function bootWhenVisible() {
  if (document.visibilityState === 'hidden') return;
  document.removeEventListener('visibilitychange', bootWhenVisible);
  bootApp();
}
onMounted(() => {
  document.addEventListener('visibilitychange', bootWhenVisible);
  bootWhenVisible();
});
onBeforeUnmount(() => document.removeEventListener('visibilitychange', bootWhenVisible));
</script>
