import test from 'node:test';
import assert from 'node:assert/strict';
import { parseItem } from '../src/lib/items.js';
import { addQty, cleanLine, convertCups, mergeItems } from '../src/lib/units.js';

test('punctuation and unit words are made uniform', () => {
  for (const line of ['unt', '-unt', '- unt,', '!unt', '1.unt', '• Unt.']) assert.equal(cleanLine(line).toLowerCase(), 'unt', line);
  assert.equal(cleanLine('80 de grame zahăr'), '80 g zahăr');
  assert.equal(cleanLine('500 ml. lapte'), '500 ml lapte');
  assert.equal(cleanLine('1.5 litri apă'), '1.5 l apă');
});

test('quantities add up', () => {
  assert.equal(addQty('200 g', '1 kg'), '1.2 kg');
  assert.equal(addQty('500 ml', '1/2 l'), '1 l');
  assert.equal(addQty('2', 'x3'), '5');
  assert.equal(addQty('200 g', '2'), '200 g + 2');
  assert.equal(addQty('200 g + 2', '50 g'), '250 g + 2');
  assert.equal(addQty('', '2-3', ''), '2-3');
});

test('the same product is one line', () => {
  const lines = ['unt', '-unt', '!unt', '1.unt', '100 g unt', '150 grame de unt', '2 eggs', '1 egg'];
  const items = mergeItems([], lines.map((l, i) => ({ id: String(i), checked: false, ...parseItem(l) })));
  assert.deepEqual(items.map((i) => [i.name, i.qty]), [['unt', '250 g'], ['eggs', '3']]);
});

test('cups depend on the product', () => {
  assert.equal(convertCups('2 cups flour'), '240 g flour');
  assert.equal(convertCups('1 1/2 cups sugar'), '300 g sugar');
  assert.equal(convertCups('½ cană de zahăr pudră'), '60 g zahăr pudră');
  assert.equal(convertCups('2 căni lapte'), '480 ml lapte');
  assert.equal(convertCups('5 cups flour'), '600 g flour');
  assert.equal(convertCups('10 cups sugar'), '2 kg sugar');
  assert.equal(convertCups('1 cup mystery powder'), '1 cup mystery powder');
});
