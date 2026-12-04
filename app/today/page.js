'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import { Icon } from '@/components/Icons';
import { SetupNotice, Stat, Check } from '@/components/ui';
import CalendarModal from '@/components/CalendarModal';
import { supabase } from '@/lib/supabase';
import { useRows } from '@/lib/rows';
import { money } from '@/lib/money';
import { today, addDays, startOfWeek, weekDays, WD, dm, parse } from '@/lib/dates';

const WEEKLY_STATS = [['behance', 'Behance'], ['linkedin', 'LinkedIn'], ['dribbble', 'Dribbble'], ['pinterest', 'Pinterest']];
const TAGS = ['Клієнти', 'Лідген', 'Контент', 'Кураторство', 'Навчання', 'Курс', 'Особисте', 'Спорт'];
const PRIOS = [['high', 'Важливо'], ['mid', 'Звичайно'], ['low', 'Можна потім']];
const PRIO_ORDER = { high: 0, mid: 1, low: 2 };
const WEEKDAY = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', "п’ятниця", 'субота'];

const toMin = (t) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null);
const EMPTY = { title: '', time_from: '', time_to: '', tag: '', priority: 'mid' };

export default function TodayPage() {
  const t0 = today();
  const [day, setDay] = useState(t0);
  const [weekStart, setWeekStart] = useState(startOfWeek());
  const [f, setF] = useState(EMPTY);
  const [calOpen, setCalOpen] = useState(false);
  const tasks = useRows('day_tasks', (q) => q.gte('day', addDays(weekStart, -60)).order('time_from', { nullsFirst: false }), [weekStart]);
  const [auto, setAuto] = useState({ project: [], content: [], leads: [], steps: [], subs: [], weekly: [], projects: {} });

  const loadAuto = useCallback(async () => {
    const [pt, pr, ci, ld, gs, sb] = await Promise.all([
      supabase.from('project_tasks').select('*').eq('done', false).lte('due', day),
      supabase.from('projects').select('id,name,archived'),
      supabase.from('content_items').select('*').eq('publish_date', day).neq('stage', 'published'),
      supabase.from('leads').select('*').lte('next_contact', day).not('status', 'in', '("Оплата","Втрачено")'),
      supabase.from('goal_steps').select('*').eq('level', 'day').eq('period', day),
      supabase.from('subscriptions').select('*').eq('active', true).lte('next_date', day)
    ]);
    const projects = Object.fromEntries((pr.data || []).map((p) => [p.id, p]));

    // Saturday routine (shows from Saturday until it's done that week): stats for portfolio sites + report for Даша.
    const ws = startOfWeek(day), we = addDays(ws, 6), sat = addDays(ws, 5);
    const weekly = [];
    if (day >= sat) {
      const [ps, rep] = await Promise.all([
        supabase.from('portfolio_stats').select('platform').gte('day', ws).lte('day', we),
        supabase.from('day_tasks').select('id').eq('tag', 'Звіт Даші').gte('day', ws).lte('day', we).limit(1)
      ]);
      const have = new Set((ps.data || []).map((x) => x.platform));
      const missing = WEEKLY_STATS.filter(([k]) => !have.has(k));
      if (missing.length) weekly.push({ id: 'stats', title: `Внести статистику: ${missing.map(([, l]) => l).join(', ')}`, href: `/portfolio/${missing[0][0]}`, links: missing });
      if (!(rep.data || []).length) weekly.push({ id: 'report', title: 'Звіт для Даші по ученицях: що лишилось', href: '/curator?report=1' });
    }

    setAuto({
      project: (pt.data || []).filter((t) => projects[t.project_id] && !projects[t.project_id].archived),
      content: ci.data || [],
      leads: ld.data || [],
      steps: gs.data || [],
      subs: sb.data || [],
      weekly,
      projects
    });
  }, [day]);
  useEffect(() => { loadAuto(); }, [loadAuto]);

  const mine = useMemo(() => tasks.rows
    .filter((t) => t.day === day)
    .sort((a, b) => (toMin(a.time_from) ?? 9999) - (toMin(b.time_from) ?? 9999) || PRIO_ORDER[a.priority] - PRIO_ORDER[b.priority]), [tasks.rows, day]);
  const leftover = day === t0 ? tasks.rows.filter((t) => t.day < t0 && !t.done) : [];

  const autoCount = auto.project.length + auto.content.length + auto.leads.length + auto.steps.length + auto.subs.length + auto.weekly.length;
  const planned = mine.reduce((s, t) => {
    const a = toMin(t.time_from), b = toMin(t.time_to);
    return a != null && b != null && b > a ? s + (b - a) : s;
  }, 0);
  const done = mine.filter((t) => t.done).length;
  const autoDone = auto.steps.filter((x) => x.done).length;
  const total = mine.length + autoCount;
  const overdue = (day === t0 ? leftover.length : 0) + auto.project.filter((t) => t.due < day).length + auto.leads.filter((l) => l.next_contact < day).length;
  // Free time left today: from now (or 9:00) until 21:00 minus planned blocks still ahead.
  const free = day !== t0 ? null : (() => {
    const now = new Date(); const nowMin = Math.max(now.getHours() * 60 + now.getMinutes(), 9 * 60);
    const ahead = mine.filter((t) => !t.done && toMin(t.time_to) > nowMin).reduce((s, t) => s + (toMin(t.time_to) - Math.max(toMin(t.time_from) ?? nowMin, nowMin)), 0);
    return Math.max(21 * 60 - nowMin - ahead, 0);
  })();
  const highLeft = mine.filter((t) => t.priority === 'high' && !t.done).length;

  async function add(e) {
    e.preventDefault();
    if (!f.title.trim()) return;
    await tasks.add({ ...f, title: f.title.trim(), day });
    setF({ ...EMPTY, tag: f.tag, priority: f.priority });
  }

  async function reportSent() {
    setAuto((a) => ({ ...a, weekly: a.weekly.filter((w) => w.id !== 'report') }));
    await tasks.add({ title: 'Звіт для Даші надіслано', day, tag: 'Звіт Даші', priority: 'mid', done: true });
  }

  async function toggleProjectTask(t) {
    setAuto((a) => ({ ...a, project: a.project.filter((x) => x.id !== t.id) }));
    await supabase.from('project_tasks').update({ done: true }).eq('id', t.id);
  }
  async function toggleStep(s) {
    setAuto((a) => ({ ...a, steps: a.steps.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) }));
    await supabase.from('goal_steps').update({ done: !s.done }).eq('id', s.id);
  }
  async function publish(c) {
    setAuto((a) => ({ ...a, content: a.content.filter((x) => x.id !== c.id) }));
    await supabase.from('content_items').update({ stage: 'published', done: true }).eq('id', c.id);
  }

  const days = weekDays(weekStart);
  const wd = WEEKDAY[parse(day).getDay()];

  return (
    <Shell>
      <Banner crumb={`Особисте // Сьогодні // ${dm(day)}`} title={day === t0 ? 'Сьогодні' : dm(day)} serif={wd} />
      <SetupNotice show={tasks.needsSetup} />

      <div className="grid4">
        <Stat label="Усього справ" value={`${done + autoDone}/${total}`} unit="зроблено" sub={total ? `${mine.length} моїх + ${autoCount} з порталу` : 'Додай перші задачі нижче'} />
        <Stat label="Важливе" value={highLeft} unit="лишилось" sub={highLeft ? 'Почни з них' : 'Все важливе закрито'} tone={highLeft ? 'red' : 'green'} />
        <Stat label="Заплановано" value={`${Math.floor(planned / 60)}:${String(planned % 60).padStart(2, '0')}`} unit="год" sub={free == null ? 'за тайм-блоками' : free > 0 ? `вільно до кінця дня ~${Math.floor(free / 60)} год` : 'день розписаний повністю'} />
        <Stat label="Прострочено" value={overdue} unit={overdue === 1 ? 'справа' : 'справ'} sub={overdue ? 'закрий або перенеси' : 'нічого не горить'} tone={overdue ? 'red' : 'green'} />
      </div>

      <section className="card">
        <div className="between" style={{ marginBottom: 14 }}>
          <h2 className="card-title">Тиждень</h2>
          <div className="row">
            <button type="button" className="icon-btn" aria-label="Попередній тиждень" onClick={() => setWeekStart(addDays(weekStart, -7))}><Icon.chevronL /></button>
            <span className="mono-label">{dm(days[0])} – {dm(days[6])}</span>
            <button type="button" className="icon-btn" aria-label="Наступний тиждень" onClick={() => setWeekStart(addDays(weekStart, 7))}><Icon.chevronR /></button>
            {day !== t0 ? <button type="button" className="btn link" onClick={() => { setDay(t0); setWeekStart(startOfWeek()); }}>До сьогодні</button> : null}
            <button type="button" className="btn ghost" onClick={() => setCalOpen(true)}>Календар iPhone</button>
          </div>
        </div>
        <div className="week">
          {days.map((d, i) => {
            const open = tasks.rows.filter((t) => t.day === d && !t.done).length;
            return (
              <button key={d} type="button" className={`day${d === t0 ? ' today' : ''}${day === d ? ' sel' : ''}`} onClick={() => setDay(d)} aria-pressed={day === d}>
                <span className="wd">{WD[i]}</span>
                <span className="num">{d.slice(8, 10)}</span>
                <span className={`dot${open ? (d < t0 ? ' late' : ' on') : ''}`} />
              </button>
            );
          })}
        </div>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="card-title">Мої задачі</h2>
        <form className="addbar" onSubmit={add}>
          <input className="field" style={{ flex: '1 1 220px' }} placeholder="+  Що зробити…" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} aria-label="Нова задача" />
          <input className="field" type="time" style={{ width: 96 }} value={f.time_from} onChange={(e) => setF({ ...f, time_from: e.target.value })} aria-label="Початок" />
          <span className="muted">–</span>
          <input className="field" type="time" style={{ width: 96 }} value={f.time_to} onChange={(e) => setF({ ...f, time_to: e.target.value })} aria-label="Кінець" />
          <input className="field" list="day-tags" style={{ width: 120 }} placeholder="Тег" value={f.tag} onChange={(e) => setF({ ...f, tag: e.target.value })} aria-label="Тег" />
          <select className="field" style={{ width: 120 }} value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })} aria-label="Важливість">
            {PRIOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <button className="btn"><Icon.plus /> Додати</button>
          <datalist id="day-tags">{TAGS.map((t) => <option key={t} value={t} />)}</datalist>
        </form>

        <div>
          {mine.map((t) => (
            <div key={t.id} className="list-row" style={{ gridTemplateColumns: '30px 10px 92px minmax(0, 1fr) auto 112px auto 26px' }}>
              <Check on={t.done} onClick={() => tasks.patch(t.id, { done: !t.done })} label={t.done ? `Повернути: ${t.title}` : `Зроблено: ${t.title}`} />
              <span className={`prio ${t.priority}`} title={PRIOS.find(([v]) => v === t.priority)?.[1]} />
              <span className="mono-label" style={{ color: 'var(--text-2)' }}>{t.time_from ? `${t.time_from}${t.time_to ? `–${t.time_to}` : ''}` : 'Без часу'}</span>
              <input className="inline-input" style={{ fontSize: 13, textDecoration: t.done ? 'line-through' : 'none', color: t.done ? 'var(--gray)' : 'var(--white)' }}
                defaultValue={t.title} aria-label="Назва задачі"
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.title) tasks.patch(t.id, { title: v }); }} />
              {t.tag ? <span className="tag">{t.tag}</span> : <span />}
              <select className="status-select" style={{ textTransform: 'none' }} value={t.priority} onChange={(e) => tasks.patch(t.id, { priority: e.target.value })} aria-label="Важливість">
                {PRIOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              {!t.done ? <button type="button" className="btn link" onClick={() => tasks.patch(t.id, { day: addDays(day, 1) })}>На завтра</button> : <span />}
              <button type="button" className="icon-btn" aria-label={`Видалити: ${t.title}`} onClick={() => tasks.remove(t.id, null)}><Icon.close /></button>
            </div>
          ))}
          {tasks.loaded && !mine.length && !autoCount ? <div className="empty">На цей день задач немає</div> : null}
          {autoCount ? <div className="mono-label" style={{ marginTop: 14 }}>[ З порталу // дедлайни, публікації, ліди, кроки цілі, суботні справи ]</div> : null}
          {auto.steps.map((s) => (
            <div key={s.id} className="list-row" style={{ gridTemplateColumns: '30px minmax(0, 1fr) auto' }}>
              <Check on={s.done} onClick={() => toggleStep(s)} label={`Крок цілі: ${s.title}`} />
              <span style={{ fontSize: 13, textDecoration: s.done ? 'line-through' : 'none' }}>{s.title}</span>
              <Link href="/goal" className="tag">Ціль</Link>
            </div>
          ))}
          {auto.project.map((t) => (
            <div key={t.id} className="list-row" style={{ gridTemplateColumns: '30px minmax(0, 1fr) auto auto' }}>
              <Check on={false} onClick={() => toggleProjectTask(t)} label={`Зроблено: ${t.title}`} />
              <span style={{ fontSize: 13 }}>{t.title}</span>
              <span className={`mono-label${t.due < day ? ' red' : ''}`}>{t.due < day ? `Прострочено // ${dm(t.due)}` : 'Дедлайн сьогодні'}</span>
              <Link href={`/clients/${t.project_id}`} className="tag">{auto.projects[t.project_id]?.name}</Link>
            </div>
          ))}
          {auto.content.map((c) => (
            <div key={c.id} className="list-row" style={{ gridTemplateColumns: '30px minmax(0, 1fr) auto auto' }}>
              <Check on={false} onClick={() => publish(c)} label={`Опубліковано: ${c.title}`} />
              <span style={{ fontSize: 13 }}>{c.title}</span>
              <span className="mono-label">{c.publish_time ? `Публікація о ${c.publish_time}` : 'Публікація сьогодні'}</span>
              <Link href={c.platform === 'threads' ? '/threads' : c.platform === 'stories' ? '/instagram/stories' : '/instagram/plan'} className="tag">{c.platform === 'threads' ? 'Threads' : c.platform === 'stories' ? 'Сторіс' : c.format}</Link>
            </div>
          ))}
          {auto.leads.map((l) => (
            <div key={l.id} className="list-row" style={{ gridTemplateColumns: '30px minmax(0, 1fr) auto auto' }}>
              <span />
              <span style={{ fontSize: 13 }}>Написати: {l.client}</span>
              <span className={`mono-label${l.next_contact < day ? ' red' : ''}`}>{l.next_contact < day ? `Мала бути ${dm(l.next_contact)}` : 'Контакт сьогодні'}</span>
              <Link href="/lidgen" className="tag">Лідген</Link>
            </div>
          ))}
          {auto.weekly.map((w) => (
            <div key={w.id} className="list-row" style={{ gridTemplateColumns: '30px minmax(0, 1fr) auto auto' }}>
              {w.id === 'report'
                ? <Check on={false} onClick={() => reportSent()} label="Звіт надіслано" />
                : <span />}
              <span style={{ fontSize: 13 }}>
                {w.id === 'stats'
                  ? <>Внести статистику: {w.links.map(([k, l], i) => <span key={k}>{i ? ', ' : ''}<Link href={`/portfolio/${k}`} style={{ textDecoration: 'underline' }}>{l}</Link></span>)}</>
                  : w.title}
              </span>
              <span className={`mono-label${day > addDays(startOfWeek(day), 5) ? ' red' : ''}`}>{day > addDays(startOfWeek(day), 5) ? 'з суботи' : 'щосуботи'}</span>
              <Link href={w.href} className="tag">{w.id === 'report' ? 'Скласти звіт' : 'Відкрити'}</Link>
            </div>
          ))}
          {auto.subs.map((x) => (
            <div key={x.id} className="list-row" style={{ gridTemplateColumns: '30px minmax(0, 1fr) auto auto' }}>
              <span />
              <span style={{ fontSize: 13 }}>Списання підписки: {x.name} — {money(x.amount, x.currency)}</span>
              <span className={`mono-label${x.next_date < day ? ' red' : ''}`}>{x.next_date < day ? `було ${dm(x.next_date)}` : 'сьогодні'}</span>
              <Link href="/finance" className="tag">Фінанси</Link>
            </div>
          ))}
        </div>

        {leftover.length ? (
          <div>
            <span className="mono-label">[ Не зроблено раніше // {leftover.length} ]</span>
            {leftover.map((t) => (
              <div key={t.id} className="list-row" style={{ gridTemplateColumns: '10px 60px minmax(0, 1fr) auto auto 26px' }}>
                <span className={`prio ${t.priority}`} />
                <span className="mono-label red">{dm(t.day)}</span>
                <span style={{ fontSize: 13 }}>{t.title}</span>
                {t.tag ? <span className="tag">{t.tag}</span> : <span />}
                <button type="button" className="btn ghost" onClick={() => tasks.patch(t.id, { day: t0 })}>Перенести на сьогодні</button>
                <button type="button" className="icon-btn" aria-label={`Видалити: ${t.title}`} onClick={() => tasks.remove(t.id)}><Icon.close /></button>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {calOpen ? <CalendarModal onClose={() => setCalOpen(false)} /> : null}
    </Shell>
  );
}
