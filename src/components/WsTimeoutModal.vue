<template>
  <div v-if="visible" class="p5-modal-backdrop" role="dialog" aria-modal="true">
    <div class="p5-calling-card">
      <div class="p5-calling-cutin" aria-hidden="true">
        <CharacterArt :character="activeCharacter" />
        <ThemeEmblem class="p5-calling-crest" sticker />
      </div>
      <div class="p5-calling-ribbon">TAKE YOUR HEART</div>
      <h2 class="p5-modal-title">{{ t('wsTimeoutTitle') }}</h2>
      <p class="p5-modal-desc">
        {{ t('wsTimeoutDesc', { minutes }) }}
      </p>
      <div class="p5-modal-actions">
        <button type="button" class="p5-btn p5-btn-primary" @click="$emit('continue')">
          {{ t('wsTimeoutContinue') }}
        </button>
        <button type="button" class="p5-btn p5-btn-ghost" @click="$emit('stay-paused')">
          {{ t('wsTimeoutStayPaused') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from '../composables/useI18n.js';
import { useTheme } from '../composables/useTheme.js';
import ThemeEmblem from './ThemeEmblem.vue';

import CharacterArt from './CharacterArt.vue';
const { activeCharacter } = useTheme();

defineProps({
  visible: { type: Boolean, default: false },
  minutes: { type: Number, default: 0 },
});

defineEmits(['continue', 'stay-paused']);

const { t } = useI18n();
</script>
