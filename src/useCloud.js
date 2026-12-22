import { useCallback, useEffect, useRef, useState } from 'react';
import { api, supabase } from './lib/cloud.js';
import { SYNC_KEY } from './lib/store.js';
import { applyDiff, diff, emptyRows, fromRows, syncOnce, toRows } from './lib/sync.js';

const readBase = (user) => {
  try {
    const saved = JSON.parse(localStorage.getItem(SYNC_KEY));
    if (saved?.user === user) return saved.base;
  } catch {
    // sync from scratch
  }
  return emptyRows();
};

export function useCloud(data, setData) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('');
  const latest = useRef(data);
  const running = useRef(null);
  latest.current = data;

  useEffect(() => {
    if (!supabase) return;
    const { data: auth } = supabase.auth.onAuthStateChange((_, session) => setUser(session?.user ?? null));
    return () => auth.subscription.unsubscribe();
  }, []);

  // One sync at a time; callers during a run share it.
  const sync = useCallback(() => {
    if (!user) return Promise.resolve(false);
    running.current ??= (async () => {
      try {
        const { local, next } = await syncOnce(api, readBase(user.id), latest.current);
        setData((current) => {
          // Keep anything typed while the request was in flight.
          const merged = fromRows(applyDiff(next, diff(local, toRows(current))), current.history);
          return JSON.stringify(merged) === JSON.stringify(current) ? current : merged;
        });
        localStorage.setItem(SYNC_KEY, JSON.stringify({ user: user.id, base: next }));
        setStatus('Synced');
        return true;
      } catch (error) {
        setStatus(navigator.onLine ? `Sync failed: ${error.message}` : 'Offline. Changes will sync later.');
        return false;
      } finally {
        running.current = null;
      }
    })();
    return running.current;
  }, [user, setData]);

  useEffect(() => {
    const timer = setTimeout(sync, 800);
    return () => clearTimeout(timer);
  }, [data, sync]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel('changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, sync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lists' }, sync)
      .subscribe();
    const timer = setInterval(() => document.visibilityState === 'visible' && sync(), 30_000);
    window.addEventListener('focus', sync);
    window.addEventListener('online', sync);
    return () => {
      supabase.removeChannel(channel);
      clearInterval(timer);
      window.removeEventListener('focus', sync);
      window.removeEventListener('online', sync);
    };
  }, [user, sync]);

  return { user, status, sync };
}
