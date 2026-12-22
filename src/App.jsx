import { useEffect, useRef, useState } from 'react';
import Account from './Account.jsx';
import Lists from './Lists.jsx';
import Recipes from './Recipes.jsx';
import { api, supabase } from './lib/cloud.js';
import { mergeItems } from './lib/units.js';
import { useCloud } from './useCloud.js';
import { isBackup, mergeRecipes, uid, useStore } from './lib/store.js';
import { Icon } from './ui.jsx';

// Read once, when the app is opened through the share menu.
const SHARED = (() => {
  const params = new URLSearchParams(window.location.search);
  const text = ['title', 'text', 'url'].map((k) => params.get(k)).filter(Boolean).join('\n');
  if (text) window.history.replaceState(null, '', window.location.pathname);
  return text;
})();

// An invite link is kept until the person has signed in.
const INVITE_KEY = 'pantry-invite';
const code = new URLSearchParams(window.location.search).get('join');
if (code) {
  localStorage.setItem(INVITE_KEY, code);
  window.history.replaceState(null, '', window.location.pathname);
}

const TABS = [['lists', 'Lists', 'list'], ['recipes', 'Recipes', 'book'], ['settings', 'Settings', 'gear']];

export default function App() {
  const [data, setData] = useStore();
  const [tab, setTab] = useState(SHARED ? 'recipes' : code ? 'settings' : 'lists');
  const [activeId, setActiveId] = useState(data.lists[0]?.id);
  const [shared, setShared] = useState(SHARED);
  const [note, setNote] = useState(null);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 6000);
    return () => clearTimeout(timer);
  }, [note]);

  const toast = (message, undo) => setNote({ message, undo });
  const cloud = useCloud(data, setData);

  useEffect(() => {
    const invite = localStorage.getItem(INVITE_KEY);
    if (!cloud.user || !invite) return;
    api.join(invite)
      .then(async (listId) => {
        localStorage.removeItem(INVITE_KEY);
        await cloud.sync();
        await cloud.sync();
        setActiveId(listId);
        setTab('lists');
        toast('You joined a shared list');
      })
      .catch((error) => toast(error.message));
  }, [cloud.user]);

  const share = async (listId) => {
    if (!cloud.user) {
      setTab('settings');
      return toast('Sign in to share a list');
    }
    try {
      await cloud.sync();
      const url = `${window.location.origin}/?join=${await api.inviteCode(listId)}`;
      if (navigator.share) await navigator.share({ title: 'Join my shopping list', url });
      else {
        await navigator.clipboard.writeText(url);
        toast('Invite link copied');
      }
    } catch (error) {
      if (error.name !== 'AbortError') toast('Could not create the invite. Try again when online.');
    }
  };

  const addToList = (items, listId) => {
    const added = items.filter((i) => i.name).map((i) => ({ ...i, id: uid(), checked: false }));
    const before = data.lists.find((l) => l.id === listId)?.items ?? [];
    const after = mergeItems(before, added);
    const patch = (fn) => setData((d) => ({ ...d, lists: d.lists.map((l) => (l.id === listId ? { ...l, items: fn(l.items) } : l)) }));
    patch((list) => mergeItems(list, added));
    setActiveId(listId);
    setTab('lists');
    // Undo puts back exactly the items this changed, and leaves the rest alone.
    const touched = new Set([...before, ...after].filter((i) => !before.includes(i) || !after.includes(i)).map((i) => i.id));
    toast(`Added ${added.length} items`, () =>
      patch((list) => [...list.filter((i) => !touched.has(i.id)), ...before.filter((i) => touched.has(i.id))])
    );
  };

  return (
    <div className="app">
      <main>
        {tab === 'lists' && <Lists data={data} setData={setData} activeId={activeId} setActiveId={setActiveId} toast={toast} onShare={supabase && share} />}
        {tab === 'recipes' && (
          <Recipes data={data} setData={setData} shared={shared} onSharedUsed={() => setShared('')} toast={toast} onAddToList={addToList} />
        )}
        {tab === 'settings' && <Settings data={data} setData={setData} toast={toast} cloud={cloud} />}
      </main>
      {note && (
        <div className="toast" role="status">
          {note.message}
          {note.undo && <button onClick={() => { note.undo(); setNote(null); }}>Undo</button>}
        </div>
      )}
      <nav className="bottom">
        {TABS.map(([id, label, icon]) => (
          <button key={id} className={tab === id ? 'active' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
            <Icon name={icon} />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

function Settings({ data, setData, toast, cloud }) {
  const fileRef = useRef(null);

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...data, sync: undefined }, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `pantry-list-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importData = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!isBackup(parsed)) throw new Error('bad');
      const previous = data;
      if (cloud.user) {
        setData((d) => ({ ...d, recipes: mergeRecipes(d.recipes, parsed.recipes) }));
        toast(`Updated ${parsed.recipes.length} recipes`, () => setData((d) => ({ ...d, recipes: previous.recipes })));
      } else {
        setData({ history: {}, ...parsed, sync: undefined });
        toast('Backup restored', () => setData(previous));
      }
    } catch {
      toast('That file is not a Pantry List backup.');
    }
  };

  return (
    <>
      <header className="page-head"><h1>Settings</h1></header>
      {supabase && <Account cloud={cloud} setData={setData} />}
      <section className="panel padded">
        <h2>Your data</h2>
        <p className="muted">{cloud.user ? 'Your data syncs to your account.' : 'Lists and recipes are stored only on this device. Export a backup now and then.'}</p>
        <button className="primary" onClick={exportData}>Export backup</button>
        <button className="secondary" onClick={() => fileRef.current.click()}>
          {cloud.user ? 'Import recipes from a backup' : 'Restore from backup'}
        </button>
        <input ref={fileRef} type="file" accept="application/json" hidden onChange={importData} />
      </section>
    </>
  );
}
