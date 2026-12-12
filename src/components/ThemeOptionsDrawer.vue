<template>
  <div v-if="open" class="p5-drawer-backdrop" @click.self="closeDrawer">
    <aside ref="panel" class="p5-drawer" role="dialog" aria-modal="true" :aria-label="t('drawer.title')" tabindex="-1" @keydown.esc="closeDrawer">
      <header class="p5-drawer-head">
        <div>
          <div class="p5-drawer-kicker">METAVERSE CONFIG</div>
          <h2 class="p5-drawer-title">{{ t('drawer.title') }}</h2>
          <p class="p5-drawer-sub">{{ t('drawer.subtitle') }}</p>
        </div>
        <button type="button" class="p5-icon-btn" :disabled="saving" :aria-label="t('drawer.close')" @click="closeDrawer">
          ✕
        </button>
      </header>

      <div class="p5-drawer-body" :inert="saving">
        <!-- P5 Default Background Artwork -->
        <div class="p5-field">
          <label class="p5-field-label">{{ t('drawer.p5Background') }}</label>
          <div class="p5-bg-grid">
            <button
              v-for="bg in bgChoices"
              :key="bg.id"
              type="button"
              class="p5-bg-option"
              :class="{ 'is-active': draft.p5Background === bg.id }"
              @click="setDraft('p5Background', bg.id)"
            >
              <span
                class="p5-bg-thumb"
                :style="bg.url ? { backgroundImage: `url(${bg.url})` } : {}"
              />
              <span class="p5-bg-label">{{ t(bg.labelKey) }}</span>
            </button>
          </div>
          <p v-if="backgroundImage" class="p5-field-hint">
            {{ t('drawer.bgOverriddenHint') }}
          </p>
        </div>

        <!-- Featured Phantom Thief Character Standee -->
        <div class="p5-field">
          <p class="p5-field-label">
            {{ t('drawer.heroCharacter') }}
            <span v-if="selectedCharacter" aria-live="polite"> · {{ t('thieves.' + selectedCharacter) }}</span>
          </p>
          <CharacterGrid :selected="selectedCharacter" @select="selectCharacter" />
          <button v-if="hasTemporaryCharacter && activeCharacter.id !== selectedCharacter"
            type="button" class="p5-use-preview" @click="selectCharacter(activeCharacter.id)">
            {{ t('drawer.usePreview', { name: activeCharacter.codename }) }}
          </button>
        </div>

        <!-- Optional Custom Fanart / Portrait URL -->
        <div class="p5-field">
          <label class="p5-field-label" for="p5-custom-hero-url">
            {{ t('drawer.customHeroArtUrl') }}
          </label>
          <input
            id="p5-custom-hero-url"
            type="url"
            class="p5-text-input"
            :value="draft.customHeroArtUrl"
            :placeholder="t('drawer.customHeroArtPlaceholder')"
            @input="editDraft({ customHeroArtUrl: $event.target.value, useCustomHeroArt: true })"
          />
          <label v-if="hasCustomArt" class="p5-toggle-row p5-use-custom">
            <input type="checkbox" :checked="draft.useCustomHeroArt"
              @change="editDraft({ useCustomHeroArt: $event.target.checked, showCharacterArt: true })" />
            <span>{{ t('drawer.useCustomHeroArt') }}</span>
          </label>
        </div>

        <!-- Layout Mode -->
        <div class="p5-field">
          <label class="p5-field-label">{{ t('drawer.layoutMode') }}</label>
          <div class="p5-segmented">
            <button
              type="button"
              class="p5-seg-btn"
              :class="{ 'is-active': draft.layoutMode === 'grid' }"
              @click="setDraft('layoutMode', 'grid')"
            >
              {{ t('drawer.layoutGrid') }}
            </button>
            <button
              type="button"
              class="p5-seg-btn"
              :class="{ 'is-active': draft.layoutMode === 'compact' }"
              @click="setDraft('layoutMode', 'compact')"
            >
              {{ t('drawer.layoutCompact') }}
            </button>
          </div>
        </div>

        <!-- Accent Color -->
        <div class="p5-field">
          <label class="p5-field-label">{{ t('drawer.accentColor') }}</label>
          <div class="p5-swatch-grid">
            <button
              v-for="item in accentChoices"
              :key="item.value"
              type="button"
              class="p5-swatch-btn"
              :class="{ 'is-active': draft.accentColor === item.value }"
              @click="setDraft('accentColor', item.value)"
            >
              <span class="p5-swatch-chip" :style="{ backgroundColor: item.hex }" />
              <span>{{ t(item.labelKey) }}</span>
            </button>
          </div>
        </div>

        <!-- Card Density -->
        <div class="p5-field">
          <label class="p5-field-label">{{ t('drawer.cardDensity') }}</label>
          <div class="p5-segmented">
            <button
              type="button"
              class="p5-seg-btn"
              :class="{ 'is-active': draft.cardDensity === 'normal' }"
              @click="setDraft('cardDensity', 'normal')"
            >
              {{ t('drawer.densityNormal') }}
            </button>
            <button
              type="button"
              class="p5-seg-btn"
              :class="{ 'is-active': draft.cardDensity === 'dense' }"
              @click="setDraft('cardDensity', 'dense')"
            >
              {{ t('drawer.densityDense') }}
            </button>
          </div>
        </div>

        <!-- Toggles -->
        <div class="p5-field p5-toggle-list">
          <label class="p5-toggle-row">
            <input
              type="checkbox"
              :checked="draft.showCharacterArt"
              @change="setDraft('showCharacterArt', $event.target.checked)"
            />
            <span>{{ t('drawer.showCharacterArt') }}</span>
          </label>

          <label class="p5-toggle-row">
            <input
              type="checkbox"
              :checked="draft.showHalftone"
              @change="setDraft('showHalftone', $event.target.checked)"
            />
            <span>{{ t('drawer.showHalftone') }}</span>
          </label>

          <label class="p5-toggle-row">
            <input
              type="checkbox"
              :checked="draft.showSparklines"
              @change="setDraft('showSparklines', $event.target.checked)"
            />
            <span>{{ t('drawer.showSparklines') }}</span>
          </label>

          <label class="p5-toggle-row">
            <input
              type="checkbox"
              :checked="draft.showGpuBadges"
              @change="setDraft('showGpuBadges', $event.target.checked)"
            />
            <span>{{ t('drawer.showGpuBadges') }}</span>
          </label>
        </div>
      </div>

      <footer class="p5-drawer-foot">
        <div v-if="statusMessage" role="status" class="p5-drawer-feedback" :class="`is-${statusType}`">
          <span>{{ statusMessage }}</span>
          <a v-if="showAdminLink" :href="adminUrl" class="p5-inline-link">
            {{ t('adminPanel') }} →
          </a>
        </div>
        <button type="button" class="p5-btn p5-btn-ghost" :disabled="saving" @click="resetDefaults">
          {{ t('drawer.reset') }}
        </button>
        <button type="button" class="p5-btn p5-btn-primary" :disabled="saving" @click="handleSave">
          {{ saving ? t('drawer.saving') : t('drawer.save') }}
        </button>
      </footer>
    </aside>
  </div>
</template>

<script setup>
import { computed, ref, reactive, watch, nextTick } from 'vue';
import CharacterGrid from './CharacterGrid.vue';
import {
  DEFAULT_THEME_OPTIONS,
  persistThemeOptions,
  useTheme,
} from '../composables/useTheme.js';
import { useI18n } from '../composables/useI18n.js';
import { getAdminUrl } from '../utils/config.js';
import { P5_BACKGROUNDS, sanitizeImageUrl } from '../utils/p5Assets.js';

const props = defineProps({
  open: { type: Boolean, default: false },
});

const emit = defineEmits(['close']);

const { themeOptions, backgroundImage, hasTemporaryCharacter, activeCharacter } = useTheme();
const { t } = useI18n();
const adminUrl = getAdminUrl();
const panel = ref(null);
let opener;

const bgChoices = Object.values(P5_BACKGROUNDS);

const accentChoices = [
  { value: 'crimson', hex: '#E60012', labelKey: 'drawer.accentCrimson' },
  { value: 'royal', hex: '#D99B00', labelKey: 'drawer.accentRoyal' },
  { value: 'velvet', hex: '#2563EB', labelKey: 'drawer.accentVelvet' },
  { value: 'cyber', hex: '#00A8CC', labelKey: 'drawer.accentCyber' },
];

const draft = reactive({ ...DEFAULT_THEME_OPTIONS });
const hasCustomArt = computed(() => !!sanitizeImageUrl(draft.customHeroArtUrl));
const selectedCharacter = computed(() =>
  draft.showCharacterArt && !(draft.useCustomHeroArt && hasCustomArt.value) ? draft.heroCharacter : ''
);
const saving = ref(false);
const statusMessage = ref('');
const statusType = ref('info');
const showAdminLink = ref(false);

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      opener = document.activeElement;
      nextTick(() => panel.value?.focus());
      Object.assign(draft, themeOptions);
      statusMessage.value = '';
      showAdminLink.value = false;
    }
  }
);

function setDraft(key, val) {
  editDraft({ [key]: val });
}

function editDraft(patch) {
  if (saving.value) return;
  Object.assign(draft, patch);
  statusMessage.value = '';
}

function selectCharacter(id) {
  editDraft({ heroCharacter: id, showCharacterArt: true, useCustomHeroArt: false });
}

function resetDefaults() {
  editDraft(DEFAULT_THEME_OPTIONS);
}

function closeDrawer() {
  if (saving.value) return;
  emit('close');
  opener?.focus?.();
}

async function handleSave() {
  saving.value = true;
  statusMessage.value = '';
  showAdminLink.value = false;
  try {
    const saved = await persistThemeOptions(draft);
    Object.assign(draft, saved);
    statusType.value = 'success';
    statusMessage.value = t('drawer.saveSuccess');
  } catch (err) {
    statusType.value = 'error';
    if (err?.status === 401) {
      statusMessage.value = t('drawer.saveNeedLogin');
      showAdminLink.value = true;
    } else {
      statusMessage.value = `${t('drawer.saveError')}: ${err?.message || 'Unknown error'}`;
    }
  } finally {
    saving.value = false;
  }
}
</script>
