'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import PostModal, { EMPTY_POST, cleanPost } from '@/components/PostModal';
import { Icon } from '@/components/Icons';
import { supabase } from '@/lib/supabase';
import { today, startOfWeek, weekDays, addDays, WD, weekTitle, monthName, parse, toISO } from '@/lib/dates';

const hm = (min) => `${Math.floor(min / 60)} год ${String(min % 60).padStart(2, '0')} хв`;

export default function ContentPlanPage() {
  const [items, setItems] = useState([]);
  const [weekStart, setWeekStart] = useState(startOfWeek());
  const [month, setMonth] = useState(today().slice(0, 7));
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('content_items').select('*').eq('platform', 'instagram').order('publish_time', { ascending: true, nullsFirst: false });
    setItems(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const days = weekDays(weekStart);
  const t0 = today();
  const isReady = (x) => x.stage === 'published' || x.done;

  const stats = useMemo(() => {
    const curWeek = weekDays(startOfWeek());
    const monthMin = items.filter((x) => x.publish_date && x.publish_date.slice(0, 7) === month).reduce((s, x) => s + (x.minutes || 0), 0);
    const weekItems = items.filter((x) => x.publish_date && x.publish_date >= curWeek[0] && x.publish_date <= curWeek[6]);
    const weekMin = weekItems.reduce((s, x) => s + (x.minutes || 0), 0);
    const workedDays = new Set(weekItems.filter((x) => x.minutes > 0).map((x) => x.publish_date));
    const ready = weekItems.filter(isReady).length;
    const doneDays = new Set(items.filter(isReady).map((x) => x.publish_date).filter(Boolean));
    let streak = 0;
    let d = doneDays.has(t0) ? t0 : addDays(t0, -1);
    while (doneDays.has(d)) { streak += 1; d = addDays(d, -1); }
    return { monthHours: Math.round(monthMin / 6) / 10, weekMin, curWeek, workedDays, ready, weekTotal: weekItems.length, streak };
  }, [items, month, t0]);

  function shiftMonth(n) {
    const d = parse(`${month}-01`);
    d.setMonth(d.getMonth() + n);
    setMonth(toISO(d).slice(0, 7));
  }

  async function save(f) {
    const row = cleanPost(f);
    const res = f.id ? await supabase.from('content_items').update(row).eq('id', f.id) : await supabase.from('content_items').insert(row);
    if (res.error) return alert(res.error.message);
    setEditing(null);
    load();
  }

  async function remove(id) {
    if (!confirm('Видалити пост?')) return;
    await supabase.from('content_items').delete().eq('id', id);
    setEditing(null);
    load();
  }

  return (
    <Shell>
      <Banner crumb="Особисте // Інстаграм // Контент-план" title="Контент" serif="inst" />

      <div className="grid4">
        <div className="stat">
          <div className="between">
            <span className="mono-label">[ Всього годин ]</span>
            <span className="row muted" style={{ gap: 4, fontSize: 10 }}>
              <button type="button" className="btn link" style={{ height: 'auto' }} aria-label="Попередній місяць" onClick={() => shiftMonth(-1)}><Icon.chevronL /></button>
              {monthName(`${month}-01`)}
              <button type="button" className="btn link" style={{ height: 'auto' }} aria-label="Наступний місяць" onClick={() => shiftMonth(1)}><Icon.chevronR /></button>
            </span>
          </div>
          <span className="big">{stats.monthHours}<small>год</small></span>
          <span className="sub">За {monthName(`${month}-01`).toLowerCase()}</span>
        </div>
        <div className="stat">
          <span className="mono-label">[ Цей тиждень ]</span>
          <span className="big">{hm(stats.weekMin)}</span>
          <span className="row sub" style={{ gap: 0, justifyContent: 'space-between' }}>
            {stats.curWeek.map((d, i) => <span key={d} style={{ color: stats.workedDays.has(d) ? 'var(--white)' : undefined }}>{WD[i][0] + WD[i][1].toLowerCase()}</span>)}
          </span>
        </div>
        <div className="stat">
          <span className="mono-label">[ Пости цього тижня ]</span>
          <span className="big">{stats.ready}<small>/ {stats.weekTotal} готово</small></span>
          <div className="bar" style={{ height: 3, background: 'var(--line)' }}><span style={{ width: `${stats.weekTotal ? (stats.ready / stats.weekTotal) * 100 : 0}%` }} /></div>
        </div>
        <div className="stat">
          <span className="mono-label">[ Серія ]</span>
          <span className="big">{stats.streak} днів</span>
          <span className="sub">Поспіль працюєш з контентом</span>
        </div>
      </div>

      <section className="card" style={{ padding: 0, marginTop: 6 }}>
        <div className="between" style={{ padding: '18px 20px 12px' }}>
          <div className="row">
            <button type="button" className="icon-btn" aria-label="Попередній тиждень" onClick={() => setWeekStart(addDays(weekStart, -7))}><Icon.chevronL /></button>
            <h2 className="card-title" style={{ fontSize: 12 }}>{weekTitle(weekStart)}</h2>
            <button type="button" className="icon-btn" aria-label="Наступний тиждень" onClick={() => setWeekStart(addDays(weekStart, 7))}><Icon.chevronR /></button>
          </div>
          <button type="button" className="btn" onClick={() => setEditing({ ...EMPTY_POST, stage: 'planned', publish_date: t0 >= weekStart && t0 <= days[6] ? t0 : weekStart })}><Icon.plus /> Новий пост</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', borderTop: '1px solid var(--line)', minHeight: 480 }}>
          {days.map((d, i) => {
            const list = items.filter((x) => x.publish_date === d);
            const late = list.some((x) => !isReady(x)) && d < t0;
            return (
              <div key={d} style={{ borderRight: i < 6 ? '1px solid var(--line)' : 0, padding: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <button type="button" className={`day${d === t0 ? ' today' : ''}`} style={{ width: '100%' }} onClick={() => setEditing({ ...EMPTY_POST, stage: 'planned', publish_date: d })} aria-label={`Додати пост на ${d}`}>
                  <span className="wd">{WD[i]}</span>
                  <span className="num">{d.slice(8, 10)}</span>
                  <span className={`dot${late ? ' late' : list.length ? ' on' : ''}`} />
                </button>
                {list.map((x) => (
                  <button key={x.id} type="button" onClick={() => setEditing(x)}
                    style={{ textAlign: 'left', background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 2, padding: 8, display: 'flex', flexDirection: 'column', gap: 6, minHeight: 74 }}>
                    <span style={{ fontSize: 9.5 }}><span className="muted">{x.publish_time || '—'} //</span> <span className="upper">{x.format}</span></span>
                    {x.is_trial ? <span className="mono-label">Пробний</span> : null}
                    <span className="muted" style={{ fontSize: 9 }}>назва</span>
                    <span style={{ fontFamily: 'var(--sans)', fontSize: 11, letterSpacing: '-0.04em', lineHeight: 1.2 }}>{x.title}</span>
                    <span style={{ alignSelf: 'flex-end', width: 6, height: 6, borderRadius: '50%', background: isReady(x) ? 'var(--white)' : 'var(--gray)' }} title={isReady(x) ? 'Готово' : 'Ще в роботі'} />
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      {editing ? <PostModal post={editing} onSave={save} onDelete={remove} onClose={() => setEditing(null)} /> : null}
    </Shell>
  );
}
