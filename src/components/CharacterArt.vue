<template>
  <svg
    class="p5-art" :class="{ 'is-mirrored': character.mirror }" aria-hidden="true" :viewBox="character.crop"
    preserveAspectRatio="xMidYMid slice" focusable="false"
  >
    <image :href="character.sheet" :width="character.width" :height="character.height" />
  </svg>
</template>

<script setup>
defineProps({ character: { type: Object, required: true } });
</script>
