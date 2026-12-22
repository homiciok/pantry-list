import { useEffect, useRef, useState } from 'react';
import Lists from './Lists.jsx';
import Recipes from './Recipes.jsx';
import { isBackup, uid, useStore } from './lib/store.js';
import { Icon } from './ui.jsx';

// Read once, when the app is opened through the share menu.
const SHARED = (() => {
  const params = new URLSearchParams(window.location.search);
  const text = ['title', 'text', 'url'].map((k) => params.get(k)).filter(Boolean).join('\n');
  if (text) window.history.replaceState(null, '', window.location.pathname);
  return text;
})();

const TABS = [['lists', 'Lists', 'list'], ['recipes', 'Recipes', 'book'], ['settings', 'Settings', 'gear']];

export default function App() {
  const [data, setData] = useStore();
  const [tab, setTab] = useState(SHARED ? 'recipes' : 'lists');
  const [activeId, setActiveId] = useState(data.lists[0]?.id);
  const [shared, setShared] = useState(SHARED);
  const [note, setNote] = useState(null);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 6000);
    return () => clearTimeout(timer);
  }, [note]);

  const toast = (message, undo) => setNote({ message, undo });

  const addToList = (items, listId) => {
    const added = items.map((i) => ({ ...i, id: uid(), checked: false }));
    const ids = new Set(added.map((i) => i.id));
    const patch = (fn) => setData((d) => ({ ...d, lists: d.lists.map((l) => (l.id === listId ? { ...l, items: fn(l.items) } : l)) }));
    patch((list) => [...list, ...added]);
    setActiveId(listId);
    setTab('lists');
    toast(`Added ${added.length} items`, () => patch((list) => list.filter((i) => !ids.has(i.id))));
  };

  return (
    <div className="app">
      <main>
        {tab === 'lists' && <Lists data={data} setData={setData} activeId={activeId} setActiveId={setActiveId} toast={toast} />}
        {tab === 'recipes' && (
          <Recipes data={data} setData={setData} shared={shared} onSharedUsed={() => setShared('')} toast={toast} onAddToList={addToList} />
        )}
        {tab === 'settings' && <Settings data={data} setData={setData} toast={toast} />}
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

function Settings({ data, setData, toast }) {
  const fileRef = useRef(null);

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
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
      setData({ history: {}, ...parsed });
      toast('Backup restored', () => setData(previous));
    } catch {
      toast('That file is not a Pantry List backup.');
    }
  };

  return (
    <>
      <header className="page-head"><h1>Settings</h1></header>
      <section className="panel padded">
        <h2>Your data</h2>
        <p className="muted">Lists and recipes are stored only on this device. Export a backup now and then.</p>
        <button className="primary" onClick={exportData}>Export backup</button>
        <button className="secondary" onClick={() => fileRef.current.click()}>Restore from backup</button>
        <input ref={fileRef} type="file" accept="application/json" hidden onChange={importData} />
      </section>
    </>
  );
}
