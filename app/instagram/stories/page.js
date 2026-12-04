'use client';

import { useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import { Icon } from '@/components/Icons';
import { SetupNotice, Stat, Check } from '@/components/ui';
import { useRows } from '@/lib/rows';
import { today, startOfWeek, weekDays, addDays, WD, dm } from '@/lib/dates';

// Story types — the mix that keeps a storytelling week balanced.
const TYPES = ['Ранок / день', 'Процес роботи', 'Експертність', 'Особисте', 'Інтерактив', 'Продаж', 'Відгук / кейс'];

export default function StoriesPage() {
  const t0 = today();
  const items = useRows('content_items', (q) => q.eq('platform', 'stories').order('created_at'));
  const [weekStart, setWeekStart] = useState(startOfWeek());
  const [idea, setIdea] = useState('');
  const [ideaType, setIdeaType] = useState(TYPES[0]);
  const days = weekDays(weekStart);

  const inWeek = items.rows.filter((x) => x.publish_date >= days[0] && x.publish_date <= days[6]);
  const bank = items.rows.filter((x) => !x.publish_date);
  const doneWeek = inWeek.filter((x) => x.done).length;
  const daysWith = new Set(inWeek.filter((x) => x.done).map((x) => x.publish_date)).size;
  const sales = inWeek.filter((x) => x.rubric === 'Продаж').length;

  const doneDays = new Set(items.rows.filter((x) => x.done && x.publish_date).map((x) => x.publish_date));
  let streak = 0;
  for (let d = doneDays.has(t0) ? t0 : addDays(t0, -1); doneDays.has(d); d = addDays(d, -1)) streak += 1;

  const add = (row) => items.add({ platform: 'stories', format: 'Сторіс', stage: 'idea', ...row });

  return (
    <Shell>
      <Banner crumb="Особисте // Інстаграм // Сторітеллінг" title="Сторітеллінг" serif="stories" />
      <SetupNotice show={items.needsSetup} />

      <div className="grid4">
        <Stat label="Серія" value={streak} unit="днів поспіль" sub={streak ? 'не зупиняйся' : 'Почни сьогодні'} />
        <Stat label="Тиждень" value={`${daysWith}/7`} unit="днів зі сторіс" />
        <Stat label="Сюжети" value={`${doneWeek}/${inWeek.length}`} unit="виконано" sub="за тиждень" />
        <Stat label="Продажні" value={sales} unit="за тиждень" sub={sales ? 'є прогрів до продажу' : 'Додай хоча б 1–2 продажні'} tone={sales ? '' : 'red'} />
      </div>

      <section className="card">
        <div className="between" style={{ marginBottom: 14 }}>
          <h2 className="card-title">План сторіс</h2>
          <div className="row">
            <button type="button" className="icon-btn" aria-label="Попередній тиждень" onClick={() => setWeekStart(addDays(weekStart, -7))}><Icon.chevronL /></button>
            <span className="mono-label">{dm(days[0])} – {dm(days[6])}</span>
            <button type="button" className="icon-btn" aria-label="Наступний тиждень" onClick={() => setWeekStart(addDays(weekStart, 7))}><Icon.chevronR /></button>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
          {days.map((d, i) => (
            <DayColumn key={d} label={`${WD[i]} ${d.slice(8, 10)}`} now={d === t0} items={items.rows.filter((x) => x.publish_date === d)} rows={items} onAdd={(title, rubric) => add({ title, rubric, publish_date: d })} />
          ))}
        </div>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="card-title">Банк сюжетів</h2>
        <form className="addbar" onSubmit={async (e) => { e.preventDefault(); if (!idea.trim()) return; await add({ title: idea.trim(), rubric: ideaType }); setIdea(''); }}>
          <input className="field" style={{ flex: '1 1 260px' }} placeholder="+  Історія, яку хочеш розповісти…" value={idea} onChange={(e) => setIdea(e.target.value)} aria-label="Новий сюжет" />
          <select className="field" style={{ width: 160 }} value={ideaType} onChange={(e) => setIdeaType(e.target.value)} aria-label="Тип">{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          <button className="btn"><Icon.plus /> Додати</button>
        </form>
        <div>
          {bank.map((x) => (
            <div key={x.id} className="list-row" style={{ gridTemplateColumns: 'minmax(0, 1fr) auto 150px 26px' }}>
              <input className="inline-input" style={{ fontSize: 13 }} defaultValue={x.title} aria-label="Сюжет" onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== x.title) items.patch(x.id, { title: v }); }} />
              <span className="tag">{x.rubric}</span>
              <label className="row mono-label" style={{ gap: 6 }}>На день
                <input type="date" className="date" style={{ width: 112 }} value="" onChange={(e) => e.target.value && items.patch(x.id, { publish_date: e.target.value, stage: 'planned' })} aria-label={`Запланувати: ${x.title}`} />
              </label>
              <button type="button" className="icon-btn" aria-label={`Видалити: ${x.title}`} onClick={() => items.remove(x.id, null)}><Icon.close /></button>
            </div>
          ))}
          {items.loaded && !bank.length ? <div className="empty">Записуй сюди історії, поки свіжі — потім розкладеш по днях</div> : null}
        </div>
      </section>
    </Shell>
  );
}

function DayColumn({ label, now, items, rows, onAdd }) {
  const [v, setV] = useState('');
  const [type, setType] = useState(TYPES[0]);
  return (
    <div className={now ? 'handles' : undefined} style={{ border: '1px solid var(--line)', borderRadius: 2, padding: 8, background: now ? 'rgba(255,255,255,0.04)' : 'none', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, minHeight: 160 }}>
      <span className="mono-label" style={{ color: now ? 'var(--white)' : undefined }}>{label}</span>
      {items.map((x) => (
        <div key={x.id} style={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
          <Check on={x.done} onClick={() => rows.patch(x.id, { done: !x.done, stage: x.done ? 'planned' : 'published' })} label={x.title} />
          <div style={{ flex: 1, minWidth: 0, paddingTop: 6 }}>
            <div style={{ fontSize: 11, lineHeight: 1.35, overflowWrap: 'anywhere', textDecoration: x.done ? 'line-through' : 'none', color: x.done ? 'var(--gray)' : 'var(--white)' }}>{x.title}</div>
            <div className="muted" style={{ fontSize: 9 }}>{x.rubric}</div>
          </div>
          <button type="button" className="btn link" style={{ fontSize: 10, paddingTop: 6 }} aria-label={`Прибрати з дня: ${x.title}`} title="Повернути в банк" onClick={() => rows.patch(x.id, { publish_date: null, done: false, stage: 'idea' })}>↩</button>
        </div>
      ))}
      <form style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }} onSubmit={(e) => { e.preventDefault(); if (!v.trim()) return; onAdd(v.trim(), type); setV(''); }}>
        <input className="inline-input" style={{ fontSize: 11, color: 'var(--text-2)' }} placeholder="+ сюжет" value={v} onChange={(e) => setV(e.target.value)} aria-label={`Новий сюжет на ${label}`} />
        {v ? <select className="status-select" style={{ textTransform: 'none', fontSize: 9, width: '100%' }} value={type} onChange={(e) => setType(e.target.value)} aria-label="Тип">{TYPES.map((t) => <option key={t}>{t}</option>)}</select> : null}
      </form>
    </div>
  );
}
