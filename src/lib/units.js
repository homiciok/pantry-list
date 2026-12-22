// Tidying ingredient lines, adding up quantities and converting cups.
const FRACTIONS = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
export const NUMBER = '(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+(?:[.,]\\d+)?(?:\\s*[½¼¾⅓⅔⅛])?|[½¼¾⅓⅔⅛])';

const WORDS = [
  ['kg', 'kilograme|kilogram|kilos?|kgs?'],
  ['g', 'grame|grams?|gr|g'],
  ['ml', 'mililitri|mililitru|millilit(?:er|re)s?|ml'],
  ['l', 'litri|litru|lit(?:er|re)s?|l'],
  ['tbsp', 'tablespoons?|tbsp|linguri|lingur[ăa]'],
  ['tsp', 'teaspoons?|tsp|linguri[țt]e|linguri[țt][ăa]'],
  ['cup', 'cups?|c[ăa]ni|can[ăa]'],
];

const FRACTION_TEXT = { '1/2': '½', '1/4': '¼', '3/4': '¾', '1/3': '⅓', '2/3': '⅔', '0.25': '¼', '0,25': '¼', '0.5': '½', '0,5': '½', '0.75': '¾', '0,75': '¾' };
const SPOON = '(?=(?:linguri|lingur|praf|v[âa]rf|cup|can[ăa]|pinch|teaspoon|tablespoon|tsp|tbsp))';

export function cleanLine(line) {
  let text = line
    .replace(/\s+/g, ' ')
    .replace(/^[^\p{L}\p{N}½¼¾⅓⅔⅛(]+/u, '') // bullets, dashes, "!", emojis
    .replace(/^\d{1,2}[.)](?!\d)\s*/, '') // "1.unt", "2) eggs"
    .replace(/[\s.,;!*•\-–—]+$/u, '')
    .trim()
    // "o linguriță si jumatate de sare", "un sfert de linguriță", "o linguriță"
    .replace(/^(?:o|un|una) (linguri[țt][ăa]|lingur[ăa]|can[ăa]) [șs]i jum[ăa]tate(?: de)?/iu, '1½ $1')
    .replace(/^(?:un sfert|1\/4) de /iu, '¼ ')
    .replace(/^(?:o )?jum[ăa]tate de /iu, '½ ')
    .replace(new RegExp(`^(?:o|un|una|a) ${SPOON}`, 'iu'), '1 ')
    .replace(/(?<![\d/.,])(1\/2|1\/4|3\/4|1\/3|2\/3|0[.,]25|0[.,]5|0[.,]75)(?![\d/.,%])/g, (m) => FRACTION_TEXT[m])
    .replace(/(\d) ([½¼¾⅓⅔⅛])/g, '$1$2');
  // "80 de grame zahăr", "500ml. – lapte" -> "80 g zahăr", "500 ml lapte"
  for (const [unit, words] of WORDS)
    text = text.replace(
      new RegExp(`(?<![\\p{L}\\d.,])(\\d+(?:[.,]\\d+)?[½¼¾⅓⅔⅛]?|[½¼¾⅓⅔⅛])\\s*(?:de\\s+)?(?:${words})(?![\\p{L}])(?:\\s*\\.)?`, 'giu'),
      `$1 ${unit}`
    );
  return text
    .replace(/([\d½¼¾⅓⅔⅛]) ?oz\b/gi, '$1 oz')
    .replace(/^([\d½¼¾⅓⅔⅛.,]+(?: (?:kg|g|ml|l|tbsp|tsp|cup))?)\s*[–—:]\s*|^([\d½¼¾⅓⅔⅛.,]+ (?:kg|g|ml|l|tbsp|tsp|cup))\s+-\s+/u, (_, a, b) => `${a ?? b} `)
    .replace(/^([\d½¼¾⅓⅔⅛.,]+ (?:kg|g|ml|l|tbsp|tsp|cup)) (?:de|of) /iu, '$1 ')
    .replace(/^([\d½¼¾⅓⅔⅛.,]+ (?:kg|g|ml))\s*\/\s*([\d½¼¾⅓⅔⅛.,]+ (?:oz|lb))\s+(.+)$/iu, '$1 $3 ($2)') // "125 g/4½ oz butter"
    .replace(/ plus (?=[\d½¼¾])/gi, ' + ');
}

const JUNK = /^(?:\d{1,2}[/.]\d{1,2}[/.]\d{2,4}\b.*|(?:\d+ ?(?:h|hr|hours?|ore|or[ăa]) ?)?\d+ ?(?:mins?|minutes?|minute)|\d+ comments?|(?:prep|cook|total) time\b.*)$/iu;
const HEADING = /^(?:blat|bezea|crem[aă]|glazur[aă]|sos|topping|filling|dough|frosting|pentru [^\d:,]{2,30}|for the [^\d:,]{2,30})$/iu;

// The house style for a recipe's ingredient list.
export const tidyIngredients = (lines) =>
  lines.map(cleanLine).filter((l) => l && !JUNK.test(l)).map((l) => (HEADING.test(l) ? `${l}:` : l));

// Steps are stored without numbers; the form and recipe page add them.
export const tidySteps = (text) =>
  text.split('\n').map((s) => s.trim().replace(/^\d{1,2}[.)]\s+/, '')).filter(Boolean).join('\n');

export function toNumber(text) {
  return String(text).trim().split(/\s+|(?=[½¼¾⅓⅔⅛])/).reduce((sum, part) => {
    if (part in FRACTIONS) return sum + FRACTIONS[part];
    const [a, b] = part.replace(',', '.').split('/');
    return sum + (b ? Number(a) / Number(b) : Number(a));
  }, 0);
}

const round = (n) => String(Math.round(n * 100) / 100);

// Mass is held in g and volume in ml, so "1 kg" and "200 g" can be added.
const SCALE = { g: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100], l: ['ml', 1000] };
const COUNT = /^(x|pcs?|buc(?:[ăa][țt]i)?)?$/i;
const PLURALS = { cups: 'cup', cans: 'can', packs: 'pack', bottles: 'bottle', cloves: 'clove', plicuri: 'plic' };

function parseQty(qty) {
  const m = qty.trim().match(new RegExp(`^(?:x\\s*)?(${NUMBER})\\s*(\\p{L}*)$`, 'iu'));
  if (!m) return null;
  const word = m[2].toLowerCase();
  if (COUNT.test(word)) return { kind: '', value: toNumber(m[1]) };
  const [kind, factor] = SCALE[word] ?? [PLURALS[word] ?? word, 1];
  return { kind, value: toNumber(m[1]) * factor };
}

export function formatQty(value, kind) {
  if ((kind === 'g' || kind === 'ml') && value >= 1000) return `${round(value / 1000)} ${kind === 'g' ? 'kg' : 'l'}`;
  return kind ? `${round(value)} ${kind}` : round(value);
}

// Adds quantities of the same kind; different kinds are listed: "200 g + 2".
export function addQty(...quantities) {
  const totals = new Map();
  const other = [];
  for (const part of quantities.flatMap((q) => (q ?? '').split(' + ')).filter(Boolean)) {
    const parsed = parseQty(part);
    if (parsed) totals.set(parsed.kind, (totals.get(parsed.kind) ?? 0) + parsed.value);
    else other.push(part);
  }
  return [...[...totals].map(([kind, value]) => formatQty(value, kind)), ...other].join(' + ');
}

export const productKey = (name) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim()
    .replace(/(?<=\p{L}{2})(?:es(?<=oes)|s)$/u, '');

// Merges new items into a list. Items already in the cart are left alone.
export function mergeItems(list, added) {
  let result = [...list];
  for (const item of added) {
    const key = productKey(item.name);
    const same = result.filter((i) => !i.checked && productKey(i.name) === key);
    if (!same.length) result.push(item);
    else {
      const merged = { ...same[0], qty: addQty(...same.map((i) => i.qty), item.qty) };
      result = result.flatMap((i) => (i === same[0] ? [merged] : same.includes(i) ? [] : [i]));
    }
  }
  return result;
}

// Weight of one US cup (240 ml). Liquids stay in ml. First match wins.
const CUPS = [
  ['coconut milk|lapte de cocos', 240, 'ml'],
  ['peanut butter|unt de arahide', 258, 'g'],
  ['cream cheese|cremă de brânză', 230, 'g'],
  ['brown sugar|zahăr brun', 220, 'g'],
  ['powdered sugar|icing sugar|zahăr pudră', 120, 'g'],
  ['almond flour|făină de migdale', 96, 'g'],
  ['corn ?starch|amidon', 128, 'g'],
  ['flour|făină', 120, 'g'],
  ['sugar|zahăr', 200, 'g'],
  ['butter|unt', 227, 'g'],
  ['oats|ovăz', 90, 'g'],
  ['rice|orez', 185, 'g'],
  ['cocoa|cacao', 85, 'g'],
  ['honey|miere', 340, 'g'],
  ['semolina|griș', 167, 'g'],
  ['bread ?crumbs|pesmet', 108, 'g'],
  ['chocolate chips|fulgi de ciocolată', 170, 'g'],
  ['grated cheese|cheese|brânză|cașcaval|parmesan', 113, 'g'],
  ['walnuts|nuts|almonds|nuci|migdale', 120, 'g'],
  ['yog(?:h)?urt|iaurt|sour cream|smântână', 245, 'g'],
  ['milk|lapte|water|apă|oil|ulei|juice|suc|stock|broth|cream|frișcă', 240, 'ml'],
].map(([words, amount, unit]) => [new RegExp(`(?<!\\p{L})(?:${words})(?!\\p{L})`, 'iu'), amount, unit]);

// "2 cups flour" -> "240 g flour". Unknown products are left as written.
export function convertCups(line) {
  const m = cleanLine(line).match(new RegExp(`^(${NUMBER}) cup (?:of |de )?(.+)$`, 'iu'));
  const found = m && CUPS.find(([re]) => re.test(m[2].replace(/\(.*?\)/g, '')));
  return found ? `${formatQty(toNumber(m[1]) * found[1], found[2])} ${m[2]}` : line;
}

export const numberSteps = (text) => tidySteps(text).split('\n').filter(Boolean).map((s, i) => `${i + 1}. ${s}`).join('\n');
