'use client';

import { useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import Modal from '@/components/Modal';
import { Icon } from '@/components/Icons';
import { SetupNotice, Stat, Pills, Check } from '@/components/ui';
import { MetricsFields, metricsRow } from '@/components/PostModal';
import { useRows, toForm } from '@/lib/rows';
import { today, startOfWeek, weekDays, addDays, WD, dm } from '@/lib/dates';

const STAGES = [['idea', 'Чернетка'], ['planned', 'Заплановано'], ['published', 'Опубліковано']];
const RUBRICS = ['Особистий', 'Експертність', 'Кейси', 'Нові клієнти', 'Карина-доєба', 'Лайфстайл', 'Питання до аудиторії'];
const T_METRICS = [['views', 'Перегляди'], ['likes', 'Лайки'], ['comments', 'Відповіді'], ['shares', 'Репости'], ['new_followers', 'Нові підписники']];
const EMPTY = { title: '', script: '', rubric: 'Особистий', stage: 'idea', publish_date: '', publish_time: '', views: '', likes: '', comments: '', shares: '', new_followers: '', hit: false };

const firstLine = (s) => (s || '').trim().split('\n')[0].slice(0, 90) || 'Без тексту';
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

  const top = [...published].sort((a, b) => (b.hit - a.hit) || n(b.views) - n(a.views)).filter((p) => p.hit || p.views).slice(0, 5);
  const rubricStats = useMemo(() => {
    const m = {};
    withViews.forEach((p) => { const r = p.rubric || 'Інше'; m[r] = m[r] || { sum: 0, c: 0 }; m[r].sum += n(p.views); m[r].c += 1; });
    const rows = Object.entries(m).map(([r, v]) => ({ r, avg: Math.round(v.sum / v.c), c: v.c }));
    const max = Math.max(1, ...rows.map((x) => x.avg));
    return rows.sort((a, b) => b.avg - a.avg).map((x) => ({ ...x, w: (x.avg / max) * 100 }));
  }, [withViews]);

  async function add(e) {
    e.preventDefault();
    if (!text.trim()) return;
    await posts.add({ platform: 'threads', title: firstLine(text), script: text.trim(), format: 'Пост', rubric: 'Особистий', stage: day ? 'planned' : 'idea', publish_date: day || null });
    setText('');
  }

  async function save(f) {
    const row = {
      platform: 'threads', format: 'Пост', title: firstLine(f.script) || f.title, script: f.script || '', rubric: f.rubric || null, stage: f.stage,
      publish_date: f.publish_date || null, publish_time: f.publish_time || null, done: f.stage === 'published',
      ...(f.stage === 'published' ? metricsRow(f) : {})
    };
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

      <div className="grid2">
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 className="card-title">Що заходить</h2>
          {top.map((p) => (
            <button key={p.id} type="button" className="between" style={{ background: 'none', border: 0, borderTop: '1px solid var(--line)', padding: '10px 0', color: 'var(--white)', textAlign: 'left' }} onClick={() => setEditing(toForm(p, EMPTY))}>
              <span style={{ fontSize: 12, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.hit ? '★ ' : ''}{firstLine(p.script || p.title)}</span>
              <span className="mono-label">{n(p.views).toLocaleString('uk-UA')} перегл.</span>
            </button>
          ))}
          {!top.length ? <div className="empty">Познач пости, які зайшли, або внеси перегляди</div> : null}
        </section>
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="card-title">Рубрики // сер. перегляди</h2>
          {rubricStats.map((r) => (
            <div key={r.r} style={{ display: 'grid', gridTemplateColumns: '130px 1fr 70px', gap: 12, alignItems: 'center', fontFamily: 'var(--sans)', fontSize: 12, letterSpacing: '-0.04em' }}>
              <span>{r.r}</span>
              <div className="bar" style={{ height: 10 }}><span style={{ width: `${r.w}%` }} /></div>
              <span style={{ textAlign: 'right' }}>{r.avg.toLocaleString('uk-UA')}</span>
            </div>
          ))}
          {!rubricStats.length ? <div className="empty">З’явиться, коли будуть пости з переглядами</div> : null}
        </section>
      </div>

      {editing ? <ThreadModal post={editing} onSave={save} onClose={() => setEditing(null)} onDelete={async () => { if (await posts.remove(editing.id, 'Видалити пост?')) setEditing(null); }} /> : null}
    </Shell>
  );
}

function ThreadModal({ post, onSave, onClose, onDelete }) {
  const [f, setF] = useState({ ...post, script: post.script || post.title });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const [copied, setCopied] = useState(false);
  return (
    <Modal title="Пост у Threads" onClose={onClose}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
        <label className="full">Текст<textarea className="field" rows={6} maxLength={500} required value={f.script} onChange={set('script')} /></label>
        <div className="full"><button type="button" className="btn ghost" onClick={async () => { try { await navigator.clipboard.writeText(f.script); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} }}>{copied ? 'Скопійовано' : 'Скопіювати текст'}</button></div>
        <label>Етап<select className="field" value={f.stage} onChange={set('stage')}>{STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Рубрика<select className="field" value={f.rubric || ''} onChange={set('rubric')}>{RUBRICS.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Дата<input className="field" type="date" value={f.publish_date} onChange={set('publish_date')} /></label>
        <label>Час<input className="field" type="time" value={f.publish_time} onChange={set('publish_time')} /></label>
        {f.stage === 'published' ? <MetricsFields f={f} setF={setF} keys={T_METRICS} /> : null}
        <div className="full between">
          {post.id ? <button type="button" className="btn link" onClick={onDelete}>Видалити</button> : <span />}
          <button className="btn" style={{ height: 32 }}>Зберегти</button>
        </div>
      </form>
    </Modal>
  );
}
