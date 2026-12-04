'use client';

import { useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import { Icon } from '@/components/Icons';
import { SetupNotice, Pills } from '@/components/ui';
import { ThreadModal, RUBRICS, EMPTY, firstLine, threadRow } from '@/components/ThreadModal';
import { useRows, toForm } from '@/lib/rows';
import { dm } from '@/lib/dates';

// Ideas for Threads: a quick thought + the draft text; schedule one and it moves to «Пости».
export default function ThreadsIdeasPage() {
  const ideas = useRows('content_items', (q) => q.eq('platform', 'threads').eq('stage', 'idea').order('created_at', { ascending: false }));
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [rubric, setRubric] = useState('all');
  const [editing, setEditing] = useState(null);
  const [copied, setCopied] = useState(false);

  const shown = ideas.rows.filter((x) => rubric === 'all' || x.rubric === rubric);
  const used = [...new Set(ideas.rows.map((x) => x.rubric).filter(Boolean))];

  async function add(e) {
    e.preventDefault();
    const body = text.trim() || title.trim();
    if (!body) return;
    await ideas.add({ platform: 'threads', format: 'Пост', stage: 'idea', title: title.trim() || firstLine(body), script: text.trim(), rubric: 'Особистий' });
    setTitle(''); setText('');
  }

  async function save(f) {
    const ok = await ideas.save({ ...threadRow(f), title: f.title || firstLine(f.script), id: f.id });
    if (ok) setEditing(null);
  }

  return (
    <Shell>
      <Banner crumb="Особисте // Threads // Банк ідей" title="Банк" serif="ідей" />
      <SetupNotice show={ideas.needsSetup} />

      <form className="card" onSubmit={add} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span className="card-title" style={{ fontSize: 12 }}>Нова ідея</span>
        <div className="addbar">
          <input className="field" style={{ flex: 1 }} placeholder="+  Про що пост…" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Ідея" />
          <button className="btn"><Icon.plus /> Додати</button>
        </div>
        <div style={{ position: 'relative' }}>
          <textarea className="field" rows={5} maxLength={500} placeholder="Чернетка тексту, тези, що хочеш сказати — щоб не забути" value={text} onChange={(e) => setText(e.target.value)} aria-label="Чернетка тексту" style={{ width: '100%', paddingBottom: 34 }} />
          <span className="muted" style={{ position: 'absolute', left: 12, bottom: 10, fontSize: 10 }}>{text.length}/500</span>
          <button type="button" className="btn ghost" style={{ position: 'absolute', right: 8, bottom: 8 }}
            onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} }}>{copied ? 'Скопійовано' : 'Копіювати'}</button>
        </div>
      </form>

      {used.length > 1 ? <Pills label="Рубрика" value={rubric} onChange={setRubric} items={[['all', 'Усі ідеї'], ...used.map((r) => [r, r])]} /> : null}

      <section>
        {shown.map((x) => (
          <div key={x.id} className="list-row" style={{ gridTemplateColumns: 'minmax(0, 1fr) 150px auto 26px', minHeight: 60 }}>
            <button type="button" className="title-btn" onClick={() => setEditing(toForm(x, EMPTY))}>
              <span style={{ fontSize: 13 }}>{x.title}</span>
              <span className="muted" style={{ fontSize: 10.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 520 }}>{x.script && x.script !== x.title ? firstLine(x.script) : `додано ${dm(x.created_at.slice(0, 10))}`}</span>
            </button>
            <select className="status-select" style={{ textTransform: 'none' }} value={x.rubric || ''} onChange={(e) => ideas.patch(x.id, { rubric: e.target.value })} aria-label="Рубрика">
              {RUBRICS.map((r) => <option key={r}>{r}</option>)}
            </select>
            <label className="row mono-label" style={{ gap: 6 }}>В план
              <input type="date" className="date" style={{ width: 112 }} value="" aria-label={`Запланувати: ${x.title}`}
                onChange={async (e) => { if (!e.target.value) return; await ideas.patch(x.id, { publish_date: e.target.value, stage: 'planned' }); ideas.load(); }} />
            </label>
            <button type="button" className="icon-btn" aria-label={`Видалити: ${x.title}`} onClick={() => ideas.remove(x.id)}><Icon.close /></button>
          </div>
        ))}
        {ideas.loaded && !shown.length ? <div className="empty">Записуй сюди думки для постів — коли поставиш дату, ідея переїде в «Пости»</div> : null}
      </section>

      {editing ? <ThreadModal post={editing} onSave={save} onClose={() => setEditing(null)} onDelete={async () => { if (await ideas.remove(editing.id)) setEditing(null); }} /> : null}
    </Shell>
  );
}
