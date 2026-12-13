<template>
  <div class="p5-portrait" aria-hidden="true">
    <CharacterArt :character="character" />
    <span>{{ character.codename }}</span>
  </div>
</template>

<script setup>
import CharacterArt from './CharacterArt.vue';

defineProps({ character: { type: Object, required: true } });
</script>
