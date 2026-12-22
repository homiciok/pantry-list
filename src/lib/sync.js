// Offline-first sync. `base` is what the server held after the last sync, so
// (local - base) is exactly what changed on this device since then.
const TABLES = ['lists', 'items', 'recipes'];
export const emptyRows = () => ({ lists: {}, items: {}, recipes: {} });

const stable = (v) =>
  JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x));

export function toRows(data) {
  const rows = emptyRows();
  for (const { id, name, items } of data.lists) {
    rows.lists[id] = { id, name };
    for (const i of items)
      rows.items[i.id] = { id: i.id, list_id: id, name: i.name, qty: i.qty ?? '', aisle: i.aisle ?? 'Other', checked: Boolean(i.checked) };
  }
  for (const r of data.recipes) rows.recipes[r.id] = { id: r.id, data: r };
  return rows;
}

export function fromRows(rows, history) {
  const lists = Object.values(rows.lists).map((l) => ({
    ...l,
    items: Object.values(rows.items).filter((i) => i.list_id === l.id).map(({ list_id, ...item }) => item),
  }));
  return { lists, recipes: Object.values(rows.recipes).map((r) => r.data), history };
}

export function diff(base, local) {
  return Object.fromEntries(
    TABLES.map((t) => [t, {
      added: Object.values(local[t]).filter((r) => !base[t][r.id]),
      changed: Object.values(local[t]).filter((r) => base[t][r.id] && stable(base[t][r.id]) !== stable(r)),
      removed: Object.keys(base[t]).filter((id) => !local[t][id]),
    }])
  );
}

// Replays local changes on top of newer rows. A remote delete beats a local edit.
export function applyDiff(rows, changes) {
  const out = Object.fromEntries(TABLES.map((t) => [t, { ...rows[t] }]));
  for (const t of TABLES) {
    for (const row of changes[t].added) out[t][row.id] = row;
    for (const row of changes[t].changed) if (out[t][row.id]) out[t][row.id] = row;
    for (const id of changes[t].removed) delete out[t][id];
  }
  for (const item of Object.values(out.items)) if (!out.lists[item.list_id]) delete out.items[item.id];
  return out;
}

// api: { pull(): rows, push(changes) }
export async function syncOnce(api, base, data) {
  const local = toRows(data);
  const remote = await api.pull();
  // First sync on this device: don't upload the untouched default list next to real ones.
  if (!Object.keys(base.lists).length && Object.keys(remote.lists).length)
    for (const l of data.lists) if (!l.items.length) delete local.lists[l.id];
  const changes = diff(base, local);
  changes.items.added = changes.items.added.filter((i) => remote.lists[i.list_id] || local.lists[i.list_id] && !base.lists[i.list_id]);
  await api.push(changes);
  return { local, next: applyDiff(remote, changes) };
}

// The sync record (`data.sync`) lives inside the data itself, so the two are
// always saved together and can never disagree about what this copy has seen.
// Returns an updater to apply to whatever the data is once the request is done.
export async function startSync(api, user, data) {
  const saved = data.sync;
  const { local, next } = await syncOnce(api, saved?.user === user ? saved.base : emptyRows(), data);
  return (current) => {
    // Replaced in the meantime (another tab, sign-out): leave it for the next run.
    if (current.sync !== saved) return current;
    const rows = applyDiff(next, diff(local, toRows(current))); // keeps edits made in flight
    const merged = { ...fromRows(rows, current.history), sync: { user, base: next } };
    return JSON.stringify(merged) === JSON.stringify(current) ? current : merged;
  };
}
