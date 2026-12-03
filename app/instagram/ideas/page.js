'use client';

import { useCallback, useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import PostModal, { STAGES, cleanPost, EMPTY_POST } from '@/components/PostModal';
import { Icon } from '@/components/Icons';
import { supabase } from '@/lib/supabase';
import { deadline } from '@/lib/dates';

const FILTERS = [['all', 'Усі ідеї'], ...STAGES.filter(([v]) => v !== 'published')];

export default function IdeasPage() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [title, setTitle] = useState('');
  const [script, setScript] = useState('');
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.from('content_items').select('*').eq('platform', 'instagram').neq('stage', 'published').order('created_at', { ascending: false });
    setItems(data || []);
    setLoaded(true);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function add(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const { error } = await supabase.from('content_items').insert({ title: title.trim(), script, stage: 'idea', rubric: 'Особистий' });
    if (error) return alert(error.message);
    setTitle('');
    setScript('');
    load();
  }

  async function patch(id, p) {
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
    await supabase.from('content_items').update(p).eq('id', id);
  }

  async function remove(id) {
    if (!confirm('Видалити ідею?')) return;
    setItems((xs) => xs.filter((x) => x.id !== id));
    await supabase.from('content_items').delete().eq('id', id);
    setEditing(null);
  }

  async function save(f) {
    const { error } = await supabase.from('content_items').update(cleanPost(f)).eq('id', f.id);
    if (error) return alert(error.message);
    setEditing(null);
    load();
  }

  async function copyScript() {
    try { await navigator.clipboard.writeText(script); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {}
  }

  const shown = items.filter((x) => filter === 'all' || x.stage === filter);

  return (
    <Shell>
      <Banner crumb="Особисте // Інстаграм // Банк-ідей" title="Банк" serif="ідей" />

      <form className="card" onSubmit={add} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span className="card-title" style={{ fontSize: 12 }}>Нові ідеї</span>
        <div className="row" style={{ background: 'var(--field)', padding: 4, borderRadius: 2 }}>
          <input className="field" style={{ flex: 1, background: 'none' }} placeholder="+  Назва ідеї…" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Назва ідеї" />
          <button className="btn"><Icon.plus /> Додати</button>
        </div>
        <span className="card-title" style={{ fontSize: 12, marginTop: 6 }}>Сценарій</span>
        <div style={{ position: 'relative' }}>
          <textarea className="field" rows={6} maxLength={5000} style={{ width: '100%', paddingBottom: 36 }} placeholder="Сценарій по кадрах, тези, референси, усе, що потрібно, щоб не забути" value={script} onChange={(e) => setScript(e.target.value)} aria-label="Сценарій ідеї" />
          <span className="muted" style={{ position: 'absolute', left: 10, bottom: 12, fontSize: 10 }}>{script.length}/5000</span>
          <button type="button" className="btn ghost" style={{ position: 'absolute', right: 10, bottom: 10 }} onClick={copyScript}>{copied ? 'Скопійовано' : 'Копіювати'}</button>
        </div>
      </form>

      <div className="row" style={{ background: 'var(--card)', borderRadius: 20, padding: 4, alignSelf: 'flex-start', marginTop: 8 }} role="tablist" aria-label="Етап">
        {FILTERS.map(([v, l]) => (
          <button key={v} type="button" role="tab" aria-selected={filter === v} onClick={() => setFilter(v)}
            style={{ height: 30, padding: '0 16px', borderRadius: 16, border: 0, background: filter === v ? 'var(--white)' : 'none', color: filter === v ? 'var(--bg)' : 'var(--white)', fontFamily: 'var(--sans)', fontSize: 11 }}>
            {l}
          </button>
        ))}
      </div>

      <section>
        {shown.map((x) => {
          const d = deadline(x.publish_date);
          return (
            <div key={x.id} className="list-row" style={{ gridTemplateColumns: '30px minmax(0, 1fr) auto auto 112px 26px', minHeight: 56 }}>
              <button type="button" className="check-hit" onClick={() => patch(x.id, { done: !x.done })} aria-label={x.done ? `Повернути: ${x.title}` : `Готово: ${x.title}`}>
                <span className={`check${x.done ? ' on' : ''}`}>{x.done ? '✓' : ''}</span>
              </button>
              <button type="button" onClick={() => setEditing(x)} style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 3 }}>
                <span style={{ fontSize: 13, textDecoration: x.done ? 'line-through' : 'none', color: x.done ? 'var(--gray)' : 'var(--white)' }}>{x.title}</span>
                {x.publish_date ? <span style={{ fontSize: 10.5 }} className={d.tone === 'late' ? 'red' : d.tone === 'today' ? 'green' : 'muted'}>{d.label}</span> : null}
              </button>
              <select className="status-select" style={{ textTransform: 'none' }} value={x.stage} onChange={(e) => patch(x.id, { stage: e.target.value })} aria-label={`Етап: ${x.title}`}>
                {STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <span className="muted" style={{ fontSize: 11 }}>in / {(x.rubric || 'особистий').toLowerCase()}</span>
              <input type="date" className={`date ${!x.done && d.tone === 'late' ? 'late' : ''}`} value={x.publish_date || ''} onChange={(e) => patch(x.id, { publish_date: e.target.value || null })} aria-label={`Дата: ${x.title}`} />
              <button type="button" className="icon-btn" aria-label={`Видалити: ${x.title}`} onClick={() => remove(x.id)}><Icon.close /></button>
            </div>
          );
        })}
        {loaded && !shown.length ? <div className="empty">Тут поки порожньо — запиши першу ідею вище</div> : null}
      </section>

      {editing ? <PostModal post={editing} onSave={save} onDelete={remove} onClose={() => setEditing(null)} /> : null}
    </Shell>
  );
}
