<template>
  <header class="p5-header">
    <div class="p5-header-slash" aria-hidden="true" />
    <div class="p5-header-inner">
      <div class="p5-brand" @click="goHome">
        <div class="p5-brand-emblem" aria-hidden="true">
          <svg viewBox="0 0 36 36" width="32" height="32">
            <polygon
              points="18,2 22,13 34,13 24,20 28,33 18,25 8,33 12,20 2,13 14,13"
              fill="currentColor"
            />
          </svg>
        </div>
        <div class="p5-brand-text">
          <h1 class="p5-brand-title">{{ sysConfig.site_title || 'CF Server Monitor' }}</h1>
          <span class="p5-brand-sub">{{ t('brandSubtitle') }}</span>
        </div>
      </div>

      <div class="p5-header-actions">
        <span class="p5-ws-badge" :class="`is-${wsState}`" :title="`WebSocket: ${wsState}`">
          <span class="p5-ws-dot" />
          <span class="p5-ws-text">{{ wsLabel }}</span>
        </span>

        <button
          type="button"
          class="p5-nav-btn"
          :title="resolvedMode === 'dark' ? t('modeLight') : t('modeDark')"
          @click="toggleColorScheme"
        >
          {{ resolvedMode === 'dark' ? '☀' : '☾' }}
        </button>

        <button
          type="button"
          class="p5-nav-btn"
          :title="lang === 'zh' ? 'Switch to English' : '切换中文'"
          @click="toggleLang"
        >
          {{ lang === 'zh' ? 'EN' : '中' }}
        </button>

        <button
          type="button"
          class="p5-nav-btn p5-nav-btn-accent"
          @click="$emit('open-theme-drawer')"
        >
          {{ t('themeSettings') }}
        </button>

        <a :href="adminUrl" class="p5-nav-btn p5-nav-btn-admin">
          {{ t('adminPanel') }}
        </a>
      </div>
    </div>
  </header>
</template>

<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useConfig } from '../composables/useConfig.js';
import { useTheme } from '../composables/useTheme.js';
import { useI18n } from '../composables/useI18n.js';
import { getAdminUrl } from '../utils/config.js';

const props = defineProps({
  wsState: { type: String, default: 'disconnected' },
});

defineEmits(['open-theme-drawer']);

const router = useRouter();
const { sysConfig } = useConfig();
const { resolvedMode, toggleColorScheme } = useTheme();
const { lang, setLanguage, t } = useI18n();
const adminUrl = getAdminUrl();

const wsLabel = computed(() => {
  switch (props.wsState) {
    case 'live':
      return t('wsLive');
    case 'connecting':
      return t('wsConnecting');
    case 'paused':
      return t('wsPaused');
    default:
      return t('wsDisconnected');
  }
});

function toggleLang() {
  setLanguage(lang.value === 'zh' ? 'en' : 'zh');
}

function goHome() {
  router.push('/');
}
</script>
