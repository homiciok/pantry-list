// Reads the schema.org Recipe block that most recipe sites publish.
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', frac12: '½', frac14: '¼', frac34: '¾', deg: '°' };

const decode = (s) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
    if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? m;
    const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : m;
  });

const clean = (v) =>
  typeof v === 'string' || typeof v === 'number'
    ? decode(decode(String(v)).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()
    : '';

const isRecipe = (node) => [].concat(node['@type'] ?? []).includes('Recipe');

function findRecipe(node, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 8) return null;
  if (!Array.isArray(node) && isRecipe(node)) return node;
  for (const child of Object.values(node)) {
    const found = findRecipe(child, depth + 1);
    if (found) return found;
  }
  return null;
}

function steps(value) {
  if (!value) return [];
  if (typeof value === 'string') return value.split(/\n|<\/p>|<br\s*\/?>|<\/li>/i).map(clean).filter(Boolean);
  if (Array.isArray(value)) return value.flatMap(steps);
  if (value.itemListElement) return steps(value.itemListElement);
  return [clean(value.text || value.name)].filter(Boolean);
}

function photo(value) {
  const first = [].concat(value ?? [])[0];
  const url = typeof first === 'string' ? first : first?.url;
  return typeof url === 'string' && url.startsWith('https://') ? decode(url) : '';
}

export function extractRecipe(html) {
  const blocks = html.matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi);
  for (const [, raw] of blocks) {
    let data;
    try {
      data = JSON.parse(raw.trim());
    } catch {
      continue;
    }
    const recipe = findRecipe(data);
    if (!recipe) continue;
    const ingredients = [].concat(recipe.recipeIngredient ?? recipe.ingredients ?? []).map(clean).filter(Boolean);
    const method = steps(recipe.recipeInstructions);
    if (!ingredients.length && !method.length) continue;
    return {
      name: clean(recipe.name),
      servings: clean([].concat(recipe.recipeYield ?? [])[0]),
      ingredients,
      steps: method.join('\n'),
      image: photo(recipe.image),
    };
  }
  return null;
}
