<template>
  <footer class="p5-wrap p5-footer">
    <a href="https://github.com/huilang-me/CF-Server-Monitor/" target="_blank" rel="noopener noreferrer"
      :title="sysConfig.version ? 'CF Server Monitor ' + sysConfig.version : 'CF Server Monitor'">
      Powered by CF Server Monitor
    </a>
    <button type="button" :title="t('backToTop')" @click="goTop"><ArrowUp :size="16" /></button>
  </footer>
</template>

<script setup>
import { ArrowUp } from '@lucide/vue';
import { useConfig } from '../composables/useConfig.js';
import { useI18n } from '../composables/useI18n.js';
const { sysConfig } = useConfig();
const { t } = useI18n();
const goTop = () => window.scrollTo({ top: 0 });
</script>
