<template>
  <div class="p5-signature">
    <button type="button" class="p5-autograph" aria-haspopup="dialog" :title="t('hero.choose')"
      :aria-label="t('hero.choose') + ' · ' + name + ' · ' + code" @click="openPicker">
      <span class="p5-alias" aria-live="polite">{{ code }}<ThemeEmblem sticker /></span>
      <span class="p5-caption">{{ name }}<i />{{ t('themes.' + activeCharacter.id) }}</span>
    </button>
    <div class="p5-switcher">
      <button type="button" :aria-label="t('hero.previous')" :title="t('hero.previous')" @click="cycle(-1)">
        <ChevronLeft />
      </button>
      <button type="button" class="p5-switcher-pick" aria-haspopup="dialog"
        :aria-label="t('hero.choose')" :title="t('hero.choose')" @click="openPicker">
        <LayoutGrid /><b>{{ number }}</b><span>/ {{ P5_CHARACTER_LIST.length }}</span>
      </button>
      <button type="button" :aria-label="t('hero.next')" :title="t('hero.next')" @click="cycle(1)">
        <ChevronRight />
      </button>
    </div>
  </div>

  <dialog ref="picker" class="p5-picker" aria-labelledby="p5-picker-title"
    aria-describedby="p5-picker-hint" @click.self="picker.close()" @close="picking = false">
    <div v-if="picking" class="p5-picker-body">
      <header>
        <div>
          <div class="p5-drawer-kicker">{{ code }} · {{ t('themes.' + activeCharacter.id) }}</div>
          <h3 id="p5-picker-title">{{ t('hero.choose') }}</h3>
        </div>
        <button type="button" class="p5-icon-btn" :aria-label="t('drawer.close')" @click="picker.close()">
          <X :size="18" />
        </button>
      </header>
      <CharacterGrid :selected="activeCharacter.id" @select="choose" />
      <p id="p5-picker-hint" class="p5-field-hint">{{ t('hero.preview') }}</p>
      <button v-if="hasTemporaryCharacter" type="button" class="p5-restore-character" @click="choose(null)">
        <RotateCcw :size="15" /> {{ t('hero.restore') }} · {{ defaultName }}
      </button>
    </div>
  </dialog>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue';
import { ChevronLeft, ChevronRight, LayoutGrid, RotateCcw, X } from '@lucide/vue';
import ThemeEmblem from './ThemeEmblem.vue';
import CharacterGrid from './CharacterGrid.vue';
import { useI18n } from '../composables/useI18n.js';
import { useTheme } from '../composables/useTheme.js';
import { getCharacterById, P5_CHARACTER_LIST } from '../utils/p5Assets.js';

const { t } = useI18n();
const { activeCharacter, hasTemporaryCharacter, setTemporaryCharacter, savedCharacter } = useTheme();
const picker = ref(null);
const picking = ref(false);
const code = computed(() => activeCharacter.value.codename);
const number = computed(() => String(P5_CHARACTER_LIST.indexOf(activeCharacter.value) + 1).padStart(2, '0'));
const name = computed(() => t('thieves.' + activeCharacter.value.id));
const defaultName = computed(() => getCharacterById(savedCharacter.value).codename);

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
</script>
