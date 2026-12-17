<template>
  <header class="p5-header">
    <div class="p5-wrap p5-header-inner">
      <RouterLink class="p5-brand" to="/" :title="sysConfig.site_title">
        <span class="p5-brand-symbol">
          <img v-if="activeCharacter.id === 'joker'" :src="mask" alt="" width="49" height="36" />
          <ThemeEmblem v-else sticker />
        </span>
        <h1>{{ sysConfig.site_title || 'CF Server Monitor' }}</h1>
      </RouterLink>
      <div class="p5-header-actions">
        <button type="button" class="p5-ws-badge" :class="'is-' + wsState" :disabled="!canToggle"
          :title="wsAction" :aria-label="wsAction" @click="$emit('toggle-live')">
          <i class="p5-dot" /><span>{{ wsLabel }}</span>
          <Play v-if="canResume" :size="14" /><Pause v-else :size="14" />
        </button>
        <button type="button" class="p5-nav-btn" :title="lang === 'zh' ? 'Switch to English' : '切换中文'" @click="setLanguage(lang === 'zh' ? 'en' : 'zh')">
          <Languages />
        </button>
        <button type="button" class="p5-nav-btn" :title="resolvedMode === 'dark' ? t('modeLight') : t('modeDark')" @click="toggleColorScheme">
          <Sun v-if="resolvedMode === 'dark'" /><Moon v-else />
        </button>
        <button v-if="sysConfig.authorization" type="button" class="p5-nav-btn"
          :class="{ 'is-active': showBilling }" :aria-pressed="showBilling"
          :title="t(showBilling ? 'hideBilling' : 'showBilling')"
          :aria-label="t(showBilling ? 'hideBilling' : 'showBilling')"
          @click="toggleAdminBilling">
          <Wallet />
        </button>
        <button v-if="sysConfig.authorization" type="button" class="p5-nav-btn" :title="t('themeSettings')" @click="$emit('open-theme-drawer')">
          <Settings />
        </button>
        <a :href="adminUrl" class="p5-nav-admin" :title="t('adminPanel')">
          <UserRound /><span>{{ t('adminPanel') }}</span><ArrowUpRight />
        </a>
      </div>
    </div>
  </header>
</template>

<script setup>
import ThemeEmblem from './ThemeEmblem.vue';
import { computed } from 'vue';
import { Languages, Sun, Moon, Pause, Play, Settings, UserRound, ArrowUpRight, Wallet } from '@lucide/vue';
import { useConfig } from '../composables/useConfig.js';
import { useTheme } from '../composables/useTheme.js';
import { useI18n } from '../composables/useI18n.js';
import { getAdminUrl } from '../utils/config.js';
import { PHANTOM_EMBLEM_URL as mask } from '../utils/p5Assets.js';

const props = defineProps({
  wsState: { type: String, default: 'disconnected' },
  canToggle: Boolean,
});
defineEmits(['open-theme-drawer', 'toggle-live']);
const { sysConfig, showBilling, toggleAdminBilling } = useConfig();
const { resolvedMode, toggleColorScheme, activeCharacter } = useTheme();
const { lang, setLanguage, t } = useI18n();
const adminUrl = getAdminUrl();
const wsLabel = computed(() => t({
  live: 'wsLive', connecting: 'wsConnecting', paused: 'wsPaused',
}[props.wsState] || 'wsDisconnected'));
const canResume = computed(() => ['paused', 'disconnected'].includes(props.wsState));
const wsAction = computed(() => props.canToggle
  ? wsLabel.value + ' · ' + t(canResume.value ? 'wsResume' : 'wsPause')
  : wsLabel.value);
</script>
