import { useEffect, useState } from 'react';

const KEY = 'pantry-list-v1'; // unchanged, so existing data carries over
export const SYNC_KEY = 'pantry-sync-v1';
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export const isBackup = (d) =>
  Array.isArray(d?.lists) && d.lists.every((l) => Array.isArray(l.items)) &&
  Array.isArray(d.recipes) && d.recipes.every((r) => Array.isArray(r.ingredients));

export const freshData = () => ({ lists: [{ id: uid(), name: 'Groceries', items: [] }], recipes: [], history: {} });

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (isBackup(d)) return { history: {}, ...d };
  } catch {
    // start fresh
  }
  // Without local data, an old sync record would read as "everything was deleted".
  try {
    localStorage.removeItem(SYNC_KEY);
  } catch {
    // storage blocked
  }
  return freshData();
}

export function useStore() {
  const [data, setData] = useState(load);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      // storage full or blocked
    }
  }, [data]);
  return [data, setData];
}
