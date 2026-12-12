<template>
  <div class="p5-switcher">
    <button type="button" :aria-label="t('hero.previous')" :title="t('hero.previous')" @click="cycle(-1)">
      <ChevronLeft />
    </button>
    <button type="button" class="p5-switcher-pick" aria-haspopup="dialog"
      :title="t('hero.choose')" :aria-label="t('hero.choose') + ' · ' + name + ' · ' + code" @click="openPicker">
      <span aria-live="polite">
        {{ code }}
        <small v-if="lang === 'zh'">{{ name }}</small>
      </span>
      <ChevronDown />
    </button>
    <button type="button" :aria-label="t('hero.next')" :title="t('hero.next')" @click="cycle(1)">
      <ChevronRight />
    </button>
  </div>

  <dialog ref="picker" class="p5-picker" aria-labelledby="p5-picker-title"
    aria-describedby="p5-picker-hint" @click.self="picker.close()" @close="picking = false">
    <div v-if="picking" class="p5-picker-body">
      <header>
        <div>
          <div class="p5-drawer-kicker">PHANTOM THIEVES</div>
          <h3 id="p5-picker-title">{{ t('hero.choose') }}</h3>
        </div>
        <button type="button" class="p5-icon-btn" :aria-label="t('drawer.close')" @click="picker.close()">
          <X :size="18" />
        </button>
      </header>
      <CharacterGrid :selected="customCover ? '' : activeCharacter.id" @select="choose" />
      <p id="p5-picker-hint" class="p5-field-hint">{{ t('hero.preview') }}</p>
      <button v-if="hasTemporaryCharacter" type="button" class="p5-restore-character" @click="choose(null)">
        <RotateCcw :size="15" /> {{ t('hero.restore') }} · {{ defaultName }}
      </button>
    </div>
  </dialog>
</template>

<script setup>
import { computed, nextTick, onDeactivated, ref } from 'vue';
import { ChevronDown, ChevronLeft, ChevronRight, RotateCcw, X } from '@lucide/vue';
import CharacterGrid from './CharacterGrid.vue';
import { useI18n } from '../composables/useI18n.js';
import { useTheme } from '../composables/useTheme.js';
import { getCharacterById, P5_CHARACTER_LIST } from '../utils/p5Assets.js';

const props = defineProps({ customCover: Boolean });
const { t, lang } = useI18n();
const { activeCharacter, hasTemporaryCharacter, setTemporaryCharacter, themeOptions } = useTheme();
const picker = ref(null);
const picking = ref(false);
const code = computed(() => props.customCover ? 'CUSTOM' : activeCharacter.value.codename);
const name = computed(() => props.customCover ? t('hero.custom') : t('thieves.' + activeCharacter.value.id));
const defaultName = computed(() => themeOptions.useCustomHeroArt && themeOptions.customHeroArtUrl
  ? t('hero.custom') : getCharacterById(themeOptions.heroCharacter).codename);

function cycle(step) {
  const count = P5_CHARACTER_LIST.length;
  const index = P5_CHARACTER_LIST.indexOf(activeCharacter.value);
  setTemporaryCharacter(P5_CHARACTER_LIST[(index + step + count) % count].id);
}

async function openPicker() {
  picking.value = true;
  await nextTick();
  picker.value.showModal();
  picker.value.querySelector('[aria-pressed="true"]')?.focus();
}

function choose(id) {
  setTemporaryCharacter(id);
  picker.value.close();
}

onDeactivated(() => picker.value?.close());
</script>
