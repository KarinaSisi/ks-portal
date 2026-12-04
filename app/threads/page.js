'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import Modal from '@/components/Modal';
import { Icon } from '@/components/Icons';
import { SetupNotice, Stat, Pills, Check } from '@/components/ui';
import { ThreadModal, STAGES, EMPTY, firstLine, threadRow } from '@/components/ThreadModal';
import { useRows, toForm } from '@/lib/rows';
import { today, startOfWeek, weekDays, addDays, WD, dm } from '@/lib/dates';

const n = (v) => Number(v || 0);

export default function ThreadsPage() {
  const t0 = today();
  const posts = useRows('content_items', (q) => q.eq('platform', 'threads').order('publish_date', { ascending: false, nullsFirst: true }).order('created_at', { ascending: false }));
  const [text, setText] = useState('');
  const [filter, setFilter] = useState('all');
  const [weekStart, setWeekStart] = useState(startOfWeek());
  const [day, setDay] = useState('');
  const [editing, setEditing] = useState(null);

  const days = weekDays(weekStart);
  const month = t0.slice(0, 7);
  const published = posts.rows.filter((p) => p.stage === 'published');
  const monthPub = published.filter((p) => (p.publish_date || '').slice(0, 7) === month);
  const withViews = published.filter((p) => p.views != null);
  const avgViews = withViews.length ? Math.round(withViews.reduce((s, p) => s + n(p.views), 0) / withViews.length) : 0;
  const best = [...withViews].sort((a, b) => n(b.views) - n(a.views))[0];
  const weekPlanned = posts.rows.filter((p) => p.publish_date >= days[0] && p.publish_date <= days[6]).length;

  const shown = useMemo(() => posts.rows.filter((p) =>
    (filter === 'all' || (filter === 'hit' ? p.hit : p.stage === filter)) && (!day || p.publish_date === day)), [posts.rows, filter, day]);

  async function add(e) {
    e.preventDefault();
    if (!text.trim()) return;
    await posts.add({ platform: 'threads', title: firstLine(text), script: text.trim(), format: 'Пост', rubric: 'Особистий', stage: day ? 'planned' : 'idea', publish_date: day || null });
    setText('');
  }

  async function save(f) {
    const row = threadRow(f);
    const ok = await posts.save(f.id ? { ...row, id: f.id } : row);
    if (ok) setEditing(null);
  }

  return (
    <Shell>
      <Banner crumb="Особисте // Threads" title="Threads" serif="пости" />
      <SetupNotice show={posts.needsSetup} />

      <div className="grid4">
        <Stat label="Опубліковано" value={monthPub.length} unit="за місяць" sub={`усього ${published.length}`} />
        <Stat label="Цей тиждень" value={weekPlanned} unit="постів" sub="в плані на тиждень" />
        <Stat label="Сер. перегляди" value={avgViews.toLocaleString('uk-UA')} sub={withViews.length ? `по ${withViews.length} постах з цифрами` : 'Внеси перегляди у пости'} />
        <Stat label="Найкращий" value={best ? n(best.views).toLocaleString('uk-UA') : '—'} unit={best ? 'переглядів' : ''} sub={best ? firstLine(best.script).slice(0, 40) : ''} />
      </div>

      <form className="card" onSubmit={add} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="between">
          <span className="card-title" style={{ fontSize: 12 }}>Новий пост{day ? ` на ${dm(day)}` : ''}</span>
          <span className="muted" style={{ fontSize: 10 }}>{text.length}/500</span>
        </div>
        <textarea className="field" rows={4} maxLength={500} placeholder="Пиши як є — потім доредагуєш" value={text} onChange={(e) => setText(e.target.value)} aria-label="Текст поста" />
        <button className="btn" style={{ alignSelf: 'flex-start' }}><Icon.plus /> {day ? 'Запланувати' : 'В чернетки'}</button>
      </form>

      <section className="card">
        <div className="between" style={{ marginBottom: 14 }}>
          <h2 className="card-title">Календар</h2>
          <div className="row">
            <button type="button" className="icon-btn" aria-label="Попередній тиждень" onClick={() => { setWeekStart(addDays(weekStart, -7)); setDay(''); }}><Icon.chevronL /></button>
            <span className="mono-label">{dm(days[0])} – {dm(days[6])}</span>
            <button type="button" className="icon-btn" aria-label="Наступний тиждень" onClick={() => { setWeekStart(addDays(weekStart, 7)); setDay(''); }}><Icon.chevronR /></button>
          </div>
        </div>
        <div className="week">
          {days.map((d, i) => {
            const c = posts.rows.filter((p) => p.publish_date === d);
            return (
              <button key={d} type="button" className={`day${d === t0 ? ' today' : ''}${day === d ? ' sel' : ''}`} onClick={() => setDay(day === d ? '' : d)} aria-pressed={day === d}>
                <span className="wd">{WD[i]}</span>
                <span className="num">{d.slice(8, 10)}</span>
                <span className="mono-label" style={{ fontSize: 8 }}>{c.length ? `${c.length} пост.` : ''}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="between" style={{ flexWrap: 'wrap' }}>
        <Pills label="Фільтр" value={filter} onChange={setFilter} items={[['all', 'Усі'], ...STAGES, ['hit', 'Зайшли']]} />
        {day ? <button type="button" className="btn link" onClick={() => setDay('')}>Показати всі дні</button> : null}
      </div>

      <section>
        {shown.map((p) => (
          <div key={p.id} className="list-row" style={{ gridTemplateColumns: '30px minmax(0, 1fr) auto auto 112px 26px', minHeight: 60 }}>
            <Check on={p.stage === 'published'} onClick={() => posts.patch(p.id, { stage: p.stage === 'published' ? 'planned' : 'published', done: p.stage !== 'published' })} label={p.stage === 'published' ? 'Повернути в план' : 'Опубліковано'} />
            <button type="button" className="title-btn" onClick={() => setEditing(toForm(p, EMPTY))}>
              <span style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{p.hit ? '★ ' : ''}{firstLine(p.script || p.title)}</span>
              <span className="muted" style={{ fontSize: 10.5 }}>
                {p.stage === 'published' && (p.views != null || p.likes != null) ? `${n(p.views).toLocaleString('uk-UA')} перегл. // ${n(p.likes)} лайк. // ${n(p.comments)} відп.` : (p.rubric || '').toLowerCase()}
              </span>
            </button>
            <select className="status-select" style={{ textTransform: 'none' }} value={p.stage} onChange={(e) => posts.patch(p.id, { stage: e.target.value, done: e.target.value === 'published' })} aria-label="Етап">
              {STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <button type="button" className={p.hit ? 'btn' : 'btn ghost'} onClick={() => posts.patch(p.id, { hit: !p.hit })} aria-pressed={!!p.hit}>{p.hit ? 'Зайшло' : 'Зайшло?'}</button>
            <input type="date" className="date" value={p.publish_date || ''} onChange={(e) => posts.patch(p.id, { publish_date: e.target.value || null })} aria-label="Дата публікації" />
            <button type="button" className="icon-btn" aria-label="Видалити пост" onClick={() => posts.remove(p.id, 'Видалити пост?')}><Icon.close /></button>
          </div>
        ))}
        {posts.loaded && !shown.length ? <div className="empty">Тут поки порожньо</div> : null}
      </section>

      <div className="between">
        <Link href="/threads/ideas" className="btn link">Банк ідей →</Link>
        <Link href="/threads/stats" className="btn link">Що заходить і статистика →</Link>
      </div>

      {editing ? <ThreadModal post={editing} onSave={save} onClose={() => setEditing(null)} onDelete={async () => { if (await posts.remove(editing.id, 'Видалити пост?')) setEditing(null); }} /> : null}
    </Shell>
  );
}

