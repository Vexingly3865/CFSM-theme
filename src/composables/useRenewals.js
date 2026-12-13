import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { DAY } from '../utils/billing.js';

// Temporary reminder dismissals belong to this visitor and this expiry only.
// Server pricing, acquisition records and all site preferences live in theme_options.
function cycle(row) {
  return 'p5:renew:' + row.key + ':' + row.expiry;
}

export function useRenewals(report, options) {
  const clock = ref(Date.now());
  const days = computed(() => {
    const raw = Number(options.value.renewalReminderDays ?? 7);
    return Number.isInteger(raw) && raw >= 0 && raw <= 60 ? raw : 7;
  });
  const due = computed(() => report.value.rows.filter(r => r.days != null && r.days <= 7));
  const active = computed(() => {
    if (!days.value) return [];
    const now = clock.value;
    return report.value.rows.filter(row => {
      if (row.days == null || row.days > days.value || (row.days < 0 && !row.node.online)) return false;
      let until;
      try { until = localStorage.getItem(cycle(row)); } catch { /* Storage disabled. */ }
      return until !== 'dismiss' && !(Number(until) > now);
    });
  });
  const expired = computed(() => active.value.filter(r => r.days < 0).length);
  const upcoming = computed(() => active.value.length - expired.value);
  let timer;
  function refresh() {
    clearTimeout(timer);
    const now = Date.now();
    clock.value = now;
    let nearest = Infinity;
    for (const row of report.value.rows) {
      if (row.expiry == null) continue;
      try {
        const until = Number(localStorage.getItem(cycle(row)));
        if (until > now) nearest = Math.min(nearest, until);
      } catch { /* No local reminders. */ }
    }
    if (Number.isFinite(nearest)) timer = setTimeout(refresh, Math.min(nearest - now, DAY) + 50);
  }
  function mute(row, permanent) {
    try {
      localStorage.setItem(cycle(row), permanent ? 'dismiss' : String(Date.now() + DAY));
      refresh();
    } catch { /* Optional browser storage. */ }
  }
  function restore() {
    for (const row of report.value.rows) {
      try { localStorage.removeItem(cycle(row)); } catch { /* Optional browser storage. */ }
    }
    refresh();
  }
  watch(report, refresh, { immediate: true });
  onBeforeUnmount(() => clearTimeout(timer));
  return { days, due, active, expired, upcoming, mute, restore, refresh };
}
