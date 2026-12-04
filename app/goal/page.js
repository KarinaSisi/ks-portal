'use client';

import { useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import Modal from '@/components/Modal';
import { Icon } from '@/components/Icons';
import { SetupNotice, Stat, Check, Progress } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useRows, toForm } from '@/lib/rows';
import { today, addDays, startOfWeek, weekDays, WD, dm, diffDays, monthName, parse, toISO } from '@/lib/dates';
import { money } from '@/lib/money';

const EMPTY_GOAL = { title: '5K на місяць', target: 5000, unit: '$', source: 'income', start_date: '', deadline: '', why: '', current: 0 };

function monthsBetween(a, b) {
  const out = [];
  const d = parse(`${a.slice(0, 7)}-01`);
  const end = `${b.slice(0, 7)}-01`;
  while (toISO(d) <= end && out.length < 24) { out.push(toISO(d)); d.setMonth(d.getMonth() + 1); }
  return out;
}

function weeksOfMonth(m) {
  const first = startOfWeek(m);
  const next = parse(m); next.setMonth(next.getMonth() + 1);
  const end = toISO(next);
  const out = [];
  for (let w = first; w < end; w = addDays(w, 7)) out.push(w);
  return out;
}

export default function GoalPage() {
  const t0 = today();
  const goals = useRows('goals', (q) => q.eq('archived', false).order('created_at'));
  const [goalId, setGoalId] = useState('');
  const goal = goals.rows.find((g) => g.id === goalId) || goals.rows[0];
  const steps = useRows('goal_steps', (q) => (goal ? q.eq('goal_id', goal.id) : q.eq('goal_id', '00000000-0000-0000-0000-000000000000')).order('created_at'), [goal?.id]);
  const [src, setSrc] = useState({ tx: [], pay: [], cur: {}, followers: null, followersDay: null });
  const [editing, setEditing] = useState(null);
  const [month, setMonth] = useState(`${t0.slice(0, 7)}-01`);
  const [week, setWeek] = useState(startOfWeek());

  // Sources for automatic progress: income in $ (Фінанси + paid client payments) and Instagram followers (Статистика).
  useEffect(() => {
    Promise.all([
      supabase.from('transactions').select('amount,day').eq('kind', 'income').eq('currency', 'USD'),
      supabase.from('payments').select('amount,project_id,paid_at').eq('paid', true),
      supabase.from('projects').select('id,currency'),
      supabase.from('ig_stats').select('followers,day').not('followers', 'is', null).order('day', { ascending: false }).order('created_at', { ascending: false }).limit(1)
    ]).then(([tr, pay, pr, ig]) => setSrc({
      tx: tr.data || [], pay: pay.data || [],
      cur: Object.fromEntries((pr.data || []).map((p) => [p.id, p.currency])),
      followers: ig.data?.[0]?.followers ?? null, followersDay: ig.data?.[0]?.day ?? null
    }));
  }, []);

  const currentOf = (g) => {
    if (!g) return 0;
    if (g.source === 'income') {
      const from = g.start_date, to = g.deadline || '2999-12-31';
      const a = src.tx.filter((x) => x.day >= from && x.day <= to).reduce((s2, x) => s2 + Number(x.amount), 0);
      const b = src.pay.filter((p) => p.paid_at >= from && p.paid_at <= to && (src.cur[p.project_id] || 'USD') === 'USD').reduce((s2, x) => s2 + Number(x.amount), 0);
      return a + b;
    }
    if (g.source === 'ig_followers') return src.followers ?? Number(g.current);
    return Number(g.current);
  };
  const baseOf = (g) => (g.start_value != null ? Number(g.start_value) : g.source === 'income' ? 0 : Number(g.current) || 0);
  // Where you should be by a date if you move evenly from start to deadline — the automatic split into months / weeks.
  const planAt = (g, date) => {
    if (!g?.deadline) return null;
    const total = diffDays(g.deadline, g.start_date), gone = diffDays(date, g.start_date);
    const f = total > 0 ? Math.min(Math.max(gone / total, 0), 1) : 1;
    return baseOf(g) + (Number(g.target) - baseOf(g)) * f;
  };
  const pctOf = (g) => { const b = baseOf(g), t = Number(g.target); return t - b ? ((currentOf(g) - b) / (t - b)) * 100 : 0; };

  const current = currentOf(goal);
  const pct = goal ? pctOf(goal) : 0;
  const daysLeft = goal?.deadline ? diffDays(goal.deadline) : null;
  const perWeek = goal && daysLeft > 0 ? Math.max(goal.target - current, 0) / Math.max(daysLeft / 7, 1) : 0;
  const fmtG = (g, v) => (g?.unit === '$' ? money(v) : g?.unit === '₴' ? money(v, 'UAH') : `${Math.round(v).toLocaleString('uk-UA')} ${g?.unit || ''}`);
  const fmt = (v) => fmtG(goal, v);
  const monthEnd = (m) => { const d = parse(m); d.setMonth(d.getMonth() + 1); return addDays(toISO(d), -1); };

  const months = goal ? monthsBetween(goal.start_date, goal.deadline || addDays(goal.start_date, 180)) : [];
  const weeks = weeksOfMonth(month);
  const days = weekDays(week);
  const of = (level, period) => steps.rows.filter((s) => s.level === level && s.period === period);
  const weekSteps = of('week', startOfWeek());
  const weekDone = weekSteps.filter((s) => s.done).length;

  async function saveGoal(f) {
    const row = { ...f, target: Number(f.target) || 0, current: Number(f.current) || 0, start_date: f.start_date || t0 };
    if (!f.id) row.start_value = f.source === 'income' ? 0 : f.source === 'ig_followers' ? (src.followers ?? 0) : row.current;
    const ok = await goals.save(row);
    if (ok) setEditing(null);
  }

  if (goals.loaded && !goals.rows.length && !goals.needsSetup) {
    return (
      <Shell>
        <Banner crumb="Особисте // Ціль" title="Ціль" serif="5K" />
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' }}>
          <h2 className="card-title">Постав ціль</h2>
          <p className="muted2" style={{ margin: 0, fontSize: 12 }}>Ціль → місяці → тижні → дні. Кроки на день самі з’являться в «Сьогодні».</p>
          <button type="button" className="btn" onClick={() => setEditing({ ...EMPTY_GOAL, start_date: t0, deadline: addDays(t0, 180) })}><Icon.plus /> Створити ціль</button>
        </section>
        {editing ? <GoalModal goal={editing} onSave={saveGoal} onClose={() => setEditing(null)} /> : null}
      </Shell>
    );
  }

  return (
    <Shell>
      <Banner crumb="Особисте // Ціль" title="Ціль" serif={goal ? goal.title.split(' ')[0].toLowerCase() : '5K'} />
      <SetupNotice show={goals.needsSetup} />

      {goal ? (
        <>
          {goals.rows.length > 1 ? (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(goals.rows.length, 4)}, minmax(0, 1fr))`, gap: 10 }}>
              {goals.rows.map((g) => (
                <button key={g.id} type="button" onClick={() => setGoalId(g.id)} aria-pressed={g.id === goal.id}
                  className={`stat${g.id === goal.id ? '' : ' plain'}`} style={{ textAlign: 'left', background: g.id === goal.id ? 'rgba(255,255,255,0.05)' : 'none', color: 'var(--white)', cursor: 'pointer' }}>
                  <span className="mono-label">[ {g.title} ]</span>
                  <span className="big">{Math.max(0, Math.round(pctOf(g)))}%<small>{fmtG(g, currentOf(g))} / {fmtG(g, g.target)}</small></span>
                  <Progress pct={pctOf(g)} />
                </button>
              ))}
            </div>
          ) : null}

          <section className="card handles" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="between" style={{ flexWrap: 'wrap' }}>
              <div className="row" style={{ gap: 14 }}>
                <h2 className="card-title" style={{ fontSize: 22 }}>{goal.title}</h2>

              </div>
              <div className="row">
                <button type="button" className="btn link" onClick={() => setEditing(toForm(goal, EMPTY_GOAL))}>Редагувати</button>
                <button type="button" className="btn ghost" onClick={() => setEditing({ ...EMPTY_GOAL, title: '', start_date: t0 })}><Icon.plus /> Нова ціль</button>
              </div>
            </div>
            <div className="between" style={{ alignItems: 'flex-end' }}>
              <span className="num-cell" style={{ fontSize: 40, lineHeight: 1 }}>{fmt(current)} <span className="muted" style={{ fontSize: 15 }}>/ {fmt(goal.target)}</span></span>
              <span className="num-cell" style={{ fontSize: 22 }}>{Math.round(pct)}%</span>
            </div>
            <Progress pct={pct} />
            {goal.source === 'manual' ? (
              <div className="row">
                <span className="mono-label">Оновити прогрес:</span>
                <input className="field" type="number" style={{ width: 120 }} defaultValue={goal.current} key={goal.current}
                  onBlur={(e) => { const v = Number(e.target.value); if (v !== Number(goal.current)) goals.patch(goal.id, { current: v }); }} aria-label="Поточне значення" />
              </div>
            ) : goal.source === 'ig_followers' ? (
              <span className="mono-label">[ Рахується автоматично: підписники з «Instagram → Статистика»{src.followersDay ? ` на ${dm(src.followersDay)}` : ' — внеси цифри або підключи Instagram'} ]</span>
            ) : <span className="mono-label">[ Рахується автоматично: доходи у $ з «Фінансів» + оплати клієнтів ]</span>}
            {goal.why ? <p className="muted2" style={{ margin: 0, fontSize: 12 }}>Навіщо: {goal.why}</p> : null}
          </section>

          <div className="grid4">
            <Stat label="Залишилось" value={fmt(Math.max(goal.target - current, 0))} />
            <Stat label="Дедлайн" value={daysLeft == null ? '—' : Math.max(daysLeft, 0)} unit={daysLeft == null ? '' : 'днів'} sub={goal.deadline ? `до ${dm(goal.deadline)}` : 'Без дедлайну'} tone={daysLeft != null && daysLeft < 0 ? 'red' : ''} />
            <Stat label="Темп" value={fmt(perWeek)} unit="/ тиждень" sub="щоб встигнути вчасно" />
            <Stat label="Фокус тижня" value={`${weekDone}/${weekSteps.length}`} unit="кроків" sub={weekSteps.length ? 'цього тижня' : 'Додай кроки на тиждень нижче'} />
          </div>

          <section className="card">
            <h2 className="card-title" style={{ marginBottom: 14 }}>Місяці</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
              {months.map((m) => (
                <StepBox key={m} title={`${monthName(m)} ${m.slice(0, 4)}`} sel={month === m} now={m.slice(0, 7) === t0.slice(0, 7)}
                  onSelect={() => { setMonth(m); setWeek(weeksOfMonth(m)[0] <= t0 && t0.slice(0, 7) === m.slice(0, 7) ? startOfWeek() : weeksOfMonth(m)[0]); }}
                  plan={planAt(goal, monthEnd(m)) != null ? `план на кінець: ${fmt(planAt(goal, monthEnd(m)))}` : ''}
                  items={of('month', m)} steps={steps} level="month" period={m} goalId={goal.id} placeholder="Фокус місяця…" />
              ))}
            </div>
          </section>

          <section className="card">
            <h2 className="card-title" style={{ marginBottom: 14 }}>Тижні // {monthName(month).toLowerCase()}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
              {weeks.map((w) => (
                <StepBox key={w} title={`${dm(w)} – ${dm(addDays(w, 6))}`} sel={week === w} now={w === startOfWeek()}
                  plan={planAt(goal, addDays(w, 6)) != null ? `+${fmt(Math.max(planAt(goal, addDays(w, 6)) - planAt(goal, addDays(w, -1)), 0))} за тиждень` : ''}
                  onSelect={() => setWeek(w)} items={of('week', w)} steps={steps} level="week" period={w} goalId={goal.id} placeholder="Фокус тижня…" />
              ))}
            </div>
          </section>

          <section className="card">
            <div className="between" style={{ marginBottom: 14 }}>
              <h2 className="card-title">Дні // {dm(days[0])} – {dm(days[6])}</h2>
              <span className="mono-label">[ Кроки на день з’являються в «Сьогодні» ]</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
              {days.map((d, i) => (
                <StepBox key={d} title={`${WD[i]} ${d.slice(8, 10)}`} now={d === t0} compact
                  items={of('day', d)} steps={steps} level="day" period={d} goalId={goal.id} placeholder="+ крок" />
              ))}
            </div>
          </section>
        </>
      ) : null}

      {editing ? <GoalModal goal={editing} onSave={saveGoal} onClose={() => setEditing(null)} onArchive={editing.id ? async () => { await goals.patch(editing.id, { archived: true }); setEditing(null); setGoalId(''); goals.load(); } : null} /> : null}
    </Shell>
  );
}

function StepBox({ title, sel, now, onSelect, items, steps, level, period, goalId, placeholder, compact, plan }) {
  const [v, setV] = useState('');
  async function add(e) {
    e.preventDefault();
    if (!v.trim()) return;
    await steps.add({ goal_id: goalId, level, period, title: v.trim() });
    setV('');
  }
  return (
    <div className={sel ? 'handles' : undefined} style={{ border: '1px solid var(--line)', borderRadius: 2, padding: compact ? 8 : 12, background: now ? 'rgba(255,255,255,0.04)' : 'none', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
      {onSelect ? (
        <button type="button" onClick={onSelect} className="between" style={{ background: 'none', border: 0, padding: 0, color: 'var(--white)' }} aria-pressed={!!sel}>
          <span className="card-title" style={{ fontSize: 12 }}>{title}</span>
          <span className="mono-label">{items.filter((s) => s.done).length}/{items.length}</span>
        </button>
      ) : <span className="mono-label" style={{ color: now ? 'var(--white)' : undefined }}>{title}</span>}
      {plan ? <span className="muted" style={{ fontSize: 10.5 }}>{plan}</span> : null}
      {items.map((s) => (
        <div key={s.id} className="row" style={{ gap: 4, alignItems: 'flex-start' }}>
          <Check on={s.done} onClick={() => steps.patch(s.id, { done: !s.done })} label={s.title} />
          <span style={{ fontSize: compact ? 11 : 12, lineHeight: 1.4, paddingTop: 7, flex: 1, minWidth: 0, overflowWrap: 'anywhere', textDecoration: s.done ? 'line-through' : 'none', color: s.done ? 'var(--gray)' : 'var(--white)' }}>{s.title}</span>
          <button type="button" className="btn link" style={{ paddingTop: 8, fontSize: 10 }} aria-label={`Видалити: ${s.title}`} onClick={() => steps.remove(s.id, null)}>×</button>
        </div>
      ))}
      <form onSubmit={add}>
        <input className="inline-input" style={{ fontSize: 11, color: 'var(--text-2)', padding: '4px 0' }} placeholder={placeholder} value={v} onChange={(e) => setV(e.target.value)} aria-label={`${placeholder} ${title}`} />
      </form>
    </div>
  );
}

function GoalModal({ goal, onSave, onClose, onArchive }) {
  const [f, setF] = useState(goal);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal title={goal.id ? 'Ціль' : 'Нова ціль'} onClose={onClose}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
        <label className="full">Назва<input className="field" required placeholder="5K на місяць" value={f.title} onChange={set('title')} /></label>
        <label>Скільки<input className="field" type="number" min="0" required value={f.target} onChange={set('target')} /></label>
        <label>Одиниця<select className="field" value={f.unit} onChange={set('unit')}><option>$</option><option>₴</option><option>підписників</option><option>клієнтів</option><option>учениць</option><option>шт</option></select></label>
        <label className="full">Як рахувати прогрес
          <select className="field" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value, unit: e.target.value === 'ig_followers' ? 'підписників' : e.target.value === 'income' ? '$' : f.unit })}>
            <option value="income">Автоматично: доходи ($ з «Фінансів» + оплати клієнтів)</option>
            <option value="ig_followers">Автоматично: підписники Instagram</option>
            <option value="manual">Вручну</option>
          </select>
        </label>
        <label>Старт<input className="field" type="date" value={f.start_date} onChange={set('start_date')} /></label>
        <label>Дедлайн<input className="field" type="date" value={f.deadline} onChange={set('deadline')} /></label>
        <label className="full">Навіщо мені це<textarea className="field" rows={3} value={f.why} onChange={set('why')} /></label>
        <div className="full between">
          {onArchive ? <button type="button" className="btn link" onClick={onArchive}>Сховати ціль</button> : <span />}
          <button className="btn" style={{ height: 32 }}>Зберегти</button>
        </div>
      </form>
    </Modal>
  );
}
