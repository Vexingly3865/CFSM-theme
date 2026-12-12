<template>
  <div class="p5-char-grid" role="group" :aria-label="t('hero.choose')">
    <button v-for="char in P5_CHARACTER_LIST" :key="char.id" type="button"
      class="p5-char-option" :aria-pressed="selected === char.id"
      :aria-label="label(char)" :title="label(char)" @click="$emit('select', char.id)">
      <CharacterArt :character="char" />
      <span class="p5-char-name">{{ char.codename }}</span>
      <span v-if="lang === 'zh'" class="p5-char-person">{{ t('thieves.' + char.id) }}</span>
    </button>
  </div>
</template>

<script setup>
import CharacterArt from './CharacterArt.vue';
import { P5_CHARACTER_LIST } from '../utils/p5Assets.js';
import { useI18n } from '../composables/useI18n.js';

defineProps({ selected: { type: String, default: '' } });
defineEmits(['select']);
const { t, lang } = useI18n();
const label = char => char.codename + ' · ' + t('thieves.' + char.id);
</script>
