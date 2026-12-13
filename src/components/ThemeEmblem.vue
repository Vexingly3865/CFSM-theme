<template>
  <svg class="p5-emblem" viewBox="0 0 100 100" aria-hidden="true" focusable="false"
    fill-rule="evenodd" stroke-linejoin="round">
    <template v-if="sticker">
      <path :d="mark" stroke="#09090c" stroke-width="17" fill="#09090c" transform="translate(2 3)" />
      <path :d="mark" stroke="#fffaf0" stroke-width="10" fill="#fffaf0" />
    </template>
    <path :d="mark" fill="currentColor" />
  </svg>
</template>

<script>
/* Silhouettes share a square viewBox so a theme change never moves the text. */
const marks = {
  joker: 'M29 8 54 33 94 16 72 48 94 67 62 63 41 93 41 62 6 57 37 39Z',
  panther: 'M49 86 15 51C-5 24 27 4 48 26 70-2 105 22 84 52ZM18 39 26 43Q25 29 40 26Q20 21 18 39ZM57 65 83 20 75 48Z',
  fox: 'M68 11A36 36 0 0 0 17 58L29 51A25 25 0 0 1 68 11ZM86 43Q76 36 67 43L50 56Q40 65 30 63L8 72Q32 75 44 68L53 63Q68 52 74 57L66 61Q82 58 90 65L82 49 92 53ZM18 82Q39 89 59 76Q73 67 91 78Q79 61 59 67Q45 79 18 82Z',
  queen: 'M10 25 36 45 50 10 64 45 90 25 78 69 22 69ZM50 40 43 52 50 62 57 52ZM22 77H78L75 87H25Z',
  oracle: 'M44 8H56V30H44ZM44 70H56V92H44ZM8 44H30V56H8ZM70 44H92V56H70ZM36 13V25Q29 28 25 36H13Q18 20 36 13ZM64 13Q82 20 87 36H75Q71 28 64 25ZM13 64H25Q29 72 36 75V87Q18 80 13 64ZM87 64Q82 80 64 87V75Q71 72 75 64ZM50 35 65 50 50 65 35 50Z',
  skull: 'M55 8 84 8 57 40 87 32 23 93 43 54 14 62Z',
  mona: 'M30 58Q50 27 70 58C95 81 74 92 58 84Q50 80 42 84C26 92 5 81 30 58ZM27 27C22 5 44 4 46 24C49 45 30 48 27 27ZM73 27C78 5 56 4 54 24C51 45 70 48 73 27ZM10 48C2 31 16 24 24 40C32 57 17 64 10 48ZM90 48C98 31 84 24 76 40C68 57 83 64 90 48Z',
  crow: 'M11 91 33 66 27 41 38 50 39 30Q56 13 91 8L81 33 65 38 77 39 63 55 45 60 56 61Q45 70 34 73L20 92ZM38 62 76 22 47 45Z',
  noir: 'M50 27C66-7 96 22 72 42C105 46 88 85 62 67C75 100 25 100 38 67C12 85-5 46 28 42C4 22 34-7 50 27ZM50 33 44 44 32 47 43 54 39 67 50 59 61 67 57 54 68 47 56 44Z',
  violet: 'M45 38C-4-18-6 71 39 55L16 85 34 80 39 93 51 56 68 89 73 75 91 80 62 54C106 67 101-14 56 38ZM37 45Q12 28 22 42Q24 49 37 45ZM63 45Q88 28 78 42Q76 49 63 45Z',
};
</script>

<script setup>
import { computed } from 'vue';
import { useTheme } from '../composables/useTheme.js';

const props = defineProps({ id: String, sticker: Boolean });
const { activeCharacter } = useTheme();
const mark = computed(() => marks[props.id || activeCharacter.value.id] || marks.joker);
</script>
