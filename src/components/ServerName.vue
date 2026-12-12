<template>
  <template v-for="(part, index) in parts" :key="index"><wbr v-if="index" />{{ part }}</template>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({ name: { type: String, required: true } });
// Keep hostnames copyable while allowing line breaks between segments.
const parts = computed(() => props.name.split(/(?<=[._-])/));
</script>
