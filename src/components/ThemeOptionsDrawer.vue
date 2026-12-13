<template>
  <dialog ref="panel" class="p5-picker p5-default-picker" aria-labelledby="p5-default-title"
    @cancel.prevent="close" @click.self="close">
    <div class="p5-picker-body">
      <header>
        <div>
          <div class="p5-drawer-kicker">{{ activeCharacter.codename }} · {{ t('themes.' + activeCharacter.id) }}</div>
          <h3 id="p5-default-title">{{ t('drawer.title') }}</h3>
        </div>
        <button type="button" class="p5-icon-btn" :aria-label="t('drawer.close')" :disabled="saving" @click="close">
          <X :size="18" />
        </button>
      </header>
      <div :inert="saving">
        <CharacterGrid :selected="draft" @select="choose" />
      </div>
      <footer>
        <span v-if="error" role="alert" class="p5-error-inline">{{ error }}</span>
        <span v-else role="status">{{ t(saved ? 'drawer.saveSuccess' : 'drawer.current', { name: t('thieves.' + savedCharacter) }) }}</span>
        <button class="p5-btn p5-btn-primary" type="button" :disabled="saving || draft === savedCharacter" @click="save">
          <Check :size="16" /> {{ t(saving ? 'drawer.saving' : 'drawer.save') }}
        </button>
      </footer>
    </div>
  </dialog>
</template>

<script setup>
import { onBeforeUnmount, ref, watchEffect } from 'vue';
import { Check, X } from '@lucide/vue';
import CharacterGrid from './CharacterGrid.vue';
import { useI18n } from '../composables/useI18n.js';
import { useTheme } from '../composables/useTheme.js';

const props = defineProps({ suspended: Boolean });
const emit = defineEmits(['close']);
const { t } = useI18n();
const { savedCharacter, activeCharacter, persistThemeOptions, previewDefaultCharacter } = useTheme();
const draft = ref(activeCharacter.value.id);
const panel = ref(null);
const error = ref('');
const saving = ref(false);
const saved = ref(false);

// Yield the top layer to Turnstile if verification expires during a save.
watchEffect(() => {
  if (props.suspended) panel.value?.close();
  else panel.value?.showModal();
});

onBeforeUnmount(() => previewDefaultCharacter(null));

function close() {
  if (saving.value) return;
  panel.value.close();
  emit('close');
}

function choose(id) {
  draft.value = id;
  previewDefaultCharacter(id);
  saved.value = false;
  error.value = '';
}

async function save() {
  if (saving.value || draft.value === savedCharacter.value) return;
  saving.value = true;
  try {
    await persistThemeOptions(draft.value);
    draft.value = savedCharacter.value;
    saved.value = true;
    error.value = '';
  } catch (err) {
    error.value = err?.message || t('drawer.saveError');
  } finally {
    saving.value = false;
  }
}
</script>
