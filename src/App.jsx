import { useEffect, useRef, useState } from 'react';
import ImportPanel from './ImportPanel.jsx';

const STORAGE_KEY = 'pantry-list-v1';
const AISLES = [
  'Produce',
  'Dairy & Eggs',
  'Meat & Seafood',
  'Bakery',
  'Pantry',
  'Frozen',
  'Drinks',
  'Household',
  'Other',
];

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

function loadData() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (parsed && Array.isArray(parsed.lists) && Array.isArray(parsed.recipes)) return parsed;
  } catch {
    // Corrupt or missing data: start fresh below.
  }
  return { lists: [{ id: uid(), name: 'Groceries', items: [] }], recipes: [] };
}

function groupByAisle(items) {
  const groups = AISLES.map((aisle) => ({ aisle, items: [] }));
  items.forEach((item) => {
    const group = groups.find((g) => g.aisle === item.aisle) ?? groups[groups.length - 1];
    group.items.push(item);
  });
  return groups.filter((g) => g.items.length > 0);
}

// Read once, when the app is opened through the share menu.
const SHARED = (() => {
  const params = new URLSearchParams(window.location.search);
  const text = ['title', 'text', 'url'].map((k) => params.get(k)).filter(Boolean).join('\n');
  if (text) window.history.replaceState(null, '', window.location.pathname);
  return text;
})();

export default function App() {
  const [data, setData] = useState(loadData);
  const [tab, setTab] = useState(SHARED ? 'recipes' : 'lists');
  const [shared, setShared] = useState(SHARED);
  const [draft, setDraft] = useState(null);

  const showDraft = (recipe) => {
    setShared('');
    setDraft({ ...recipe, key: uid() });
  };
  const [activeId, setActiveId] = useState(() => data.lists[0]?.id ?? null);
  const fileRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  const list = data.lists.find((l) => l.id === activeId) ?? data.lists[0] ?? null;

  // ----- list actions -----
  const addList = () => {
    const name = prompt('Name for the new list?')?.trim();
    if (!name) return;
    const newList = { id: uid(), name, items: [] };
    setData((d) => ({ ...d, lists: [...d.lists, newList] }));
    setActiveId(newList.id);
  };

  const deleteList = (id) => {
    if (!confirm('Delete this list and everything on it?')) return;
    setData((d) => ({ ...d, lists: d.lists.filter((l) => l.id !== id) }));
  };

  const updateItems = (listId, fn) =>
    setData((d) => ({
      ...d,
      lists: d.lists.map((l) => (l.id === listId ? { ...l, items: fn(l.items) } : l)),
    }));

  const addItem = (listId, item) =>
    updateItems(listId, (items) => [...items, { id: uid(), checked: false, ...item }]);
  const toggleItem = (listId, itemId) =>
    updateItems(listId, (items) =>
      items.map((i) => (i.id === itemId ? { ...i, checked: !i.checked } : i))
    );
  const deleteItem = (listId, itemId) =>
    updateItems(listId, (items) => items.filter((i) => i.id !== itemId));
  const clearChecked = (listId) =>
    updateItems(listId, (items) => items.filter((i) => !i.checked));

  // ----- recipe actions -----
  const addRecipe = (recipe) =>
    setData((d) => ({ ...d, recipes: [...d.recipes, { id: uid(), ...recipe }] }));
  const deleteRecipe = (id) => {
    if (!confirm('Delete this recipe?')) return;
    setData((d) => ({ ...d, recipes: d.recipes.filter((r) => r.id !== id) }));
  };
  const addRecipeToList = (recipe, listId) => {
    const newItems = recipe.ingredients.map((name) => ({
      id: uid(),
      name,
      qty: '',
      aisle: 'Other',
      checked: false,
    }));
    updateItems(listId, (items) => [...items, ...newItems]);
    setActiveId(listId);
    setTab('lists');
  };

  // ----- backup (your data, in a file you own) -----
  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pantry-list-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importData = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.lists) || !Array.isArray(parsed.recipes)) throw new Error('bad');
      if (!confirm('Replace your current data with this backup?')) return;
      setData(parsed);
      setActiveId(parsed.lists[0]?.id ?? null);
    } catch {
      alert('That file is not a valid Pantry List backup.');
    }
  };

  return (
    <div className="app">
      <header className="topbar">
        <h1>Pantry List</h1>
        <div className="topbar-actions">
          <button className="ghost" onClick={exportData}>Export</button>
          <button className="ghost" onClick={() => fileRef.current?.click()}>Import</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={importData} />
        </div>
      </header>

      <nav className="tabs">
        <button className={tab === 'lists' ? 'tab active' : 'tab'} onClick={() => setTab('lists')}>
          Lists
        </button>
        <button className={tab === 'recipes' ? 'tab active' : 'tab'} onClick={() => setTab('recipes')}>
          Recipes
        </button>
      </nav>

      {tab === 'lists' && (
        <main>
          <div className="pills">
            {data.lists.map((l) => (
              <button
                key={l.id}
                className={l.id === list?.id ? 'pill active' : 'pill'}
                onClick={() => setActiveId(l.id)}
              >
                {l.name}
              </button>
            ))}
            <button className="pill add" onClick={addList}>+ New list</button>
          </div>

          {!list ? (
            <p className="muted">Create a list to get started.</p>
          ) : (
            <>
              <AddItemForm onAdd={(item) => addItem(list.id, item)} />

              {groupByAisle(list.items.filter((i) => !i.checked)).map((group) => (
                <section key={group.aisle} className="aisle">
                  <h3>{group.aisle}</h3>
                  <ul>
                    {group.items.map((item) => (
                      <ItemRow
                        key={item.id}
                        item={item}
                        onToggle={() => toggleItem(list.id, item.id)}
                        onDelete={() => deleteItem(list.id, item.id)}
                      />
                    ))}
                  </ul>
                </section>
              ))}

              {list.items.some((i) => i.checked) && (
                <section className="aisle done-section">
                  <div className="between">
                    <h3>In the cart</h3>
                    <button className="ghost" onClick={() => clearChecked(list.id)}>Clear</button>
                  </div>
                  <ul>
                    {list.items
                      .filter((i) => i.checked)
                      .map((item) => (
                        <ItemRow
                          key={item.id}
                          item={item}
                          onToggle={() => toggleItem(list.id, item.id)}
                          onDelete={() => deleteItem(list.id, item.id)}
                        />
                      ))}
                  </ul>
                </section>
              )}

              {list.items.length === 0 && <p className="muted">Nothing on this list yet.</p>}

              <button className="danger" onClick={() => deleteList(list.id)}>Delete this list</button>
            </>
          )}
        </main>
      )}

      {tab === 'recipes' && (
        <main>
          <ImportPanel shared={shared} onDraft={showDraft} />
          <RecipeForm
            key={draft?.key ?? 'new'}
            initial={draft}
            onSave={(recipe) => {
              addRecipe(recipe);
              setDraft(null);
            }}
          />
          {data.recipes.length === 0 && <p className="muted">No recipes saved yet.</p>}
          {data.recipes.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              lists={data.lists}
              onAddToList={addRecipeToList}
              onDelete={() => deleteRecipe(recipe.id)}
            />
          ))}
        </main>
      )}
    </div>
  );
}

function AddItemForm({ onAdd }) {
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');
  const [aisle, setAisle] = useState('Other');

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAdd({ name: name.trim(), qty: qty.trim(), aisle });
    setName('');
    setQty('');
  };

  return (
    <form className="row add-item" onSubmit={submit}>
      <input
        className="grow"
        placeholder="Add an item"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        className="qty"
        placeholder="Qty"
        value={qty}
        onChange={(e) => setQty(e.target.value)}
      />
      <select value={aisle} onChange={(e) => setAisle(e.target.value)} aria-label="Aisle">
        {AISLES.map((a) => (
          <option key={a}>{a}</option>
        ))}
      </select>
      <button type="submit">Add</button>
    </form>
  );
}

function ItemRow({ item, onToggle, onDelete }) {
  return (
    <li className={item.checked ? 'item done' : 'item'}>
      <label>
        <input type="checkbox" checked={item.checked} onChange={onToggle} />
        <span>{item.name}</span>
        {item.qty && <em>{item.qty}</em>}
      </label>
      <button className="ghost icon" onClick={onDelete} aria-label={`Delete ${item.name}`}>
        ×
      </button>
    </li>
  );
}

function RecipeForm({ initial, onSave }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [servings, setServings] = useState(initial?.servings ?? '');
  const [ingredients, setIngredients] = useState(initial?.ingredients.join('\n') ?? '');
  const [steps, setSteps] = useState(initial?.steps ?? '');

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      servings: servings.trim(),
      ingredients: ingredients
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      steps: steps.trim(),
      source: initial?.source ?? '',
    });
    setName('');
    setServings('');
    setIngredients('');
    setSteps('');
  };

  return (
    <form className="card" onSubmit={submit}>
      <h3>{initial ? 'Review imported recipe' : 'New recipe'}</h3>
      <input placeholder="Recipe name" value={name} onChange={(e) => setName(e.target.value)} />
      <input placeholder="Servings (optional)" value={servings} onChange={(e) => setServings(e.target.value)} />
      <textarea
        rows={6}
        placeholder={'Ingredients, one per line:\n2 eggs\n1 cup flour'}
        value={ingredients}
        onChange={(e) => setIngredients(e.target.value)}
      />
      <textarea
        rows={4}
        placeholder="Steps (optional)"
        value={steps}
        onChange={(e) => setSteps(e.target.value)}
      />
      <button type="submit">Save recipe</button>
    </form>
  );
}

function RecipeCard({ recipe, lists, onAddToList, onDelete }) {
  const [target, setTarget] = useState(lists[0]?.id ?? '');
  const value = lists.some((l) => l.id === target) ? target : lists[0]?.id ?? '';

  return (
    <article className="card">
      <div className="between">
        <h3>{recipe.name}</h3>
        <button className="ghost" onClick={onDelete}>Delete</button>
      </div>
      {recipe.servings && <p className="muted">Serves {recipe.servings}</p>}
      <ul className="ingredients">
        {recipe.ingredients.map((ing, i) => (
          <li key={i}>{ing}</li>
        ))}
      </ul>
      {recipe.steps && <p className="steps">{recipe.steps}</p>}
      {/^https?:\/\//i.test(recipe.source ?? '') && (
        <a href={recipe.source} target="_blank" rel="noreferrer">Original recipe</a>
      )}
      <div className="row">
        <select value={value} onChange={(e) => setTarget(e.target.value)} disabled={lists.length === 0}>
          {lists.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
        <button disabled={!value} onClick={() => onAddToList(recipe, value)}>
          Add ingredients to list
        </button>
      </div>
    </article>
  );
}
