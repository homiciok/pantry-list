import { useEffect, useState } from 'react';
import ImportPanel from './ImportPanel.jsx';
import { parseItem } from './lib/items.js';
import { convertCups, tidyIngredients, numberSteps, tidySteps } from './lib/units.js';
import { uid } from './lib/store.js';
import { Empty, Icon, Sheet } from './ui.jsx';

const isWeb = (url) => /^https?:\/\//i.test(url ?? '');

function Photo({ recipe }) {
  const [broken, setBroken] = useState(false);
  return recipe.image?.startsWith('https://') && !broken ? (
    <img className="photo" src={recipe.image} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
  ) : (
    <div className="photo placeholder" aria-hidden="true">{recipe.name.slice(0, 1).toUpperCase()}</div>
  );
}

export default function Recipes({ data, setData, shared, onSharedUsed, toast, onAddToList }) {
  const [openId, setOpenId] = useState(null);
  const [form, setForm] = useState(null); // recipe being created or edited
  const [adding, setAdding] = useState(Boolean(shared));
  const [query, setQuery] = useState('');
  const recipe = data.recipes.find((r) => r.id === openId);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [openId]);

  const save = (next) => {
    const id = next.id ?? uid();
    setData((d) => ({
      ...d,
      recipes: next.id ? d.recipes.map((r) => (r.id === id ? next : r)) : [...d.recipes, { ...next, id }],
    }));
    setForm(null);
    setOpenId(id);
  };

  const remove = () => {
    const gone = recipe;
    setData((d) => ({ ...d, recipes: d.recipes.filter((r) => r.id !== gone.id) }));
    setOpenId(null);
    toast(`Deleted “${gone.name}”`, () => setData((d) => ({ ...d, recipes: [...d.recipes, gone] })));
  };

  const shown = data.recipes.filter((r) =>
    `${r.name} ${r.ingredients.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <>
      {recipe ? (
        <RecipePage recipe={recipe} lists={data.lists} onBack={() => setOpenId(null)} onEdit={() => setForm(recipe)} onDelete={remove} onAddToList={onAddToList} />
      ) : (
        <>
          <header className="page-head">
            <h1>Recipes</h1>
            <button className="round primary" aria-label="New recipe" onClick={() => setAdding(true)}><Icon name="plus" /></button>
          </header>
          {data.recipes.length > 0 && (
            <input type="search" aria-label="Search recipes" placeholder="Search by name or ingredient" value={query} onChange={(e) => setQuery(e.target.value)} />
          )}
          {!data.recipes.length && <Empty emoji="🍲" title="No recipes yet">Tap + to import one from a website or a caption, or type your own.</Empty>}
          <div className="grid">
            {shown.map((r) => (
              <button key={r.id} className="recipe-card" onClick={() => setOpenId(r.id)}>
                <Photo key={r.image} recipe={r} />
                <strong>{r.name}</strong>
                <small>{r.ingredients.length} ingredients</small>
              </button>
            ))}
          </div>
        </>
      )}

      {adding && (
        <Sheet title="Add a recipe" onClose={() => { setAdding(false); onSharedUsed(); }}>
          <ImportPanel
            shared={shared}
            onDraft={(draft) => { onSharedUsed(); setAdding(false); setForm(draft); }}
          />
          <button className="secondary" onClick={() => { onSharedUsed(); setAdding(false); setForm({ name: '', servings: '', ingredients: [], steps: '' }); }}>
            Write it myself
          </button>
        </Sheet>
      )}
      {form && <RecipeForm initial={form} onClose={() => setForm(null)} onSave={save} />}
    </>
  );
}

function RecipePage({ recipe, lists, onBack, onEdit, onDelete, onAddToList }) {
  const [skipped, setSkipped] = useState([]);
  const [target, setTarget] = useState('');
  const listId = lists.some((l) => l.id === target) ? target : lists[0]?.id;
  const chosen = recipe.ingredients.filter((ing, i) => !ing.endsWith(':') && !skipped.includes(i));
  const toggle = (i) => setSkipped((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]));

  return (
    <article>
      <div className="between">
        <button className="round" aria-label="Back to recipes" onClick={onBack}><Icon name="back" /></button>
        <div className="row">
          <button className="round" aria-label="Edit recipe" onClick={onEdit}><Icon name="edit" /></button>
          <button className="round" aria-label="Delete recipe" onClick={onDelete}><Icon name="trash" /></button>
        </div>
      </div>
      <Photo key={recipe.image} recipe={recipe} />
      <h1>{recipe.name}</h1>
      <p className="muted">
        {recipe.servings && `Serves ${recipe.servings} `}
        {isWeb(recipe.source) && <a href={recipe.source} target="_blank" rel="noreferrer">Original recipe</a>}
      </p>

      <h3>Ingredients</h3>
      <ul className="panel">
        {recipe.ingredients.map((ing, i) => ing.endsWith(':') ? (
          <li key={i} className="pick"><strong>{ing.slice(0, -1)}</strong></li>
        ) : (
          <li key={i}>
            <label className="pick">
              <input type="checkbox" checked={!skipped.includes(i)} onChange={() => toggle(i)} />
              {ing}
            </label>
          </li>
        ))}
      </ul>
      {lists.length > 0 && (
        <div className="row add-to">
          <select aria-label="List" value={listId} onChange={(e) => setTarget(e.target.value)}>
            {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <button className="primary" disabled={!chosen.length} onClick={() => onAddToList(chosen.map(parseItem), listId)}>
            Add {chosen.length} to list
          </button>
        </div>
      )}

      {recipe.steps && (
        <>
          <h3>Method</h3>
          <ol className="steps">{tidySteps(recipe.steps).split('\n').map((s, i) => <li key={i}>{s}</li>)}</ol>
        </>
      )}
    </article>
  );
}

function RecipeForm({ initial, onClose, onSave }) {
  const [form, setForm] = useState({ ...initial, ingredients: tidyIngredients(initial.ingredients).join('\n'), steps: numberSteps(initial.steps) });
  const [toGrams, setToGrams] = useState(false);
  const lines = tidyIngredients(form.ingredients.split('\n'));
  const converted = lines.map(convertCups);
  const changes = converted.filter((line, i) => line !== lines[i]);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave({
      ...form,
      name: form.name.trim(),
      ingredients: toGrams ? converted : lines,
      steps: tidySteps(form.steps),
    });
  };
  // Closing on an outside tap would lose typed text, so only the button closes.
  return (
    <div className="backdrop">
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Recipe">
        <div className="between">
          <h2>{initial.id ? 'Edit recipe' : 'Check and save'}</h2>
          <button type="button" className="ghost" onClick={onClose}>Cancel</button>
        </div>
        <form onSubmit={submit}>
          <label>Name<input required value={form.name} onChange={set('name')} /></label>
          <label>Servings<input value={form.servings ?? ''} onChange={set('servings')} /></label>
          <label>Ingredients, one per line<textarea rows={7} value={form.ingredients} onChange={set('ingredients')} /></label>
          <label className="switch">
            <input type="checkbox" role="switch" checked={toGrams} onChange={(e) => setToGrams(e.target.checked)} />
            Convert cups to grams
          </label>
          {toGrams && (
            <p className="muted" role="status">
              {changes.length ? `Will be saved as: ${changes.join(', ')}` : 'No cup amounts found for products I know.'}
            </p>
          )}
          <label>Method, one step per line<textarea rows={6} value={form.steps} onChange={set('steps')} /></label>
          <label>Photo address (optional)<input type="url" value={form.image ?? ''} onChange={set('image')} /></label>
          <button className="primary">Save recipe</button>
        </form>
      </div>
    </div>
  );
}
