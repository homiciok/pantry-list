import { useEffect, useState } from 'react';

const KEY = 'pantry-list-v1'; // unchanged, so existing data carries over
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
  // Another tab saved: take its copy, so this one doesn't overwrite it with a stale one.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== KEY || !e.newValue) return;
      const next = JSON.parse(e.newValue);
      if (isBackup(next)) setData(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return [data, setData];
}

// Signed in, a backup only adds or updates recipes, so nothing synced gets deleted.
export function mergeRecipes(current, incoming) {
  const byId = new Map([...current, ...incoming].map((r) => [r.id, r]));
  return [...byId.values()];
}
