import { P5_CHARACTER_LIST, P5_CHARACTERS } from './p5Assets.js';

// The UID includes the API base, so equal IDs on different sites stay distinct.
function preferredSlot(uid) {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) hash = (hash * 31 + uid.charCodeAt(i)) >>> 0;
  return hash % P5_CHARACTER_LIST.length;
}

// A direct detail visit only has the server ID. Card links carry the exception
// when two servers wanted the same portrait, without needing another list read.
export function getServerCharacter(uid, assignedId) {
  return typeof assignedId === 'string' && Object.hasOwn(P5_CHARACTERS, assignedId)
    ? P5_CHARACTERS[assignedId]
    : P5_CHARACTER_LIST[preferredSlot(uid)];
}

export function assignServerCharacters(views) {
  const assignments = new Map();
  const count = P5_CHARACTER_LIST.length;
  const uids = views.filter(view => !view.isHidden).map(view => view.uid);
  const used = new Set();
  // Resolve collisions in a stable order without reordering the dashboard.
  for (const uid of uids.slice(0, count).sort()) {
    let slot = preferredSlot(uid);
    while (used.has(slot)) slot = (slot + 1) % count;
    used.add(slot);
    assignments.set(uid, P5_CHARACTER_LIST[slot]);
  }
  for (let i = count; i < uids.length; i++) {
    assignments.set(uids[i], assignments.get(uids[i - count]));
  }
  return assignments;
}
