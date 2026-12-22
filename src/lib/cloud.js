import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from './config.js';
import { emptyRows } from './sync.js';

export const supabase = SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;

const run = async (query) => {
  const { data, error } = await query;
  if (error) throw error;
  return data;
};

const COLUMNS = { lists: 'id,name', items: 'id,list_id,name,qty,aisle,checked', recipes: 'id,data' };

export const api = {
  async pull() {
    const rows = emptyRows();
    await Promise.all(
      Object.entries(COLUMNS).map(async ([table, columns]) => {
        const found = await run(supabase.from(table).select(columns).order('created_at').order('id'));
        for (const row of found) rows[table][row.id] = row;
      })
    );
    return rows;
  },
  async push(changes) {
    for (const table of ['lists', 'items', 'recipes']) {
      const { added, changed } = changes[table];
      if (added.length) await run(supabase.from(table).upsert(added, { ignoreDuplicates: true }));
      for (const { id, ...values } of changed) await run(supabase.from(table).update(values).eq('id', id));
    }
    for (const table of ['items', 'recipes'])
      if (changes[table].removed.length) await run(supabase.from(table).delete().in('id', changes[table].removed));
    for (const id of changes.lists.removed) await run(supabase.rpc('remove_list', { target: id }));
  },
  join: (code) => run(supabase.rpc('join_list', { code })),
  inviteCode: async (id) => (await run(supabase.from('lists').select('invite_code').eq('id', id).single())).invite_code,
};
