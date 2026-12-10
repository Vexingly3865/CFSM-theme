<template>
  <section class="p5-loading-box">
    <div class="p5-loading-mascot-wrap" aria-hidden="true">
      <img :src="monaImg" alt="" class="p5-loading-mascot" />
      <span class="p5-loading-ribbon">{{ t('hero.takeYourTime') }}</span>
    </div>
    <div class="p5-loading-text">{{ label || t('loading') }}</div>
  </section>
</template>

<script setup>
import { P5_CHARACTERS } from '../utils/p5Assets.js';
import { useI18n } from '../composables/useI18n.js';

defineProps({
  label: { type: String, default: '' },
});

const { t } = useI18n();
const monaImg = P5_CHARACTERS.mona.image;
</script>
