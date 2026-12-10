<template>
  <footer class="p5-footer">
    <div class="p5-footer-inner">
      <div class="p5-footer-brand">
        <img v-if="themeOptions.showCharacterArt" :src="monaImg" alt="" class="p5-footer-mascot" aria-hidden="true" />
        <div class="p5-footer-mark" aria-hidden="true">★ TAKE YOUR HEART ★</div>
      </div>
      <a
        href="https://github.com/huilang-me/CF-Server-Monitor/"
        target="_blank"
        rel="noopener noreferrer"
        class="p5-footer-link"
        :title="versionTitle"
      >
        Powered by CF Server Monitor
      </a>
    </div>
  </footer>
</template>
<script setup>
import { computed } from 'vue';
import { useConfig } from '../composables/useConfig.js';
import { useTheme } from '../composables/useTheme.js';
import { P5_CHARACTERS } from '../utils/p5Assets.js';

const { sysConfig } = useConfig();
const { themeOptions } = useTheme();
const monaImg = P5_CHARACTERS.mona.image;

const versionTitle = computed(() => {
  if (sysConfig.version) {
    return `CF Server Monitor ${sysConfig.version}`;
  }
  return 'CF Server Monitor';
});
</script>
