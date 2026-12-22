// Reads the schema.org Recipe block that most recipe sites publish.
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', frac12: '½', frac14: '¼', frac34: '¾', deg: '°', hellip: '…', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', bdquo: '„', acirc: 'â', icirc: 'î' };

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

const METHOD = /mod(?:ul)? de preparare|preparare|instruc[tț]iuni|instructions|method|directions|how to make/i;

// Some sites publish only a teaser in their recipe data. Read the steps from the
// page itself: the longest list (or set of paragraphs) under a "method" heading.
function visibleSteps(html) {
  const page = html.replace(/<(script|style)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, '');
  const headings = [...page.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)];
  let best = [];
  headings.forEach((heading, i) => {
    if (!METHOD.test(clean(heading[2]))) return;
    const section = page.slice(heading.index + heading[0].length, headings[i + 1]?.index);
    const list = section.match(/<ol\b[^>]*>([\s\S]*?)<\/ol>/i)?.[1];
    const found = [...(list ?? section).matchAll(list ? /<li\b[^>]*>([\s\S]*?)<\/li>/gi : /<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => clean(m[1]))
      .filter(Boolean);
    if (found.length > best.length) best = found;
  });
  return best;
}

const isTeaser = (method) => method.length < 2 || /(…|\.\.\.)\]?$/.test(method.at(-1));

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
    const ingredients = [...new Set([].concat(recipe.recipeIngredient ?? recipe.ingredients ?? []).map(clean).filter(Boolean))];
    let method = steps(recipe.recipeInstructions);
    if (isTeaser(method)) {
      const visible = visibleSteps(html);
      if (visible.length > method.length) method = visible;
    }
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
