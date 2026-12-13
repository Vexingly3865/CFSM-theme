<template>
  <section class="p5-loading-box" role="status">
    <ThemeEmblem sticker />
    <strong>TAKE YOUR TIME</strong>
    <span>{{ label || t('loading') }}</span>
  </section>
</template>

<script setup>
import ThemeEmblem from './ThemeEmblem.vue';
import { useI18n } from '../composables/useI18n.js';
defineProps({ label: { type: String, default: '' } });
const { t } = useI18n();
</script>
