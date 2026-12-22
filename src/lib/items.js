import { cleanLine } from './units.js';

// Turns "2 l milk" into { qty, name, aisle }. English and Romanian keywords.
export const AISLES = ['Produce', 'Dairy & Eggs', 'Meat & Seafood', 'Bakery', 'Pantry', 'Frozen', 'Drinks', 'Household', 'Other'];

// Checked in this order, so "ice cream" is Frozen and "coconut milk" is Pantry.
const KEYWORDS = [
  ['Frozen', 'frozen|ice cream|congelat[ăe]?|înghețată'],
  ['Pantry', 'coconut milk|peanut butter|stock|broth|flour|sugar|salt|oil|vinegar|pasta|spaghetti|rice|beans|lentils|chickpeas|sauce|paste|honey|oats|cereal|chocolate|cocoa|baking|yeast|spice|cumin|paprika|cinnamon|oregano|black pepper|nuts|almonds|făină|zahăr|sare|ulei|oțet|paste|orez|fasole|linte|miere|ciocolată|drojdie|piper|sos'],
  ['Household', 'toilet paper|paper towels?|detergent|soap|shampoo|toothpaste|sponges?|bin bags|foil|hârtie igienică|săpun|șampon|pastă de dinți'],
  ['Drinks', 'water|juice|beer|wine|coffee|tea|soda|cola|apă|suc|bere|vin|cafea|ceai'],
  ['Dairy & Eggs', 'milk|eggs?|butter|cheese|yog(?:h)?urt|cream|mozzarella|parmesan|feta|lapte|ou[ăa]?|unt|brânză|iaurt|smântână|cașcaval|telemea'],
  ['Meat & Seafood', 'chicken|beef|pork|turkey|bacon|ham|sausages?|mince|salmon|tuna|fish|shrimp|prawns|pui|vită|porc|curcan|șuncă|cârnați|pește|somon|ton'],
  ['Bakery', 'bread|rolls?|bagels?|croissants?|baguette|tortillas?|buns?|pâine|chifle|lipie|cornuri'],
  ['Produce', 'apples?|bananas?|lemons?|limes?|oranges?|berries|strawberries|grapes|avocados?|tomato(?:es)?|potato(?:es)?|onions?|garlic|carrots?|peppers?|cucumbers?|lettuce|spinach|broccoli|zucchini|mushrooms?|ginger|parsley|basil|dill|coriander|mere|banane|lămâie|lămâi|portocale|roșii|cartofi|ceapă|usturoi|morcovi?|ardei|castraveți|salată|spanac|ciuperci|dovlecel|pătrunjel|mărar'],
].map(([aisle, words]) => [aisle, new RegExp(`(?<!\\p{L})(?:${words})(?!\\p{L})`, 'iu')]);

export const guessAisle = (name) => KEYWORDS.find(([, re]) => re.test(name))?.[0] ?? 'Other';

const UNIT = '(?:kg|g|mg|l|ml|cl|dl|tbsp|tsp|cups?|oz|lbs?|pcs?|x|cans?|packs?|bottles?|cloves?|pinch|linguri[țt]e?|linguri|lingur[ăa]|c[ăa]ni|can[ăa]|buc(?:[ăa][țt]i)?|leg[ăa]tur[ăa]|plic(?:uri)?)';
const NUMBER = '(?:\\d+(?:[.,/]\\d+)?(?:\\s*-\\s*\\d+)?(?:\\s*[½¼¾⅓⅔])?|[½¼¾⅓⅔⅛])';
const LEADING = new RegExp(`^(${NUMBER}(?:\\s*${UNIT}(?!\\p{L}))?)\\.?\\s+(?:of\\s+|de\\s+)?(.+)$`, 'iu');
const TRAILING = new RegExp(`^(.+?)\\s+(x\\s*\\d+|${NUMBER}\\s*${UNIT})$`, 'iu');

export function parseItem(text) {
  const raw = cleanLine(text.replace(/\([^)]*\)/g, ' ')); // drop "(or ...)" notes
  const lead = raw.match(LEADING);
  const trail = !lead && raw.match(TRAILING);
  const qty = lead ? lead[1] : trail ? trail[2] : '';
  const name = lead ? lead[2] : trail ? trail[1] : raw;
  return { name, qty, aisle: guessAisle(name) };
}
