import test from 'node:test';
import assert from 'node:assert/strict';
import { parseItem } from '../src/lib/items.js';

test('splits quantity, name and aisle', () => {
  const cases = {
    '2 l milk': ['2 l', 'milk', 'Dairy & Eggs'],
    '500g flour': ['500 g', 'flour', 'Pantry'],
    '2 eggs': ['2', 'eggs', 'Dairy & Eggs'],
    'bananas x6': ['x6', 'bananas', 'Produce'],
    '2 ouă': ['2', 'ouă', 'Dairy & Eggs'],
    '250 ml de lapte': ['250 ml', 'lapte', 'Dairy & Eggs'],
    'coconut milk': ['', 'coconut milk', 'Pantry'],
    'ice cream': ['', 'ice cream', 'Frozen'],
    'lightbulb': ['', 'lightbulb', 'Other'],
  };
  for (const [input, [qty, name, aisle]] of Object.entries(cases)) assert.deepEqual(parseItem(input), { qty, name, aisle }, input);
});
