<template>
  <footer class="p5-footer">
    <div class="p5-footer-inner">
      <div class="p5-footer-mark" aria-hidden="true">★ TAKE YOUR HEART ★</div>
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

const { sysConfig } = useConfig();

const versionTitle = computed(() => {
  if (sysConfig.version) {
    return `CF Server Monitor ${sysConfig.version}`;
  }
  return 'CF Server Monitor';
});
</script>
