<template>
  <section class="p5-hero-stage" :class="{ 'has-character': showCharacterArt }" aria-label="Cluster Summary">
    <div class="p5-hero-bg-slash" aria-hidden="true" />

    <!-- Left: Mission Callout + Cluster Summary HUD (uses /api/servers stats directly) -->
    <div class="p5-hero-left">
      <div class="p5-hero-callout">
        <span class="p5-hero-status-tag" :class="alertClass">
          {{ statusCallout }}
        </span>
        <p v-if="showCharacterArt" class="p5-hero-quote">
          {{ lang.startsWith('zh') ? activeChar.quoteZh : activeChar.quoteEn }}
        </p>
      </div>

      <div class="p5-hud-strip">
        <div class="p5-hud-card is-total">
          <span class="p5-hud-label">{{ t('totalNodes') }}</span>
          <span class="p5-hud-value tabular-nums">{{ stats.total }}</span>
        </div>
        <div class="p5-hud-card is-online">
          <span class="p5-hud-label">{{ t('onlineNodes') }}</span>
          <span class="p5-hud-value tabular-nums">{{ stats.online }}</span>
        </div>
        <div class="p5-hud-card is-offline">
          <span class="p5-hud-label">{{ t('offlineNodes') }}</span>
          <span class="p5-hud-value tabular-nums">{{ stats.offline }}</span>
        </div>
      </div>
    </div>

    <!-- Right: Featured Persona 5 Character Standee / Custom Fanart -->
    <div v-if="showCharacterArt" class="p5-hero-char-stage">
      <div class="p5-hero-char-frame" :style="{ '--char-color': activeChar.color }">
        <img
          :src="resolvedHeroImg"
          :alt="activeChar.codename"
          class="p5-hero-char-img"
          :class="{ 'is-custom': isUsingCustomUrl }"
          @error="customImgErrored = true"
        />
      </div>
      <div class="p5-hero-char-plate">
        <div class="p5-hero-char-meta">
          <span class="p5-hero-char-role">
            {{ lang.startsWith('zh') ? activeChar.roleZh : activeChar.roleEn }}
          </span>
          <strong class="p5-hero-char-name">{{ activeChar.codename }}</strong>
        </div>
        <button
          type="button"
          class="p5-hero-switch-btn"
          :title="t('hero.switchChar')"
          @click="cycleCharacter"
        >
          ↻ {{ t('hero.switchChar') }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { getCharacterById, P5_CHARACTER_LIST, sanitizeImageUrl } from '../utils/p5Assets.js';
import { useTheme } from '../composables/useTheme.js';
import { useI18n } from '../composables/useI18n.js';

const props = defineProps({
  stats: { type: Object, required: true },
  showCharacterArt: { type: Boolean, default: true },
});

const { themeOptions, updateLocalThemeOptions } = useTheme();
const { lang, t } = useI18n();

const customImgErrored = ref(false);

watch(
  () => themeOptions.customHeroArtUrl,
  () => {
    customImgErrored.value = false;
  }
);

const activeChar = computed(() => getCharacterById(themeOptions.heroCharacter));

const cleanCustomUrl = computed(() => sanitizeImageUrl(themeOptions.customHeroArtUrl));

const isUsingCustomUrl = computed(() => Boolean(cleanCustomUrl.value && !customImgErrored.value));

const resolvedHeroImg = computed(() =>
  isUsingCustomUrl.value ? cleanCustomUrl.value : activeChar.value.image
);

const statusCallout = computed(() => {
  if (props.stats.total === 0) return t('hero.standby');
  if (props.stats.offline > 0) return t('hero.alertOffline', { count: props.stats.offline });
  return t('hero.allClear');
});

const alertClass = computed(() => {
  if (props.stats.total === 0) return 'is-standby';
  return props.stats.offline > 0 ? 'is-alert' : 'is-clear';
});

function cycleCharacter() {
  const idx = P5_CHARACTER_LIST.findIndex((c) => c.id === activeChar.value.id);
  const next = P5_CHARACTER_LIST[(idx + 1) % P5_CHARACTER_LIST.length];
  updateLocalThemeOptions({ heroCharacter: next.id });
}
</script>
