<template>
  <section class="p5-hero" :aria-label="t('overview')" :class="{ 'has-poster': poster }">
    <img v-if="poster" :src="JOKER_BANNER" class="p5-poster" alt="" fetchpriority="high" />
    <div v-else-if="themeOptions.showCharacterArt" class="p5-hero-photo">
      <img v-if="customUrl" :src="customUrl" alt="" @error="imageError = true" />
      <CharacterArt v-else :character="activeCharacter" />
    </div>
    <div class="p5-wrap p5-hero-inner">
      <div class="p5-hero-copy">
        <h2><Activity :size="18" /> {{ t('overview') }}</h2>
        <div class="p5-masthead" aria-hidden="true">
          <span>PHANTOM</span><span>MONITOR</span>
          <svg viewBox="0 0 104 105" fill="none" focusable="false">
            <path d="M30 8 56 34 100 17 76 52 99 72 63 68 42 100 43 66 3 61 38 43Z" fill="#09090a" stroke="#09090a" stroke-width="7"/>
            <path d="M28 3 55 30 99 13 75 47 98 68 64 64 43 97 42 63 1 58 37 39Z" fill="#fffaf3"/>
            <path d="m40 23 13 15 28-11-16 22 15 11-20-3-11 19 1-21-24-1 20-10Z" fill="var(--p5-accent)"/>
          </svg>
        </div>
        <div class="p5-summary" role="group" :aria-label="t('statusFilter')">
          <button v-for="metric in metrics" :key="metric.id" type="button"
            :class="['is-' + metric.id, { 'is-selected': selected === metric.id && selected !== 'total' }]"
            :aria-pressed="selected === metric.id" @click="$emit('filter', metric.id === selected ? 'total' : metric.id)">
            <component :is="metric.icon" />
            <strong>{{ loading ? '–' : String(stats[metric.id]).padStart(2, '0') }}</strong>
            <span>{{ t(metric.label) }}</span>
          </button>
        </div>
      </div>
      <CharacterSwitcher v-if="themeOptions.showCharacterArt" :custom-cover="!!customUrl" />
      <span v-if="imageError" role="alert" class="p5-art-error">{{ t('imageError') }}</span>
    </div>
    <div class="p5-hero-edge" aria-hidden="true">
      <svg v-for="layer in 3" :key="layer" viewBox="0 0 1200 60" preserveAspectRatio="none" focusable="false">
        <path d="M0 18Q75 -10 150 18T300 18 450 18 600 18 750 18 900 18 1050 18 1200 18V60H0Z" />
      </svg>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { Activity, Server, Radio, WifiOff } from '@lucide/vue';
import { JOKER_BANNER } from '../utils/p5Assets.js';
import { useTheme } from '../composables/useTheme.js';
import { useI18n } from '../composables/useI18n.js';
import CharacterArt from './CharacterArt.vue';
import CharacterSwitcher from './CharacterSwitcher.vue';

defineProps({
  stats: { type: Object, required: true },
  loading: Boolean,
  selected: { type: String, required: true },
});
defineEmits(['filter']);
const metrics = [
  { id: 'total', label: 'totalNodes', icon: Server },
  { id: 'online', label: 'onlineNodes', icon: Radio },
  { id: 'offline', label: 'offlineNodes', icon: WifiOff },
];
const { themeOptions, backgroundImage, activeCharacter, activeCustomCover } = useTheme();
const { t } = useI18n();
const imageError = ref(false);
watch(activeCustomCover, () => { imageError.value = false; });
const customUrl = computed(() => !imageError.value && activeCustomCover.value);
const poster = computed(() => themeOptions.showCharacterArt && !customUrl.value &&
  activeCharacter.value.id === 'joker' && !backgroundImage.value && themeOptions.p5Background === 'metaverse');
</script>
