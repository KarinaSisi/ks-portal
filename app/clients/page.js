'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Modal from '@/components/Modal';
import PhotoPicker from '@/components/PhotoPicker';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import TaskRow from '@/components/TaskRow';
import { Icon } from '@/components/Icons';
import { supabase } from '@/lib/supabase';
import { money } from '@/lib/money';
import { today, startOfWeek, weekDays, addDays, dm, WD, monthName, dmy } from '@/lib/dates';

export default function ClientsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [payments, setPayments] = useState([]);
  const [incomeGoal, setIncomeGoal] = useState(5000);
  const [tab, setTab] = useState('active');
  const [weekStart, setWeekStart] = useState(startOfWeek());
  const [day, setDay] = useState('');
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const [p, t, pay, s] = await Promise.all([
      supabase.from('projects').select('*').order('created_at'),
      supabase.from('project_tasks').select('*').order('due', { ascending: true, nullsFirst: false }),
      supabase.from('payments').select('*'),
      supabase.from('settings').select('*').maybeSingle()
    ]);
    setProjects(p.data || []);
    setTasks(t.data || []);
    setPayments(pay.data || []);
    if (s.data) setIncomeGoal(Number(s.data.monthly_income_goal) || 5000);
    setLoaded(true);
  }, []);

  useEffect(() => { load(); }, [load]);

  const active = projects.filter((p) => !p.archived);
  const archived = projects.filter((p) => p.archived);
  const activeIds = new Set(active.map((p) => p.id));
  const byId = Object.fromEntries(projects.map((p) => [p.id, p]));

  const stats = useMemo(() => {
    const t0 = today();
    const readiness = active.map((p) => {
      const pt = tasks.filter((t) => t.project_id === p.id);
      return pt.length ? pt.filter((t) => t.done).length / pt.length : 0;
    });
    const activePay = payments.filter((x) => activeIds.has(x.project_id));
    const received = activePay.filter((x) => x.paid).reduce((s, x) => s + Number(x.amount), 0);
    const totalActive = active.reduce((s, p) => s + Number(p.total || 0), 0);
    const overdue = activePay.filter((x) => !x.paid && x.due && x.due < t0).reduce((s, x) => s + Number(x.amount), 0);
    const month = t0.slice(0, 7);
    const monthIncome = payments.filter((x) => x.paid && x.paid_at && x.paid_at.slice(0, 7) === month).reduce((s, x) => s + Number(x.amount), 0);
    return {
      count: active.length,
      avg: readiness.length ? Math.round((readiness.reduce((a, b) => a + b, 0) / readiness.length) * 100) : 0,
      received, totalActive, expected: Math.max(totalActive - received, 0), overdue,
      monthIncome, monthPct: incomeGoal ? Math.round((monthIncome / incomeGoal) * 100) : 0
    };
  }, [active, tasks, payments, incomeGoal]); // eslint-disable-line react-hooks/exhaustive-deps

  const days = weekDays(weekStart);
  const weekEnd = days[6];
  const t0 = today();
  const openTasks = tasks.filter((t) => activeIds.has(t.project_id));
  const weekTasks = openTasks.filter((t) => t.due && (day ? t.due === day : (t.due >= weekStart && t.due <= weekEnd) || (!t.done && t.due < weekStart && weekStart <= t0)));

  const [creating, setCreating] = useState(false);
  function newProject() { setCreating(true); }
  async function createProject(v) {
    const row = { name: v.name.trim(), site_type: v.site_type || null, total: Number(v.total) || 0, currency: v.currency, due: v.due || null, cover_url: v.cover_url || null };
    const { data, error } = await supabase.from('projects').insert(row).select().single();
    if (error) return alert(error.message);
    router.push(`/clients/${data.id}`);
  }

  async function updateTask(id, patch) {
    setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    await supabase.from('project_tasks').update(patch).eq('id', id);
  }

  async function deleteTask(id) {
    setTasks((ts) => ts.filter((t) => t.id !== id));
    await supabase.from('project_tasks').delete().eq('id', id);
  }

  async function toggleArchiveFlag(p, key) {
    setProjects((ps) => ps.map((x) => (x.id === p.id ? { ...x, [key]: !p[key] } : x)));
    await supabase.from('projects').update({ [key]: !p[key] }).eq('id', p.id);
  }

  return (
    <Shell>
      <Banner crumb="Робота // Клієнти" title="Сайти" serif="клієнти" />

      <div className="grid4">
        <div className="stat">
          <span className="mono-label">[ В роботі ]</span>
          <span className="big">{stats.count}<small>проєкти</small></span>
          <span className="sub">Сер. готовність — {stats.avg}%</span>
        </div>
        <div className="stat">
          <span className="mono-label">[ Отримано ]</span>
          <span className="big">{money(stats.received)}</span>
          <span className="sub">з {money(stats.totalActive)} по активних проєктах</span>
        </div>
        <div className="stat">
          <span className="mono-label">[ Очікується ]</span>
          <span className="big">{money(stats.expected)}</span>
          <span className={`sub${stats.overdue ? ' red' : ''}`}>{stats.overdue ? `з них ${money(stats.overdue)} прострочено` : 'без прострочених оплат'}</span>
        </div>
        <div className="stat">
          <span className="mono-label">[ За {monthName(t0).toLowerCase()} ]</span>
          <span className="big">{money(stats.monthIncome)}</span>
          <span className="sub">Ціль {money(incomeGoal)} // {stats.monthPct}%</span>
        </div>
      </div>

      <div className="row" style={{ gap: 18, marginTop: 6 }}>
        <button type="button" className="row" style={{ background: 'none', border: 0, gap: 8, fontFamily: 'var(--sans)', fontSize: 12, color: tab === 'active' ? 'var(--white)' : 'var(--gray)' }} onClick={() => setTab('active')}>
          <Icon.users /> Проєкти
        </button>
        <span style={{ width: 1, height: 18, background: 'var(--line)' }} />
        <button type="button" className="row" style={{ background: 'none', border: 0, gap: 8, fontFamily: 'var(--sans)', fontSize: 12, color: tab === 'archive' ? 'var(--white)' : 'var(--gray)' }} onClick={() => setTab('archive')}>
          <Icon.archive /> Архів
        </button>
      </div>

      {tab === 'active' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
          {active.map((p) => {
            const pt = tasks.filter((t) => t.project_id === p.id);
            const pct = pt.length ? Math.round((pt.filter((t) => t.done).length / pt.length) * 100) : 0;
            return (
              <Link key={p.id} href={`/clients/${p.id}`} style={{ textDecoration: 'none', border: '1px solid var(--line)', borderRadius: 2, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ aspectRatio: '1.3 / 1', background: p.cover_url ? `center / cover url(${p.cover_url})` : 'linear-gradient(135deg, #1b1c20, #2c2e33)' }} />
                <div className="between" style={{ padding: '10px 12px', fontFamily: 'var(--sans)', fontSize: 12, letterSpacing: '-0.05em' }}>
                  <span>{p.name}</span>
                  <span className="muted">{pct}%</span>
                </div>
              </Link>
            );
          })}
          <button type="button" onClick={newProject} style={{ minHeight: 200, border: '1px solid var(--line)', borderRadius: 2, background: 'none', color: 'var(--gray)', fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            + New project
          </button>
        </div>
      ) : (
        <section className="card">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Проєкт</th><th>Здано</th><th>Сума</th><th>Відгук</th><th>Кейс</th></tr></thead>
              <tbody>
                {archived.map((p) => (
                  <tr key={p.id}>
                    <td><Link href={`/clients/${p.id}`}>{p.name}</Link></td>
                    <td>{dmy(p.archived_at) || '—'}</td>
                    <td>{money(p.total, p.currency)}</td>
                    <td><button type="button" className="btn ghost" onClick={() => toggleArchiveFlag(p, 'has_review')}>{p.has_review ? 'Є' : 'Немає'}</button></td>
                    <td><button type="button" className={p.case_done ? 'btn ghost' : 'btn'} onClick={() => toggleArchiveFlag(p, 'case_done')}>{p.case_done ? 'Кейс оформлено' : 'Оформити кейс'}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {loaded && !archived.length ? <div className="empty">В архіві поки порожньо</div> : null}
          </div>
        </section>
      )}

      <section className="card" style={{ marginTop: 6 }}>
        <div className="between" style={{ marginBottom: 14 }}>
          <h2 className="card-title">Найближчі дедлайни</h2>
          <div className="row">
            <button type="button" className="icon-btn" aria-label="Попередній тиждень" onClick={() => { setWeekStart(addDays(weekStart, -7)); setDay(''); }}><Icon.chevronL /></button>
            <span className="mono-label">{dm(weekStart)} – {dm(weekEnd)} // Усі проєкти</span>
            <button type="button" className="icon-btn" aria-label="Наступний тиждень" onClick={() => { setWeekStart(addDays(weekStart, 7)); setDay(''); }}><Icon.chevronR /></button>
          </div>
        </div>
        <div className="week">
          {days.map((d, i) => {
            const open = openTasks.filter((t) => t.due === d && !t.done).length;
            const late = open && d < t0;
            return (
              <button key={d} type="button" className={`day${d === t0 ? ' today' : ''}${day === d ? ' sel' : ''}`} onClick={() => setDay(day === d ? '' : d)} aria-pressed={day === d}>
                <span className="wd">{WD[i]}</span>
                <span className="num">{d.slice(8, 10)}</span>
                <span className={`dot${late ? ' late' : open ? ' on' : ''}`} />
              </button>
            );
          })}
        </div>
        <div className="between" style={{ margin: '18px 0 4px' }}>
          <span className="mono-label">[ {day ? `Задачі на ${dm(day)}` : 'Усі задачі тижня'} ]</span>
          {day ? <button type="button" className="btn link" onClick={() => setDay('')}>Показати весь тиждень</button> : null}
        </div>
        {weekTasks.map((t) => (
          <TaskRow key={t.id} task={t} tag={byId[t.project_id]?.name} showLabel={false}
            onToggle={() => updateTask(t.id, { done: !t.done })}
            onDate={(due) => updateTask(t.id, { due })}
            onDelete={() => deleteTask(t.id)} />
        ))}
        {loaded && !weekTasks.length ? <div className="empty">На цей період дедлайнів немає</div> : null}
      </section>
      {creating ? <NewProjectModal onClose={() => setCreating(false)} onSave={createProject} /> : null}
    </Shell>
  );
}

function NewProjectModal({ onClose, onSave }) {
  const [v, setV] = useState({ name: '', site_type: '', total: '', currency: 'USD', due: '', cover_url: '' });
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  return (
    <Modal title="Новий проєкт" onClose={onClose}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); if (v.name.trim()) onSave(v); }}>
        <label className="full">Назва проєкту / клієнта<input className="field" required autoFocus value={v.name} onChange={set('name')} /></label>
        <PhotoPicker value={v.cover_url} onChange={(url) => setV((x) => ({ ...x, cover_url: url }))} />
        <label>Тип сайту<input className="field" placeholder="Лендинг / Багатосторінковий" value={v.site_type} onChange={set('site_type')} /></label>
        <label>Здача<input className="field" type="date" value={v.due} onChange={set('due')} /></label>
        <label>Сума за проєкт<input className="field" type="number" min="0" value={v.total} onChange={set('total')} /></label>
        <label>Валюта<select className="field" value={v.currency} onChange={set('currency')}><option>USD</option><option>UAH</option></select></label>
        <div className="full" style={{ textAlign: 'right' }}><button className="btn" style={{ height: 32 }}>Створити</button></div>
      </form>
    </Modal>
  );
}
