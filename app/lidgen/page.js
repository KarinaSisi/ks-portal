'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import Modal from '@/components/Modal';
import Gauge from '@/components/Gauge';
import { Icon } from '@/components/Icons';
import { supabase } from '@/lib/supabase';
import { today, dm, diffDays, startOfWeek, addDays } from '@/lib/dates';

const STATUSES = ['Новий', 'Написали', 'Мовчить', 'Не прочитав', 'Дзвінок', 'КП', 'Оплата', 'Втрачено'];
const CHANNELS = ['Threads', 'Instagram', 'LinkedIn', 'Behance', 'Dribbble', 'Pinterest', 'Telegram', 'Холодні', 'Партнерство', 'Рекомендація', 'Сайт', 'Інше'];
const EMPTY = { contact_date: '', client: '', who_wrote: 'Я', contact_url: '', niche: '', budget: '', status: 'Новий', channel: 'Threads', next_contact: '', refusal_reason: '', notes: '' };

const clean = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '' ? null : v]));

export default function LidgenPage() {
  const [leads, setLeads] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [goal, setGoal] = useState(20);
  const [loaded, setLoaded] = useState(false);
  const [q, setQ] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fChannel, setFChannel] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  const [editing, setEditing] = useState(null);
  const [tplOpen, setTplOpen] = useState(false);
  const [tq, setTq] = useState('');
  const [copied, setCopied] = useState('');

  const load = useCallback(async () => {
    const [l, t, s] = await Promise.all([
      supabase.from('leads').select('*').order('contact_date', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('templates').select('*').order('created_at'),
      supabase.from('settings').select('*').maybeSingle()
    ]);
    setLeads(l.data || []);
    setTemplates(t.data || []);
    if (s.data) setGoal(s.data.weekly_outreach_goal);
    setLoaded(true);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function ensureProject(lead) {
    if (lead.status !== 'Оплата') return;
    const { data } = await supabase.from('projects').select('id').eq('lead_id', lead.id).maybeSingle();
    if (!data) await supabase.from('projects').insert({ name: lead.client, lead_id: lead.id });
  }

  async function saveLead(form) {
    const payload = clean({ ...form, contact_date: form.contact_date || today() });
    delete payload.id; delete payload.user_id; delete payload.created_at;
    const res = form.id
      ? await supabase.from('leads').update(payload).eq('id', form.id).select().single()
      : await supabase.from('leads').insert(payload).select().single();
    if (res.error) return alert('Не вдалося зберегти: ' + res.error.message);
    await ensureProject(res.data);
    setEditing(null);
    load();
  }

  async function setStatus(lead, status) {
    setLeads((ls) => ls.map((x) => (x.id === lead.id ? { ...x, status } : x)));
    await supabase.from('leads').update({ status }).eq('id', lead.id);
    await ensureProject({ ...lead, status });
  }

  async function removeLead(id) {
    if (!confirm('Видалити лід?')) return;
    await supabase.from('leads').delete().eq('id', id);
    setEditing(null);
    load();
  }

  async function changeGoal() {
    const v = Number(prompt('Скільком новим людям написати за тиждень?', String(goal)));
    if (!v || v < 1) return;
    setGoal(v);
    await supabase.from('settings').upsert({ weekly_outreach_goal: v });
  }

  async function saveTemplate(t) {
    const { error } = await supabase.from('templates').insert({ title: t.title, body: t.body });
    if (error) return alert(error.message);
    setTplOpen(false);
    load();
  }

  async function removeTemplate(id) {
    if (!confirm('Видалити шаблон?')) return;
    await supabase.from('templates').delete().eq('id', id);
    load();
  }

  async function copy(t) {
    try { await navigator.clipboard.writeText(t.body); setCopied(t.id); setTimeout(() => setCopied(''), 1500); } catch {}
  }

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return leads.filter((l) =>
      (!fStatus || l.status === fStatus) &&
      (!fChannel || l.channel === fChannel) &&
      (!s || [l.client, l.niche, l.channel, l.notes, l.budget].join(' ').toLowerCase().includes(s))
    );
  }, [leads, q, fStatus, fChannel]);

  const funnel = useMemo(() => {
    const n = (arr) => leads.filter((l) => arr.includes(l.status)).length;
    const steps = [
      ['Заявка', leads.length],
      ['Написали', leads.filter((l) => l.status !== 'Новий').length],
      ['Дзвінок', n(['Дзвінок', 'КП', 'Оплата'])],
      ['КП', n(['КП', 'Оплата'])],
      ['Оплата', n(['Оплата'])]
    ];
    return {
      steps: steps.map(([label, v], i) => ({
        label, v,
        w: leads.length ? (v / leads.length) * 100 : 0,
        pct: i === 0 ? null : steps[i - 1][1] ? Math.round((v / steps[i - 1][1]) * 100) : 0
      })),
      silent: n(['Мовчить', 'Не прочитав']),
      lost: n(['Втрачено'])
    };
  }, [leads]);

  const weekCount = useMemo(() => {
    const ws = startOfWeek(), we = addDays(ws, 6);
    return leads.filter((l) => l.who_wrote === 'Я' && l.contact_date >= ws && l.contact_date <= we).length;
  }, [leads]);

  const tShown = templates.filter((t) => !tq.trim() || (t.title + ' ' + t.body).toLowerCase().includes(tq.trim().toLowerCase()));
  const activeFilters = (fStatus ? 1 : 0) + (fChannel ? 1 : 0);

  return (
    <Shell>
      <Banner crumb="Робота // Лідогенерація" title="Лідген" serif="клієнти" />

      <section className="card" style={{ paddingTop: 16 }}>
        <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
          <input className="field" style={{ width: 260 }} placeholder="Пошук: назва, ніша, країна…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Пошук лідів" />
          <div className="row" style={{ position: 'relative' }}>
            <button type="button" className="btn ghost" onClick={() => setShowFilter((v) => !v)} aria-expanded={showFilter}>
              Фільтр <span className="muted">//</span> {activeFilters} <Icon.filter />
            </button>
            {showFilter ? (
              <div className="card" style={{ position: 'absolute', right: 90, top: 32, zIndex: 10, background: '#131317', display: 'flex', flexDirection: 'column', gap: 8, width: 220 }}>
                <label className="lbl">Статус
                  <select className="field" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
                    <option value="">Усі</option>
                    {STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </label>
                <label className="lbl">Канал
                  <select className="field" value={fChannel} onChange={(e) => setFChannel(e.target.value)}>
                    <option value="">Усі</option>
                    {CHANNELS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </label>
                <button type="button" className="btn link" onClick={() => { setFStatus(''); setFChannel(''); }}>Скинути</button>
              </div>
            ) : null}
            <button type="button" className="btn" onClick={() => setEditing({ ...EMPTY, contact_date: today() })}><Icon.plus /> Додати лід</button>
          </div>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Дата</th><th>Клієнт</th><th>Хто<br />написав</th><th>Контакт</th><th>Ніша</th><th>Бюджет</th><th>Статус</th><th>Канал</th><th>Наступ.<br />контакт</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => {
                const late = l.next_contact && diffDays(l.next_contact) < 0 && !['Оплата', 'Втрачено'].includes(l.status);
                return (
                  <tr key={l.id} className="clickable" onClick={() => setEditing({ ...EMPTY, ...Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v ?? ''])) })}>
                    <td>{dm(l.contact_date)}</td>
                    <td style={{ fontWeight: 500 }}>{l.client}</td>
                    <td>{l.who_wrote}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {l.contact_url ? <a href={l.contact_url} target="_blank" rel="noreferrer" style={{ textUnderlineOffset: 3 }}>Посилання</a> : <span className="muted">—</span>}
                    </td>
                    <td>{l.niche || '—'}</td>
                    <td>{l.budget || 'Невідомий'}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <select className="status-select" value={l.status} onChange={(e) => setStatus(l, e.target.value)} aria-label={`Статус: ${l.client}`}>
                        {STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                    <td>{l.channel || '—'}</td>
                    <td className={late ? 'red' : ''}>{dm(l.next_contact) || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {loaded && !shown.length ? <div className="empty">{leads.length ? 'Нічого не знайдено' : 'Поки немає лідів — додай першого'}</div> : null}
        </div>
      </section>

      <div className="grid2" style={{ gridTemplateColumns: 'minmax(0, 1.45fr) minmax(0, 1fr)' }}>
        <section className="card handles" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 className="card-title" style={{ marginBottom: 6 }}>Воронка заявок</h2>
          {funnel.steps.map((s) => (
            <div key={s.label} style={{ display: 'grid', gridTemplateColumns: '64px 1fr 24px 40px', gap: 12, alignItems: 'center', fontFamily: 'var(--sans)', letterSpacing: '-0.05em' }}>
              <span>{s.label}</span>
              <div className="bar" style={{ height: 14 }}><span style={{ width: `${s.w}%` }} /></div>
              <span style={{ textAlign: 'right' }}>{s.v}</span>
              <span className="muted">{s.pct === null ? '' : `${s.pct}%`}</span>
            </div>
          ))}
          <div className="row mono-label" style={{ gap: 14, marginTop: 4 }}>
            <span>Мовчать: {funnel.silent}</span><span>Втрачено: {funnel.lost}</span>
          </div>
        </section>

        <section className="card handles">
          <div className="between">
            <h2 className="card-title">Ціль активності</h2>
            <button type="button" className="btn link" onClick={changeGoal}>Змінити ціль</button>
          </div>
          <div style={{ maxWidth: 340, margin: '10px auto 0' }}>
            <Gauge value={weekCount} goal={goal} caption="написати людям" />
          </div>
          <p className="muted" style={{ textAlign: 'center', margin: '4px 0 0', fontSize: 11 }}>
            {weekCount >= goal ? 'Ціль тижня виконана' : `Цього тижня лишилось ${goal - weekCount}`}
          </p>
        </section>
      </div>

      <section className="card handles">
        <div className="between" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
          <h2 className="card-title">Шаблон повідомлення</h2>
          <div className="row">
            <input className="field" style={{ width: 200 }} placeholder="Пошук: назва шаблону…" value={tq} onChange={(e) => setTq(e.target.value)} aria-label="Пошук шаблонів" />
            <button type="button" className="btn" onClick={() => setTplOpen(true)}><Icon.plus /> Додати шаблон</button>
          </div>
        </div>
        {tShown.map((t) => (
          <div key={t.id} className="list-row" style={{ gridTemplateColumns: '170px minmax(0, 1fr) auto 34px', padding: '14px 0', gap: 10 }}>
            <span style={{ fontFamily: 'var(--sans)', fontSize: 12, letterSpacing: '-0.05em' }}>{t.title}</span>
            <span className="upper" style={{ fontSize: 10.5, lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden', maxWidth: 520 }}>{t.body}</span>
            <button type="button" className="copy-btn" onClick={() => copy(t)}>
              <span>{copied === t.id ? 'Скопійовано ✓' : 'Скопіювати шаблон'}</span>
              <span className="copy-arrow" aria-hidden="true"><Icon.arrow /></span>
            </button>
            <button type="button" className="icon-btn icon-btn-lg" aria-label={`Видалити шаблон ${t.title}`} onClick={() => removeTemplate(t.id)}><Icon.close /></button>
          </div>
        ))}
        {loaded && !tShown.length ? <div className="empty">Шаблонів ще немає</div> : null}
      </section>

      {editing ? <LeadModal lead={editing} onClose={() => setEditing(null)} onSave={saveLead} onDelete={removeLead} /> : null}
      {tplOpen ? <TemplateModal onClose={() => setTplOpen(false)} onSave={saveTemplate} /> : null}
    </Shell>
  );
}

function LeadModal({ lead, onClose, onSave, onDelete }) {
  const [f, setF] = useState(lead);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal title={lead.id ? lead.client : 'Новий лід'} onClose={onClose}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
        <label>Дата<input className="field" type="date" value={f.contact_date} onChange={set('contact_date')} /></label>
        <label>Клієнт<input className="field" required value={f.client} onChange={set('client')} /></label>
        <label>Хто написав
          <select className="field" value={f.who_wrote} onChange={set('who_wrote')}><option>Я</option><option>Клієнт</option></select>
        </label>
        <label>Канал
          <select className="field" value={f.channel} onChange={set('channel')}>{CHANNELS.map((c) => <option key={c}>{c}</option>)}</select>
        </label>
        <label className="full">Контакт (посилання)<input className="field" type="url" placeholder="https://" value={f.contact_url} onChange={set('contact_url')} /></label>
        <label>Ніша<input className="field" value={f.niche} onChange={set('niche')} /></label>
        <label>Бюджет<input className="field" placeholder="Невідомий" value={f.budget} onChange={set('budget')} /></label>
        <label>Статус
          <select className="field" value={f.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        </label>
        <label>Наступний контакт<input className="field" type="date" value={f.next_contact} onChange={set('next_contact')} /></label>
        {f.status === 'Втрачено' ? <label className="full">Причина відмови<input className="field" value={f.refusal_reason} onChange={set('refusal_reason')} /></label> : null}
        <label className="full">Нотатки<textarea className="field" rows={3} value={f.notes} onChange={set('notes')} /></label>
        {f.status === 'Оплата' ? <p className="full muted2" style={{ margin: 0 }}>Після збереження лід з’явиться в «Клієнтах».</p> : null}
        <div className="full between">
          {lead.id ? <button type="button" className="btn link" onClick={() => onDelete(lead.id)}>Видалити лід</button> : <span />}
          <button className="btn" style={{ height: 32 }}>Зберегти</button>
        </div>
      </form>
    </Modal>
  );
}

function TemplateModal({ onClose, onSave }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  return (
    <Modal title="Новий шаблон" onClose={onClose}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave({ title, body }); }}>
        <label className="full">Назва<input className="field" required placeholder="Напр. Перше повідомлення бізнесу" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="full">Текст<textarea className="field" required rows={7} value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <div className="full" style={{ textAlign: 'right' }}><button className="btn" style={{ height: 32 }}>Зберегти</button></div>
      </form>
    </Modal>
  );
}
