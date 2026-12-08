'use client';

import { useEffect, useMemo, useState } from 'react';
import Shell, { useRole } from '@/components/Shell';
import Banner from '@/components/Banner';
import Modal from '@/components/Modal';
import { Icon } from '@/components/Icons';
import { SetupNotice, Stat, Pills, Progress } from '@/components/ui';
import { useRows, toForm } from '@/lib/rows';
import { dm, dmy, today, diffDays, deadline } from '@/lib/dates';
import { money } from '@/lib/money';

const STATUSES = ['Навчається', 'На паузі', 'Захист', 'Завершила', 'Пішла'];
const P_STATUSES = ['Думає', 'Консультація', 'Чекає старту', 'Передоплата', 'Зайшла', 'Відмова'];
const EMPTY_S = { name: '', joined: '', end_date: '', point_a: '', status: 'Навчається', price: '', paid: '', currency: 'USD', tariff: '', stage: '', progress: '', notes: '' };
const EMPTY_P = { name: '', status: 'Думає', est_start: '', tariff: '', comment: '' };

const left = (s) => Math.max(Number(s.price || 0) - Number(s.paid || 0), 0);

export default function CuratorPage() {
  return <Shell><Curator /></Shell>;
}

// Даша (guest) sees everything here, can add and update potential students, but can't change students' data.
function Curator() {
  const { guest, owner } = useRole();
  const students = useRows('students', (q) => q.order('joined', { ascending: false, nullsFirst: false }));
  const prospects = useRows('prospects', (q) => q.order('est_start', { nullsFirst: false }));
  const [filter, setFilter] = useState('active');
  const [editS, setEditS] = useState(null);
  const [editP, setEditP] = useState(null);
  const [q, setQ] = useState('');
  const [report, setReport] = useState(false);
  useEffect(() => { if (!guest && typeof window !== 'undefined' && window.location.search.includes('report=1')) setReport(true); }, [guest]);

  const active = students.rows.filter((s) => !['Завершила', 'Пішла'].includes(s.status));
  const overdue = active.filter((s) => s.end_date && diffDays(s.end_date) < 0).length;
  const shown = students.rows.filter((s) =>
    (filter === 'all' || (filter === 'active' ? active.includes(s) : !active.includes(s))) &&
    (!q.trim() || [s.name, s.point_a, s.notes].join(' ').toLowerCase().includes(q.trim().toLowerCase())));

  const sums = useMemo(() => {
    const by = (cur, f) => students.rows.filter((s) => (s.currency || 'USD') === cur).reduce((a, s) => a + f(s), 0);
    return {
      priceUSD: by('USD', (s) => Number(s.price || 0)), paidUSD: by('USD', (s) => Number(s.paid || 0)), leftUSD: by('USD', left),
      priceUAH: by('UAH', (s) => Number(s.price || 0)), paidUAH: by('UAH', (s) => Number(s.paid || 0)), leftUAH: by('UAH', left)
    };
  }, [students.rows]);
  const both = (usd, uah) => (uah ? `${money(usd)} + ${money(uah, 'UAH')}` : money(usd));
  const openProspects = prospects.rows.filter((p) => !['Зайшла', 'Відмова'].includes(p.status));
  // Хто вже зайшла — живе в «Ученицях», тут її не показуємо. Відмови — внизу списку.
  const prospectRows = prospects.rows.filter((p) => p.status !== 'Зайшла').sort((a, b) => (a.status === 'Відмова') - (b.status === 'Відмова'));
  const tariffs = [...new Set([...students.rows, ...prospects.rows].map((x) => (x.tariff || '').trim()).filter(Boolean))];
  const soon = openProspects.filter((p) => p.est_start && diffDays(p.est_start) <= 14).length;

  async function saveS(f) {
    const ok = await students.save({ ...f, price: Number(f.price) || 0, paid: Number(f.paid) || 0 });
    if (ok) setEditS(null);
  }
  async function saveP(f) {
    const ok = await prospects.save(guest && !f.id ? { ...f, user_id: owner } : f);
    if (ok) setEditP(null);
  }
  async function convert(p) {
    if (!confirm(`Перенести ${p.name} в учениці?`)) return;
    const s = await students.add({ name: p.name, joined: p.est_start || today(), status: 'Навчається', tariff: p.tariff || null, notes: p.comment || null });
    if (s) { await prospects.patch(p.id, { status: 'Зайшла' }); setEditS(toForm(s, EMPTY_S)); }
  }

  if (guest && !owner) {
    return (
      <>
        <Banner crumb="Кураторство" title="Кураторство" serif="Даша" />
        <section className="card"><p className="muted2" style={{ margin: 0, fontSize: 12 }}>Доступ ще не налаштовано — напиши Карині, щоб вона підключила твій акаунт.</p></section>
      </>
    );
  }

  return (
    <>
      <Banner crumb="Робота // Кураторство" title="Кураторство" serif="Даша" />
      <SetupNotice show={students.needsSetup} />

      <div className="grid4">
        <Stat label="Учениці" value={active.length} unit="навчаються" sub={overdue ? `${overdue} вже перевищили термін` : `усього ${students.rows.length}`} tone={overdue ? 'red' : ''} />
        <Stat label="Сума навчань" value={both(sums.priceUSD, sums.priceUAH)} />
        <Stat label="Оплачено" value={both(sums.paidUSD, sums.paidUAH)} sub={sums.priceUSD ? `${Math.round((sums.paidUSD / sums.priceUSD) * 100)}% від суми` : ''} />
        <Stat label="Лишилось отримати" value={both(sums.leftUSD, sums.leftUAH)} tone={sums.leftUSD || sums.leftUAH ? '' : 'green'} sub={sums.leftUSD || sums.leftUAH ? 'по всіх ученицях' : 'Все оплачено'} />
      </div>

      <section className="card" style={{ paddingTop: 16 }}>
        <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <h2 className="card-title" style={{ marginRight: 8 }}>Учениці</h2>
            <Pills label="Фільтр" value={filter} onChange={setFilter} items={[['active', 'Навчаються'], ['done', 'Завершили'], ['all', 'Усі']]} />
          </div>
          <div className="row">
            <input className="field" style={{ width: 220 }} placeholder="Пошук: ім’я, точка А…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Пошук учениць" />
            {guest ? null : <button type="button" className="btn ghost" onClick={() => setReport(true)}>Звіт для Даші</button>}
            {guest ? null : <button type="button" className="btn" onClick={() => setEditS({ ...EMPTY_S, joined: today() })}><Icon.plus /> Додати ученицю</button>}
          </div>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Хто</th><th>Тариф</th><th>Коли зайшла</th><th>Закінчити до</th><th>Точка А</th><th>Етап зараз</th><th>Статус</th><th>Ціна</th><th>Оплачено</th><th>Лишилось</th><th style={{ width: 130 }}>Оплачено, %</th></tr></thead>
            <tbody>
              {shown.map((s) => {
                const pct = s.price ? (Number(s.paid || 0) / Number(s.price)) * 100 : 0;
                return (
                  <tr key={s.id} className={guest ? '' : 'clickable'} onClick={() => !guest && setEditS(toForm(s, EMPTY_S))}
                    style={s.end_date && diffDays(s.end_date) < 0 && !['Завершила', 'Пішла'].includes(s.status) ? { boxShadow: 'inset 2px 0 0 var(--red)' } : undefined}>
                    <td style={{ fontWeight: 500 }}>{s.name}</td>
                    <td style={{ textTransform: 'none', maxWidth: 140 }}>{s.tariff || '—'}</td>
                    <td>{dmy(s.joined) || '—'}</td>
                    <td>
                      {s.end_date ? (() => {
                        const d = deadline(s.end_date);
                        const live = !['Завершила', 'Пішла'].includes(s.status);
                        return (
                          <span style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <span className={live && d.tone === 'late' ? 'red' : ''}>{dmy(s.end_date)}</span>
                            {live ? <span className={d.tone === 'late' ? 'red' : 'muted'} style={{ fontSize: 9.5, textTransform: 'none' }}>{d.tone === 'late' ? `Прострочено на ${-diffDays(s.end_date)} дн.` : d.label}</span> : null}
                          </span>
                        );
                      })() : '—'}
                    </td>
                    <td style={{ textTransform: 'none', maxWidth: 260 }}>{s.point_a || '—'}</td>
                    <td style={{ textTransform: 'none', maxWidth: 180 }}>{s.stage || '—'}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <select className="status-select" disabled={guest} value={s.status} onChange={(e) => students.patch(s.id, { status: e.target.value })} aria-label={`Статус: ${s.name}`}>
                        {STATUSES.map((x) => <option key={x}>{x}</option>)}
                      </select>
                    </td>
                    <td>{money(s.price, s.currency)}</td>
                    <td>{money(s.paid, s.currency)}</td>
                    <td className={left(s) ? '' : 'green'}>{left(s) ? money(left(s), s.currency) : 'Оплачено'}</td>
                    <td>
                      <div className="row" style={{ gap: 8 }}>
                        <span className="num-cell" style={{ width: 34, color: pct >= 100 ? 'var(--green)' : 'var(--white)' }}>{Math.round(pct)}%</span>
                        <div style={{ flex: 1 }}><Progress pct={pct} /></div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {students.loaded && !shown.length ? <div className="empty">{students.rows.length ? 'Нікого не знайдено' : 'Поки немає учениць — додай першу'}</div> : null}
        </div>
      </section>

      <section className="card" style={{ paddingTop: 16 }}>
        <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
          <div>
            <h2 className="card-title">Нові учениці і потенційні продажі</h2>
            <span className="mono-label">[ {openProspects.length} в роботі // {soon} стартують у найближчі 2 тижні ]</span>
          </div>
          <button type="button" className="btn" onClick={() => setEditP({ ...EMPTY_P })}><Icon.plus /> Додати</button>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Ім’я</th><th>Статус</th><th>Орієнт. старт</th><th>Тариф</th><th>Коментар</th><th /></tr></thead>
            <tbody>
              {prospectRows.map((p) => (
                <tr key={p.id} className="clickable" onClick={() => setEditP(toForm(p, EMPTY_P))} style={{ opacity: ['Зайшла', 'Відмова'].includes(p.status) ? 0.45 : 1 }}>
                  <td style={{ fontWeight: 500 }}>{p.name}</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <select className="status-select" value={p.status} onChange={(e) => prospects.patch(p.id, { status: e.target.value })} aria-label={`Статус: ${p.name}`}>
                      {P_STATUSES.map((x) => <option key={x}>{x}</option>)}
                    </select>
                  </td>
                  <td>{dm(p.est_start) || '—'}</td>
                  <td>{p.tariff || '—'}</td>
                  <td style={{ textTransform: 'none', maxWidth: 320 }}>{p.comment || '—'}</td>
                  <td onClick={(e) => e.stopPropagation()} style={{ textAlign: 'right' }}>
                    {!guest && p.status !== 'Зайшла' && p.status !== 'Відмова' ? <button type="button" className="btn ghost" onClick={() => convert(p)}>Зайшла →</button> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {prospects.loaded && !prospectRows.length ? <div className="empty">Тут Даша записує тих, хто може зайти на навчання</div> : null}
        </div>
      </section>

      {report ? <ReportModal students={active} prospects={openProspects} onClose={() => setReport(false)} /> : null}
      {editS ? (
        <Modal title={editS.id ? editS.name : 'Нова учениця'} onClose={() => setEditS(null)}>
          <StudentForm s={editS} tariffs={tariffs} onSave={saveS} onDelete={editS.id ? async () => { if (await students.remove(editS.id, 'Видалити ученицю?')) setEditS(null); } : null} />
        </Modal>
      ) : null}
      {editP ? (
        <Modal title={editP.id ? editP.name : 'Потенційна учениця'} onClose={() => setEditP(null)}>
          <ProspectForm p={editP} tariffs={tariffs} onSave={saveP} onDelete={editP.id && !guest ? async () => { if (await prospects.remove(editP.id)) setEditP(null); } : null} />
        </Modal>
      ) : null}
    </>
  );
}

function StudentForm({ s, tariffs = [], onSave, onDelete }) {
  const [f, setF] = useState(s);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
      <label>Ім’я<input className="field" required value={f.name} onChange={set('name')} /></label>
      <label>Коли зайшла<input className="field" type="date" value={f.joined} onChange={set('joined')} /></label>
      <label>Має закінчити до<input className="field" type="date" value={f.end_date} onChange={set('end_date')} /></label>
      <label>Тариф<input className="field" list="tariff-list" placeholder="Напр. Тільки з Кариною" value={f.tariff} onChange={set('tariff')} /></label>
      <TariffList items={tariffs} />
      <label className="full">Точка А<textarea className="field" rows={3} placeholder="З чим прийшла: досвід, цілі, страхи" value={f.point_a} onChange={set('point_a')} /></label>
      <label>Статус<select className="field" value={f.status} onChange={set('status')}>{STATUSES.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label>Валюта<select className="field" value={f.currency} onChange={set('currency')}><option value="USD">$</option><option value="UAH">₴</option></select></label>
      <label>Ціна<input className="field" type="number" min="0" value={f.price} onChange={set('price')} /></label>
      <label>Вже оплатила<input className="field" type="number" min="0" value={f.paid} onChange={set('paid')} /></label>
      <p className="full muted2" style={{ margin: 0, fontSize: 11 }}>Лишилось: {money(Math.max((Number(f.price) || 0) - (Number(f.paid) || 0), 0), f.currency)}</p>
      <label className="full">Етап зараз<input className="field" placeholder="Напр. Дизайн головної, 2-й проєкт" value={f.stage} onChange={set('stage')} /></label>
      <label className="full">Що вже зробила<textarea className="field" rows={3} placeholder="Готові уроки, проєкти, домашки — піде у звіт для Даші" value={f.progress} onChange={set('progress')} /></label>
      <label className="full">Нотатки<textarea className="field" rows={3} value={f.notes} onChange={set('notes')} /></label>
      <div className="full between">
        {onDelete ? <button type="button" className="btn link" onClick={onDelete}>Видалити</button> : <span />}
        <button className="btn" style={{ height: 32 }}>Зберегти</button>
      </div>
    </form>
  );
}

// Підказки з тарифів, які вже траплялись — щоб писати однаково.
function TariffList({ items }) {
  return <datalist id="tariff-list">{items.map((t) => <option key={t} value={t} />)}</datalist>;
}

function ProspectForm({ p, tariffs = [], onSave, onDelete }) {
  const [f, setF] = useState(p);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
      <label>Ім’я<input className="field" required value={f.name} onChange={set('name')} /></label>
      <label>Статус<select className="field" value={f.status} onChange={set('status')}>{P_STATUSES.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label>Орієнтовний старт<input className="field" type="date" value={f.est_start} onChange={set('est_start')} /></label>
      <label>Тариф<input className="field" list="tariff-list" placeholder="Напр. Тільки з Кариною" value={f.tariff} onChange={set('tariff')} /></label>
      <TariffList items={tariffs} />
      <label className="full">Коментар<textarea className="field" rows={3} value={f.comment} onChange={set('comment')} /></label>
      <div className="full between">
        {onDelete ? <button type="button" className="btn link" onClick={onDelete}>Видалити</button> : <span />}
        <button className="btn" style={{ height: 32 }}>Зберегти</button>
      </div>
    </form>
  );
}

// Weekly report for Даша: tariff, current stage and what's done for every active student — ready to copy into a message.
function ReportModal({ students, prospects, onClose }) {
  const build = () => {
    const lines = [`Звіт по ученицях // ${dmy(today())}`, ''];
    students.forEach((s, i) => {
      const left = Math.max(Number(s.price || 0) - Number(s.paid || 0), 0);
      const late = s.end_date && diffDays(s.end_date) < 0;
      lines.push(`${i + 1}. ${s.name} — ${s.status.toLowerCase()}`);
      lines.push(`   Тариф: ${s.tariff || '—'}`);
      if (s.end_date) lines.push(`   Термін: до ${dmy(s.end_date)}${late ? ` (прострочено на ${-diffDays(s.end_date)} дн.)` : ''}`);
      lines.push(`   Оплата: ${left ? `лишилось ${money(left, s.currency)}` : 'оплачено повністю'}`);
      lines.push(`   Етап зараз: ${s.stage || '—'}`);
      lines.push(`   Що зробила: ${s.progress ? s.progress.replace(/\n+/g, '; ') : '—'}`);
      lines.push('');
    });
    if (prospects.length) {
      lines.push('Потенційні учениці:');
      prospects.forEach((p) => lines.push(`— ${p.name}: ${p.status.toLowerCase()}${p.est_start ? `, старт ~${dm(p.est_start)}` : ''}${p.tariff ? `, ${p.tariff}` : ''}`));
    }
    return lines.join('\n').trim();
  };
  const [text, setText] = useState(build);
  const [copied, setCopied] = useState(false);
  return (
    <Modal title="Звіт для Даші" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <p className="muted2" style={{ margin: 0, fontSize: 11 }}>Зібрано з карток учениць (тариф, статус, термін, оплата, етап, що зробила). Можна підправити перед відправкою. Щоб звіт був точним — онови в картках «Етап зараз» і «Що вже зробила».</p>
        <textarea className="field" rows={16} value={text} onChange={(e) => setText(e.target.value)} aria-label="Текст звіту" />
        <div className="between">
          <button type="button" className="btn link" onClick={() => setText(build())}>Зібрати заново</button>
          <button type="button" className="btn" onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} }}>{copied ? 'Скопійовано ✓' : 'Скопіювати звіт'}</button>
        </div>
      </div>
    </Modal>
  );
}
