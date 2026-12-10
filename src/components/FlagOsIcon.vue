<template>
  <span class="p5-icon-wrap" :title="title || fallbackText">
    <img
      v-if="src && !errored"
      :src="src"
      :alt="alt || fallbackText"
      :class="['p5-icon-img', variant === 'flag' ? 'is-flag' : 'is-os']"
      loading="lazy"
      @error="errored = true"
    />
    <span v-else class="p5-icon-fallback" :class="variant === 'flag' ? 'is-flag' : 'is-os'">
      {{ fallbackBadge }}
    </span>
  </span>
</template>

<script setup>
import { ref, computed, watch } from 'vue';

const props = defineProps({
  src: { type: String, default: '' },
  alt: { type: String, default: '' },
  title: { type: String, default: '' },
  fallbackText: { type: String, default: '?' },
  variant: { type: String, default: 'flag' }, // 'flag' | 'os'
});

const errored = ref(false);

watch(
  () => props.src,
  () => {
    errored.value = false;
  }
);

const fallbackBadge = computed(() => {
  const txt = String(props.fallbackText || '?').trim();
  if (!txt) return '?';
  return txt.slice(0, 2).toUpperCase();
});
</script>
