import { useState } from 'react';
import { AISLES, parseItem } from './lib/items.js';
import { mergeItems, productKey } from './lib/units.js';
import { uid } from './lib/store.js';
import { Empty, Icon, Sheet } from './ui.jsx';

export default function Lists({ data, setData, activeId, setActiveId, toast, onShare }) {
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(null);
  const [listSheet, setListSheet] = useState(null);
  const list = data.lists.find((l) => l.id === activeId) ?? data.lists[0];

  const patch = (listId, fn) =>
    setData((d) => ({ ...d, lists: d.lists.map((l) => (l.id === listId ? { ...l, items: fn(l.items) } : l)) }));

  const add = (value) => {
    if (!list) return;
    const item = parseItem(value);
    if (!item.name) return;
    const key = item.name.toLowerCase();
    // Remember the aisle the user chose last time.
    item.aisle = data.history[key]?.aisle ?? item.aisle;
    setData((d) => ({
      ...d,
      history: { ...d.history, [key]: { name: item.name, aisle: item.aisle, count: (d.history[key]?.count ?? 0) + 1 } },
      lists: d.lists.map((l) => {
        if (l.id !== list.id) return l;
        // Something already in the cart moves back instead of appearing twice.
        const rest = l.items.filter((i) => !(i.checked && productKey(i.name) === productKey(item.name)));
        return { ...l, items: mergeItems(rest, [{ ...item, id: uid(), checked: false }]) };
      }),
    }));
    setText('');
  };

  const remove = (ids, message) => {
    const listId = list.id;
    const removed = list.items.filter((i) => ids.includes(i.id));
    patch(listId, (items) => items.filter((i) => !ids.includes(i.id)));
    toast(message, () => patch(listId, (items) => [...items, ...removed]));
  };

  const saveList = (name) => {
    if (listSheet.id) setData((d) => ({ ...d, lists: d.lists.map((l) => (l.id === listSheet.id ? { ...l, name } : l)) }));
    else {
      const id = uid();
      setData((d) => ({ ...d, lists: [...d.lists, { id, name, items: [] }] }));
      setActiveId(id);
    }
    setListSheet(null);
  };

  const deleteList = () => {
    const gone = list;
    setData((d) => ({ ...d, lists: d.lists.filter((l) => l.id !== gone.id) }));
    setListSheet(null);
    toast(`Deleted “${gone.name}”`, () => setData((d) => ({ ...d, lists: [...d.lists, gone] })));
  };

  const open = list?.items.filter((i) => !i.checked) ?? [];
  const done = list?.items.filter((i) => i.checked) ?? [];
  const typed = text.trim().toLowerCase();
  const onList = new Set(open.map((i) => i.name.toLowerCase()));
  const suggestions = Object.values(data.history)
    .filter((h) => !onList.has(h.name.toLowerCase()) && h.name.toLowerCase().includes(typed))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const row = (item) => (
    <li key={item.id} className={item.checked ? 'item done' : 'item'}>
      <button
        className="check"
        aria-label={`${item.checked ? 'Uncheck' : 'Check'} ${item.name}`}
        onClick={() => patch(list.id, (items) => items.map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)))}
      >
        {item.checked && <Icon name="check" />}
      </button>
      <button className="item-body" onClick={() => setEditing(item)}>
        <span>{item.name}</span>
        {item.qty && <em>{item.qty}</em>}
      </button>
    </li>
  );

  return (
    <>
      <header className="page-head">
        <h1>{list?.name ?? 'Lists'}</h1>
        {list && <button className="round" aria-label="List settings" onClick={() => setListSheet(list)}><Icon name="edit" /></button>}
      </header>
      <div className="chips">
        {data.lists.map((l) => (
          <button key={l.id} className={l.id === list?.id ? 'chip active' : 'chip'} onClick={() => setActiveId(l.id)}>
            {l.name} <small>{l.items.filter((i) => !i.checked).length}</small>
          </button>
        ))}
        <button className="chip" onClick={() => setListSheet({ name: '' })}>+ New</button>
      </div>

      {!list && <Empty emoji="🗒️" title="No lists yet">Tap “+ New” to make one.</Empty>}
      {list && !list.items.length && <Empty emoji="🧺" title="Your list is empty">Type something like “2 l milk” below.</Empty>}

      {AISLES.map((aisle) => {
        const items = open.filter((i) => (AISLES.includes(i.aisle) ? i.aisle : 'Other') === aisle);
        return items.length ? (
          <section key={aisle}>
            <h3>{aisle}</h3>
            <ul className="panel">{items.map(row)}</ul>
          </section>
        ) : null;
      })}

      {done.length > 0 && (
        <section>
          <div className="between">
            <h3>In the cart · {done.length}</h3>
            <button className="ghost" onClick={() => remove(done.map((i) => i.id), 'Cart cleared')}>Clear</button>
          </div>
          <ul className="panel">{done.map(row)}</ul>
        </section>
      )}

      {list && (
        <div className="addbar">
          {suggestions.length > 0 && (
            <div className="chips">
              {suggestions.map((s) => <button key={s.name} className="chip" onClick={() => add(s.name)}>+ {s.name}</button>)}
            </div>
          )}
          <form onSubmit={(e) => { e.preventDefault(); add(text); }}>
            <input aria-label="Add an item" placeholder="Add an item, e.g. 2 l milk" value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="done" />
            <button className="round primary" aria-label="Add"><Icon name="plus" /></button>
          </form>
        </div>
      )}

      {editing && (
        <ItemSheet
          item={editing}
          onClose={() => setEditing(null)}
          onSave={(next) => {
            patch(list.id, (items) => items.map((i) => (i.id === next.id ? next : i)));
            const key = next.name.toLowerCase();
            setData((d) => ({ ...d, history: { ...d.history, [key]: { count: 1, ...d.history[key], name: next.name, aisle: next.aisle } } }));
            setEditing(null);
          }}
          onDelete={() => { remove([editing.id], `Removed ${editing.name}`); setEditing(null); }}
        />
      )}
      {listSheet && (
        <ListSheet list={listSheet} onClose={() => setListSheet(null)} onSave={saveList} onDelete={deleteList} onShare={onShare} />
      )}
    </>
  );
}

function ItemSheet({ item, onClose, onSave, onDelete }) {
  const [form, setForm] = useState(item);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  return (
    <Sheet title="Edit item" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (form.name.trim()) onSave({ ...form, name: form.name.trim() }); }}>
        <label>Name<input value={form.name} onChange={set('name')} /></label>
        <label>Quantity<input value={form.qty} onChange={set('qty')} /></label>
        <label>Aisle<select value={form.aisle} onChange={set('aisle')}>{AISLES.map((a) => <option key={a}>{a}</option>)}</select></label>
        <button className="primary">Save</button>
        <button type="button" className="danger" onClick={onDelete}>Remove item</button>
      </form>
    </Sheet>
  );
}

function ListSheet({ list, onClose, onSave, onDelete, onShare }) {
  const [name, setName] = useState(list.name);
  return (
    <Sheet title={list.id ? 'Edit list' : 'New list'} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(name.trim()); }}>
        <label>Name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} /></label>
        <button className="primary">Save</button>
        {list.id && onShare && <button type="button" className="secondary" onClick={() => { onClose(); onShare(list.id); }}>Invite someone</button>}
        {list.id && <button type="button" className="danger" onClick={onDelete}>Delete list</button>}
      </form>
    </Sheet>
  );
}
