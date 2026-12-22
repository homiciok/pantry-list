import test from 'node:test';
import assert from 'node:assert/strict';
import { extractRecipe } from '../src/lib/recipeJsonLd.js';
import { parseCaption } from '../src/lib/captionParser.js';
import { onRequestGet } from '../functions/api/import.js';

const page = `<script type="application/ld+json">{"@graph":[{"@type":["Recipe"],"name":"Mac &amp; Cheese","recipeYield":["4","4 servings"],
"recipeIngredient":["200 g pasta","1 cup cheese"],"recipeInstructions":[{"@type":"HowToSection","itemListElement":[{"text":"Boil."},{"text":"Mix."}]}]}]}</script>`;

test('reads a schema.org recipe', () => {
  assert.deepEqual(extractRecipe(page), { name: 'Mac & Cheese', servings: '4', ingredients: ['200 g pasta', '1 cup cheese'], steps: 'Boil.\nMix.', image: '' });
  assert.equal(extractRecipe('<p>no recipe</p>'), null);
});

test('reads an English caption', () => {
  const r = parseCaption('Banana pancakes 🥞\n\nIngredients:\n- 2 bananas\n- 2 eggs\n\nMethod:\n1. Mash.\n2. Fry.\n\n#pancakes #breakfast');
  assert.equal(r.name, 'Banana pancakes 🥞');
  assert.deepEqual(r.ingredients, ['2 bananas', '2 eggs']);
  assert.equal(r.steps, 'Mash.\nFry.');
});

test('reads a Romanian caption', () => {
  const r = parseCaption('Clătite\nIngrediente:\n2 ouă\n250 ml lapte\nMod de preparare:\nAmestecă tot.');
  assert.deepEqual(r.ingredients, ['2 ouă', '250 ml lapte']);
  assert.equal(r.steps, 'Amestecă tot.');
});

test('finds no ingredients in a teaser caption', () => {
  assert.deepEqual(parseCaption('The best pasta ever! Recipe in the video\n#food').ingredients, []);
});

test('rejects unsafe or cross-site requests', async () => {
  const call = (url, headers) => onRequestGet({ request: new Request(`https://app.test/api/import?url=${encodeURIComponent(url)}`, { headers }) });
  for (const bad of ['file:///etc/passwd', 'http://localhost/', 'http://127.1/', 'http://[::1]/', 'https://www.instagram.com/reel/x/'])
    assert.equal((await call(bad)).status, 400, bad);
  assert.equal((await call('https://example.com', { 'sec-fetch-site': 'cross-site' })).status, 403);
});

test('imports through the function, following redirects', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) =>
    url.pathname === '/old'
      ? new Response(null, { status: 301, headers: { location: '/new' } })
      : new Response(page, { headers: { 'content-type': 'text/html' } }));
  const res = await onRequestGet({ request: new Request('https://app.test/api/import?url=https://food.example/old') });
  assert.equal((await res.json()).recipe.source, 'https://food.example/new');
});

test('reads steps from the page when the recipe data only has a teaser', () => {
  const html = `<script type="application/ld+json">{"@type":"Recipe","name":"Cremă","recipeIngredient":["lapte","vanilie","vanilie"],
  "recipeInstructions":"Rețetă video pas cu pas. Modul de &hellip;"}</script>
  <h2>Mod de preparare – rețetă video</h2><div><p>Video</p></div>
  <h2>Mod de preparare – pașii în <span>format text</span></h2>
  <ol><li>Fierbe laptele.</li><li><p>Freacă gălbenușurile.</p></li></ol><h2>Comentarii</h2><ol><li>a</li><li>b</li><li>c</li></ol>`;
  const recipe = extractRecipe(html);
  assert.equal(recipe.steps, 'Fierbe laptele.\nFreacă gălbenușurile.');
  assert.deepEqual(recipe.ingredients, ['lapte', 'vanilie']);
});
