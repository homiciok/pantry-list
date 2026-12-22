import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDiff, emptyRows, fromRows, startSync, syncOnce } from '../src/lib/sync.js';

function server() {
  let rows = emptyRows();
  return { pull: async () => structuredClone(rows), push: async (c) => { rows = applyDiff(rows, c); } };
}
function device(api) {
  const d = { base: emptyRows(), data: { lists: [], recipes: [], history: {} } };
  d.sync = async () => {
    const { next } = await syncOnce(api, d.base, d.data);
    d.base = next;
    d.data = fromRows(next, {});
  };
  return d;
}
const item = (id, name) => ({ id, name, qty: '', aisle: 'Other', checked: false });

test('two devices keep each other\'s changes, and deletes stick', async () => {
  const api = server();
  const a = device(api);
  const b = device(api);
  a.data.lists = [{ id: 'l', name: 'Groceries', items: [item('1', 'milk')] }];
  b.data.lists = [{ id: 'empty', name: 'Groceries', items: [] }];
  await a.sync();
  await b.sync();
  assert.deepEqual(b.data.lists.map((l) => l.id), ['l']);

  a.data.lists[0].items.push(item('2', 'eggs'));
  b.data.lists[0].items[0].checked = true;
  await a.sync();
  await b.sync();
  await a.sync();
  assert.deepEqual(a.data.lists[0].items.map((i) => [i.name, i.checked]), [['milk', true], ['eggs', false]]);

  a.data.lists[0].items.shift();
  b.data.lists[0].items[0].qty = '2 l';
  await a.sync();
  await b.sync();
  assert.deepEqual(b.data.lists[0].items.map((i) => i.name), ['eggs']);
});

test('a stale tab does not delete recipes saved elsewhere', async () => {
  const api = server();
  const run = async (data) => (await startSync(api, 'me', data))(data);
  const start = await run({ lists: [], recipes: [], history: {} });
  const tabA = await run({ ...start, recipes: [{ id: 'r1', name: 'Cremă', ingredients: [] }] });
  const tabB = await run(start); // still has the old copy
  assert.equal(tabB.recipes.length, 1);
  assert.equal((await run(tabA)).recipes.length, 1);
});

test('a result is dropped if the data was replaced while syncing', async () => {
  const data = { lists: [], recipes: [], history: {} };
  const apply = await startSync(server(), 'me', data);
  const replaced = { ...data, sync: { user: 'me', base: emptyRows() } };
  assert.equal(apply(replaced), replaced);
});
