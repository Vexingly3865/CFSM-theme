<template>
  <section class="p5-loading-box" role="status">
    <img :src="mask" width="76" alt="" />
    <strong>TAKE YOUR TIME</strong>
    <span>{{ label || t('loading') }}</span>
  </section>
</template>

<script setup>
import { PHANTOM_EMBLEM_URL as mask } from '../utils/p5Assets.js';
import { useI18n } from '../composables/useI18n.js';
defineProps({ label: { type: String, default: '' } });
const { t } = useI18n();
</script>
