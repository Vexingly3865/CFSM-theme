<template>
  <div v-if="visible" class="p5-modal-backdrop" role="dialog" aria-modal="true">
    <div class="p5-calling-card p5-turnstile-modal">
      <div class="p5-calling-cutin" aria-hidden="true">
        <CharacterArt v-if="themeOptions.showCharacterArt" :character="P5_CHARACTERS.joker" />
        <img :src="phantomEmblem" alt="" class="p5-calling-crest" />
      </div>
      <div class="p5-calling-ribbon">SECURITY PROTOCOL</div>
      <h2 class="p5-modal-title">{{ t('turnstileTitle') }}</h2>
      <p class="p5-modal-desc">{{ t('turnstileDesc') }}</p>

      <div class="p5-turnstile-slot">
        <div v-if="loadingScript" class="p5-turnstile-status">
          {{ t('turnstileLoading') }}
        </div>
        <div ref="containerEl" class="p5-turnstile-widget" />
      </div>

      <p v-if="errorMsg" class="p5-error-inline">{{ errorMsg }}</p>

      <div v-if="errorMsg" class="p5-modal-actions">
        <button type="button" class="p5-btn p5-btn-primary" @click="renderWidget">
          {{ t('retry') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, nextTick, onBeforeUnmount } from 'vue';
import { useI18n } from '../composables/useI18n.js';
import { useTheme } from '../composables/useTheme.js';
import { P5_CHARACTERS, PHANTOM_EMBLEM_URL } from '../utils/p5Assets.js';

import CharacterArt from './CharacterArt.vue';
const phantomEmblem = PHANTOM_EMBLEM_URL;

const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

const props = defineProps({
  visible: { type: Boolean, default: false },
  siteKey: { type: String, default: '' },
});

const emit = defineEmits(['verified', 'error']);

const { t } = useI18n();
const { resolvedMode, themeOptions } = useTheme();

const containerEl = ref(null);
const loadingScript = ref(false);
const errorMsg = ref('');
let widgetId = null;

function loadTurnstileScript() {
  if (typeof window !== 'undefined' && window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]`);
    if (existing) {
      const check = () => {
        if (window.turnstile) resolve(window.turnstile);
        else setTimeout(check, 80);
      };
      check();
      return;
    }

    const script = document.createElement('script');
    script.src = TURNSTILE_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error('Turnstile API unavailable after load'));
    };
    script.onerror = () => reject(new Error('Failed to load Turnstile script'));
    document.head.appendChild(script);
  });
}

function cleanupWidget() {
  if (widgetId !== null && typeof window !== 'undefined' && window.turnstile) {
    try {
      window.turnstile.remove(widgetId);
    } catch {
      // ignore
    }
  }
  widgetId = null;
}

async function renderWidget() {
  errorMsg.value = '';
  if (!props.siteKey) {
    errorMsg.value = 'Missing turnstile_site_key in /api/config';
    emit('error', new Error(errorMsg.value));
    return;
  }

  loadingScript.value = true;
  try {
    const turnstile = await loadTurnstileScript();
    loadingScript.value = false;
    await nextTick();
    if (!containerEl.value) return;
    cleanupWidget();

    widgetId = turnstile.render(containerEl.value, {
      sitekey: props.siteKey,
      theme: resolvedMode.value === 'light' ? 'light' : 'dark',
      callback(token) {
        emit('verified', token);
      },
      'error-callback'() {
        errorMsg.value = t('turnstileError');
      },
      'expired-callback'() {
        try {
          turnstile.reset(widgetId);
        } catch {
          // ignore
        }
      },
    });
  } catch (err) {
    loadingScript.value = false;
    errorMsg.value = `${t('turnstileError')} (${err.message})`;
    emit('error', err);
  }
}

watch(
  () => props.visible,
  (isOpen) => {
    if (isOpen) {
      renderWidget();
    } else {
      cleanupWidget();
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  cleanupWidget();
});
</script>
