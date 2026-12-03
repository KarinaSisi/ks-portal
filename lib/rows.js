'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

// Turn '' into null so empty form fields save as "no value".
export const clean = (o) => {
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (['id', 'created_at'].includes(k) || (k === 'user_id' && !v)) continue;
    out[k] = v === '' ? null : v;
  }
  return out;
};

// Form-friendly copy of a row: null → ''.
export const toForm = (row, empty = {}) => ({ ...empty, ...Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v ?? ''])) });

const missingTable = (e) => e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|Could not find the table/i.test(e.message || ''));

// Load rows of one table and keep them in state, with add / patch / remove helpers.
// `query` gets the base select and can add filters and order.
export function useRows(table, query = (q) => q.order('created_at'), deps = []) {
  const [rows, setRows] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await query(supabase.from(table).select('*'));
    if (missingTable(error)) setNeedsSetup(true);
    setRows(data || []);
    setLoaded(true);
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);

  async function add(row) {
    const { data, error } = await supabase.from(table).insert(clean(row)).select().single();
    if (error) { alert('Не вдалося зберегти: ' + error.message); return null; }
    await load();
    return data;
  }

  async function patch(id, p) {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
    const { error } = await supabase.from(table).update(p).eq('id', id);
    if (error) { alert('Не вдалося зберегти: ' + error.message); load(); }
  }

  async function save(form) {
    if (form.id) {
      const { error } = await supabase.from(table).update(clean(form)).eq('id', form.id);
      if (error) { alert('Не вдалося зберегти: ' + error.message); return false; }
      await load();
      return true;
    }
    return !!(await add(form));
  }

  async function remove(id, ask = 'Видалити?') {
    if (ask && !confirm(ask)) return false;
    setRows((rs) => rs.filter((r) => r.id !== id));
    await supabase.from(table).delete().eq('id', id);
    return true;
  }

  return { rows, setRows, loaded, needsSetup, load, add, patch, save, remove };
}
