import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, shallowRef, watch } from 'vue';
import { createRateFeed, RATE_TTL } from '../utils/rateFeed.js';

const feed = createRateFeed();

export function useAssetRates(enabled, editing) {
  const entry = shallowRef(feed.cached());
  const automatic = computed(() => entry.value?.rates ?? null);
  const source = ref(entry.value ? 'cache' : 'offline');
  const loading = ref(false);
  let timer;
  let active = false;
  let failedAt = 0;

  function canLoad() {
    return active && enabled.value && !editing.value && !document.hidden &&
      (window.location.protocol === 'https:' || window.location.protocol === 'http:');
  }

  function schedule(since) {
    if (!canLoad()) return;
    const due = since + RATE_TTL - Date.now();
    timer = setTimeout(() => update(), Math.max(1000, due));
  }

  async function update(force = false) {
    clearTimeout(timer);
    if (!canLoad() || loading.value) return;
    // Opening the dialog or changing tabs repeatedly must not create a
    // retry loop during an outage. Manual refresh always tries the network.
    if (!force && failedAt && Date.now() - failedAt < 60000) {
      schedule(failedAt);
      return;
    }
    loading.value = true;
    try {
      const result = await feed.load(force);
      entry.value = result.entry;
      source.value = result.source;
      const failed = result.source === 'offline' || result.source === 'stale';
      failedAt = failed ? Date.now() : 0;
      schedule(failed ? failedAt : result.entry.time);
      return result.source;
    } finally {
      loading.value = false;
    }
  }

  const sync = () => update();
  const reconnect = () => {
    failedAt = 0;
    sync();
  };
  function activate() {
    if (active) return;
    active = true;
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('online', reconnect);
    sync();
  }
  function deactivate() {
    active = false;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', sync);
    window.removeEventListener('online', reconnect);
  }
  watch([enabled, editing], sync);
  onMounted(activate);
  onActivated(activate);
  onDeactivated(deactivate);
  onBeforeUnmount(deactivate);
  return { automatic, source, loading, entry, update };
}
