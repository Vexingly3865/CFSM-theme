<template>
  <div class="p5-wall" aria-hidden="true">
    <img v-if="backgroundImage" class="p5-wall-photo" :src="backgroundImage" alt=""
      fetchpriority="high" @error="failed = true" />
    <div v-else class="p5-wall-ink" :class="{ 'is-flipped': wall.flip }" :style="focus">
      <svg :viewBox="wall.frame.join(' ')" preserveAspectRatio="xMidYMid slice" focusable="false">
        <image :key="wall.src" :href="wall.src" :width="wall.sourceWidth" :height="wall.sourceHeight"
          @error="failed = true" />
      </svg>
    </div>
    <div class="p5-wall-shade" />
    <WallPattern :character="activeCharacter.id" />
    <div class="p5-wall-grain" />
  </div>
  <span v-if="failed" role="alert" class="p5-art-error">{{ t('imageError') }}</span>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useTheme } from '../composables/useTheme.js';
import { useI18n } from '../composables/useI18n.js';
import WallPattern from './WallPattern.vue';

const { backgroundImage, activeCharacter } = useTheme();
const { t } = useI18n();
const failed = ref(false);
const wall = computed(() => activeCharacter.value.wall);
const focus = computed(() => {
  const { frame, focusX, focusY } = wall.value;
  return {
    aspectRatio: frame[2] + ' / ' + frame[3],
    '--eye-x': (focusX * 100) + '%',
    '--eye-y': (focusY * 100) + '%',
  };
});
watch(() => backgroundImage.value || wall.value.src, () => { failed.value = false; });
</script>
