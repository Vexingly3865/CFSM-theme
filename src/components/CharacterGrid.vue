<template>
  <div class="p5-char-grid" role="group" :aria-label="t('hero.choose')">
    <button v-for="char in P5_CHARACTER_LIST" :key="char.id" type="button"
      class="p5-char-option" :data-character="char.id" :aria-pressed="selected === char.id"
      :aria-label="label(char)" :title="label(char)" @click="$emit('select', char.id)">
      <CharacterArt :character="char" />
      <span class="p5-swatch-caption">
        <b class="p5-char-name">{{ char.codename }}</b>
        <span class="p5-char-person">{{ lang === 'zh' ? t('thieves.' + char.id) : t('themes.' + char.id) }}</span>
      </span>
      <ThemeEmblem :id="char.id" />
      <Check v-if="selected === char.id" class="p5-swatch-tick" :size="18" aria-hidden="true" />
    </button>
  </div>
</template>

<script setup>
import { Check } from '@lucide/vue';
import ThemeEmblem from './ThemeEmblem.vue';
import CharacterArt from './CharacterArt.vue';
import { P5_CHARACTER_LIST } from '../utils/p5Assets.js';
import { useI18n } from '../composables/useI18n.js';

defineProps({ selected: { type: String, default: '' } });
defineEmits(['select']);
const { t, lang } = useI18n();
const label = char => char.codename + ' · ' + t('thieves.' + char.id) + ' · ' + t('themes.' + char.id);
</script>
