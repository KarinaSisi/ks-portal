'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import Modal from '@/components/Modal';
import { Icon } from '@/components/Icons';
import { SetupNotice, Stat, Pills, MonthNav, shiftMonth, Progress } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useRows, toForm } from '@/lib/rows';
import { today, dm, addDays, parse, toISO, deadline } from '@/lib/dates';
import { money } from '@/lib/money';

const IN_CATS = ['Клієнти', 'Кураторство', 'Мій курс', 'Консультації', 'Інше'];
const OUT_CATS = ['Житло', 'Їжа', 'Транспорт', 'Сервіси / підписки', 'Реклама', 'Навчання', 'Здоров’я і краса', 'Одяг', 'Розваги', 'Подарунки', 'Податки', 'Інше'];
const SUB_CAT = 'Сервіси / підписки';
const EMPTY = { day: '', kind: 'expense', amount: '', currency: 'USD', category: 'Їжа', note: '', tags: [] };
const EMPTY_SUB = { name: '', amount: '', currency: 'USD', period: 'month', next_date: '', category: SUB_CAT, active: true, note: '' };

const nextDate = (iso, period) => { const d = parse(iso); if (period === 'year') d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 1); return toISO(d); };
const perMonth = (s) => (s.period === 'year' ? Number(s.amount) / 12 : Number(s.amount));

export default function FinancePage() {
  const t0 = today();
  const [month, setMonth] = useState(t0.slice(0, 7));
  const from = `${month}-01`;
  const nx = parse(from); nx.setMonth(nx.getMonth() + 1);
  const to = addDays(toISO(nx), -1);

  const tx = useRows('transactions', (q) => q.gte('day', from).lte('day', to).order('day', { ascending: false }), [month]);
  const plan = useRows('budget_plan', (q) => q.eq('month', month).order('created_at'), [month]);
  const subs = useRows('subscriptions', (q) => q.order('next_date', { nullsFirst: false }));
  const [clientPay, setClientPay] = useState([]);
  const [allTags, setAllTags] = useState([]);
  const [kind, setKind] = useState('all');
  const [tag, setTag] = useState('');
  const [editing, setEditing] = useState(null);
  const [subEdit, setSubEdit] = useState(null);
  const [newPlan, setNewPlan] = useState({ category: OUT_CATS[0], amount: '', currency: 'USD' });

  // Paid client payments land here automatically, so you don't enter them twice.
  useEffect(() => {
    Promise.all([
      supabase.from('payments').select('*').eq('paid', true).gte('paid_at', from).lte('paid_at', to),
      supabase.from('projects').select('id,name,currency')
    ]).then(([p, pr]) => {
      const byId = Object.fromEntries((pr.data || []).map((x) => [x.id, x]));
      setClientPay((p.data || []).map((x) => ({
        id: `pay-${x.id}`, auto: true, project_id: x.project_id, day: x.paid_at, kind: 'income', amount: x.amount, tags: [],
        currency: byId[x.project_id]?.currency || 'USD', category: 'Клієнти', note: `${byId[x.project_id]?.name || 'Проєкт'}${x.label ? ` // ${x.label}` : ''}`
      })));
    });
  }, [from, to]);

  // Every tag ever used — suggestions when you add a new expense.
  useEffect(() => {
    supabase.from('transactions').select('tags').then(({ data }) => setAllTags([...new Set((data || []).flatMap((x) => x.tags || []))].sort()));
  }, [tx.rows.length]);

  const all = useMemo(() => [...tx.rows, ...clientPay].sort((a, b) => (a.day < b.day ? 1 : -1)), [tx.rows, clientPay]);
  const shown = all.filter((x) => (kind === 'all' || x.kind === kind) && (!tag || (x.tags || []).includes(tag)));

  const sum = (k, cur) => all.filter((x) => x.kind === k && x.currency === cur).reduce((s, x) => s + Number(x.amount), 0);
  const inUSD = sum('income', 'USD'), inUAH = sum('income', 'UAH'), outUSD = sum('expense', 'USD'), outUAH = sum('expense', 'UAH');
  const both = (usd, uah) => (uah ? `${money(usd)} · ${money(uah, 'UAH')}` : money(usd));

  const spent = (cat, cur) => all.filter((x) => x.kind === 'expense' && x.category === cat && x.currency === cur).reduce((s, x) => s + Number(x.amount), 0);
  const planUSD = plan.rows.filter((p) => p.currency === 'USD').reduce((s, p) => s + Number(p.amount), 0);
  const planUAH = plan.rows.filter((p) => p.currency === 'UAH').reduce((s, p) => s + Number(p.amount), 0);
  const planSpentUSD = plan.rows.filter((p) => p.currency === 'USD').reduce((s, p) => s + spent(p.category, 'USD'), 0);
  const over = plan.rows.filter((p) => spent(p.category, p.currency) > Number(p.amount));

  const activeSubs = subs.rows.filter((s) => s.active);
  const subUSD = activeSubs.filter((s) => s.currency === 'USD').reduce((s, x) => s + perMonth(x), 0);
  const subUAH = activeSubs.filter((s) => s.currency === 'UAH').reduce((s, x) => s + perMonth(x), 0);

  const cats = useMemo(() => {
    const m = {};
    all.filter((x) => x.kind === 'expense').forEach((x) => { const k = `${x.category || 'Інше'}|${x.currency}`; m[k] = (m[k] || 0) + Number(x.amount); });
    const rows = Object.entries(m).map(([k, v]) => ({ cat: k.split('|')[0], cur: k.split('|')[1], v }));
    const max = Math.max(1, ...rows.map((r) => r.v));
    return rows.sort((a, b) => b.v - a.v).map((r) => ({ ...r, w: (r.v / max) * 100 }));
  }, [all]);

  const byTag = useMemo(() => {
    const m = {};
    all.filter((x) => x.kind === 'expense').forEach((x) => (x.tags || []).forEach((t) => { const k = `${t}|${x.currency}`; m[k] = (m[k] || 0) + Number(x.amount); }));
    const rows = Object.entries(m).map(([k, v]) => ({ tag: k.split('|')[0], cur: k.split('|')[1], v }));
    const max = Math.max(1, ...rows.map((r) => r.v));
    return rows.sort((a, b) => b.v - a.v).map((r) => ({ ...r, w: (r.v / max) * 100 }));
  }, [all]);

  const sources = useMemo(() => {
    const m = {};
    all.filter((x) => x.kind === 'income').forEach((x) => { const k = `${x.category || 'Інше'}|${x.currency}`; m[k] = (m[k] || 0) + Number(x.amount); });
    return Object.entries(m).map(([k, v]) => ({ cat: k.split('|')[0], cur: k.split('|')[1], v })).sort((a, b) => b.v - a.v);
  }, [all]);

  async function save(f) {
    const ok = await tx.save({ ...f, amount: Number(f.amount) || 0, day: f.day || t0, tags: f.tags || [] });
    if (ok) setEditing(null);
  }

  async function addPlan(e) {
    e.preventDefault();
    if (!newPlan.amount) return;
    const existing = plan.rows.find((p) => p.category === newPlan.category && p.currency === newPlan.currency);
    if (existing) await plan.patch(existing.id, { amount: Number(newPlan.amount) });
    else await plan.add({ month, category: newPlan.category, amount: Number(newPlan.amount), currency: newPlan.currency });
    setNewPlan({ ...newPlan, amount: '' });
  }

  async function copyPlan() {
    const { data } = await supabase.from('budget_plan').select('category,amount,currency').eq('month', shiftMonth(month, -1));
    if (!data?.length) return alert('У минулому місяці плану немає');
    const missing = data.filter((d) => !plan.rows.some((p) => p.category === d.category && p.currency === d.currency));
    if (missing.length) await supabase.from('budget_plan').insert(missing.map((d) => ({ ...d, month })));
    plan.load();
  }

  async function paySub(s) {
    const day = s.next_date && s.next_date.slice(0, 7) === month ? s.next_date : (month === t0.slice(0, 7) ? t0 : from);
    const row = await tx.add({ day, kind: 'expense', amount: Number(s.amount), currency: s.currency, category: s.category || SUB_CAT, note: s.name, tags: ['підписка', s.name] });
    if (row && s.next_date) await subs.patch(s.id, { next_date: nextDate(s.next_date, s.period) });
  }

  async function saveSub(f) {
    const ok = await subs.save({ ...f, amount: Number(f.amount) || 0, next_date: f.next_date || null, active: !!f.active });
    if (ok) setSubEdit(null);
  }

  return (
    <Shell>
      <Banner crumb="Особисте // Фінанси" title="Фінанси" serif="гроші" />
      <SetupNotice show={tx.needsSetup || plan.needsSetup} />

      <div className="between">
        <MonthNav month={month} onChange={setMonth} />
        <button type="button" className="btn" onClick={() => setEditing({ ...EMPTY, day: month === t0.slice(0, 7) ? t0 : from })}><Icon.plus /> Додати запис</button>
      </div>

      <div className="grid4">
        <Stat label="Дохід" value={both(inUSD, inUAH)} sub="включно з оплатами клієнтів" />
        <Stat label="Витрати" value={both(outUSD, outUAH)} sub={planUSD ? `план ${money(planUSD)}${planUAH ? ` · ${money(planUAH, 'UAH')}` : ''}` : 'план не заповнений'} tone={over.length ? 'red' : ''} />
        <Stat label="Залишок" value={money(inUSD - outUSD)} sub={inUAH || outUAH ? `і ${money(inUAH - outUAH, 'UAH')}` : inUSD - outUSD < 0 ? 'витрати більші за дохід' : 'в плюсі'} tone={inUSD - outUSD < 0 ? 'red' : 'green'} />
        <Stat label="Підписки" value={both(Math.round(subUSD), Math.round(subUAH))} unit="/ міс" sub={`${activeSubs.length} активних // ${money(Math.round(subUSD * 12))} на рік`} />
      </div>

      <section className="card handles" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="between" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="card-title">План витрат на місяць</h2>
            <span className="mono-label">[ {planUSD ? `витрачено ${money(planSpentUSD)} з ${money(planUSD)} запланованих` : 'Заповни на початку місяця — і бачиш, де виходиш за рамки'}{over.length ? ` // перевищено: ${over.map((o) => o.category).join(', ')}` : ''} ]</span>
          </div>
          <button type="button" className="btn link" onClick={copyPlan}>Скопіювати з минулого місяця</button>
        </div>
        {plan.rows.map((p) => {
          const s = spent(p.category, p.currency);
          const pct = Number(p.amount) ? (s / Number(p.amount)) * 100 : 0;
          const isOver = s > Number(p.amount);
          return (
            <div key={p.id} style={{ display: 'grid', gridTemplateColumns: '150px 1fr 110px 130px 26px', gap: 12, alignItems: 'center', fontFamily: 'var(--sans)', fontSize: 12, letterSpacing: '-0.04em' }}>
              <span>{p.category}</span>
              <div className={`bar${isOver ? ' over' : ''}`} style={{ height: 10 }}><span style={{ width: `${Math.min(pct, 100)}%` }} /></div>
              <span className={isOver ? 'red' : ''} style={{ textAlign: 'right' }}>{money(s, p.currency)}</span>
              <span className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                <span className="muted">з</span>
                <input className="field" type="number" min="0" style={{ width: 90, height: 26 }} defaultValue={p.amount} key={p.amount} aria-label={`План: ${p.category}`}
                  onBlur={(e) => { const v = Number(e.target.value) || 0; if (v !== Number(p.amount)) plan.patch(p.id, { amount: v }); }} />
                <span className="muted">{p.currency === 'UAH' ? '₴' : '$'}</span>
              </span>
              <button type="button" className="icon-btn" aria-label={`Прибрати з плану: ${p.category}`} onClick={() => plan.remove(p.id, null)}><Icon.close /></button>
            </div>
          );
        })}
        <form className="addbar" onSubmit={addPlan}>
          <select className="field" style={{ width: 190 }} value={newPlan.category} onChange={(e) => setNewPlan({ ...newPlan, category: e.target.value })} aria-label="Категорія">
            {OUT_CATS.map((c) => <option key={c}>{c}</option>)}
          </select>
          <input className="field" type="number" min="0" style={{ flex: 1 }} placeholder="Скільки плануєш витратити" value={newPlan.amount} onChange={(e) => setNewPlan({ ...newPlan, amount: e.target.value })} aria-label="Сума плану" />
          <select className="field" style={{ width: 70 }} value={newPlan.currency} onChange={(e) => setNewPlan({ ...newPlan, currency: e.target.value })} aria-label="Валюта"><option value="USD">$</option><option value="UAH">₴</option></select>
          <button className="btn"><Icon.plus /> В план</button>
        </form>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="between">
          <div>
            <h2 className="card-title">Підписки</h2>
            <span className="mono-label">[ {money(Math.round(subUSD))}{subUAH ? ` + ${money(Math.round(subUAH), 'UAH')}` : ''} на місяць // {money(Math.round(subUSD * 12))}{subUAH ? ` + ${money(Math.round(subUAH * 12), 'UAH')}` : ''} на рік ]</span>
          </div>
          <button type="button" className="btn" onClick={() => setSubEdit({ ...EMPTY_SUB, next_date: t0 })}><Icon.plus /> Підписка</button>
        </div>
        {subs.rows.map((s) => {
          const d = deadline(s.next_date);
          return (
            <div key={s.id} className="list-row" style={{ gridTemplateColumns: 'minmax(0, 1fr) 110px 150px auto', opacity: s.active ? 1 : 0.45 }}>
              <button type="button" className="title-btn" onClick={() => setSubEdit(toForm(s, EMPTY_SUB))}>
                <span style={{ fontSize: 13 }}>{s.name}</span>
                <span className="muted" style={{ fontSize: 10.5 }}>{s.period === 'year' ? `раз на рік // ≈ ${money(Math.round(perMonth(s)), s.currency)} / міс` : 'щомісяця'}{s.active ? '' : ' // на паузі'}</span>
              </button>
              <span className="num-cell" style={{ textAlign: 'right' }}>{money(s.amount, s.currency)}</span>
              <span className={`mono-label${s.active && d.tone === 'late' ? ' red' : ''}`}>{s.next_date ? `${dm(s.next_date)} // ${d.label.toLowerCase()}` : 'дата не вказана'}</span>
              {s.active ? <button type="button" className="btn ghost" onClick={() => paySub(s)}>Оплачено</button> : <span />}
            </div>
          );
        })}
        {subs.loaded && !subs.rows.length ? <div className="empty">Figma, Webflow, ChatGPT, Spotify… — додай, і побачиш, скільки йде на це щомісяця</div> : null}
      </section>

      <div className="grid3">
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="card-title">Звідки гроші</h2>
          {sources.map((s) => (
            <div key={s.cat + s.cur} className="between" style={{ fontFamily: 'var(--sans)', fontSize: 12, letterSpacing: '-0.04em' }}>
              <span>{s.cat}</span><span>{money(s.v, s.cur)}</span>
            </div>
          ))}
          {!sources.length ? <div className="empty">Доходів за цей місяць ще немає</div> : null}
        </section>
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="card-title">За категоріями</h2>
          {cats.map((c) => (
            <div key={c.cat + c.cur} style={{ display: 'grid', gridTemplateColumns: '100px 1fr 80px', gap: 10, alignItems: 'center', fontFamily: 'var(--sans)', fontSize: 12, letterSpacing: '-0.04em' }}>
              <span>{c.cat}</span>
              <div className="bar" style={{ height: 10 }}><span style={{ width: `${c.w}%` }} /></div>
              <span style={{ textAlign: 'right' }}>{money(c.v, c.cur)}</span>
            </div>
          ))}
          {!cats.length ? <div className="empty">Витрат за цей місяць ще немає</div> : null}
        </section>
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="card-title">За тегами</h2>
          {byTag.map((t) => (
            <button key={t.tag + t.cur} type="button" onClick={() => setTag(tag === t.tag ? '' : t.tag)} aria-pressed={tag === t.tag}
              style={{ display: 'grid', gridTemplateColumns: '100px 1fr 80px', gap: 10, alignItems: 'center', fontFamily: 'var(--sans)', fontSize: 12, letterSpacing: '-0.04em', background: 'none', border: 0, padding: 0, color: tag === t.tag ? 'var(--white)' : 'var(--text-2)', textAlign: 'left' }}>
              <span>#{t.tag}</span>
              <div className="bar" style={{ height: 10 }}><span style={{ width: `${t.w}%` }} /></div>
              <span style={{ textAlign: 'right' }}>{money(t.v, t.cur)}</span>
            </button>
          ))}
          {!byTag.length ? <div className="empty">Додавай теги до витрат — тут буде видно, скільки йде на кожен</div> : null}
        </section>
      </div>

      <section className="card" style={{ paddingTop: 16 }}>
        <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
          <div className="row">
            <h2 className="card-title">Записи</h2>
            {tag ? <button type="button" className="tag" onClick={() => setTag('')}>#{tag} ×</button> : null}
          </div>
          <Pills label="Тип" value={kind} onChange={setKind} items={[['all', 'Усі'], ['income', 'Доходи'], ['expense', 'Витрати']]} />
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Дата</th><th>Тип</th><th>Категорія</th><th>Коментар</th><th>Теги</th><th style={{ textAlign: 'right' }}>Сума</th></tr></thead>
            <tbody>
              {shown.map((x) => (
                <tr key={x.id} className={x.auto ? '' : 'clickable'} onClick={() => !x.auto && setEditing(toForm(x, EMPTY))}>
                  <td>{dm(x.day)}</td>
                  <td>{x.kind === 'income' ? 'Дохід' : 'Витрата'}</td>
                  <td>{x.category || '—'}</td>
                  <td style={{ textTransform: 'none' }}>
                    {x.auto ? <Link href={`/clients/${x.project_id}`} onClick={(e) => e.stopPropagation()}>{x.note}</Link> : x.note || '—'}
                    {x.auto ? <span className="muted" style={{ marginLeft: 8, fontSize: 10 }}>з «Клієнтів»</span> : null}
                  </td>
                  <td style={{ textTransform: 'none' }}>{(x.tags || []).map((t) => <span key={t} className="muted" style={{ marginRight: 6 }}>#{t}</span>)}</td>
                  <td className={x.kind === 'income' ? 'green' : ''} style={{ textAlign: 'right', fontWeight: 500 }}>{x.kind === 'income' ? '+' : '−'}{money(x.amount, x.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {tx.loaded && !shown.length ? <div className="empty">За цей місяць записів немає</div> : null}
        </div>
      </section>

      {editing ? <TxModal tx={editing} allTags={allTags} onSave={save} onClose={() => setEditing(null)} onDelete={editing.id ? async () => { if (await tx.remove(editing.id, 'Видалити запис?')) setEditing(null); } : null} /> : null}
      {subEdit ? <SubModal sub={subEdit} onSave={saveSub} onClose={() => setSubEdit(null)} onDelete={subEdit.id ? async () => { if (await subs.remove(subEdit.id, 'Видалити підписку?')) setSubEdit(null); } : null} /> : null}
    </Shell>
  );
}

function TagInput({ value, onChange, suggestions }) {
  const [v, setV] = useState('');
  const add = (t) => { const x = t.trim().replace(/^#/, '').toLowerCase(); if (x && !value.includes(x)) onChange([...value, x]); setV(''); };
  const left = suggestions.filter((s) => !value.includes(s) && (!v || s.includes(v.toLowerCase()))).slice(0, 10);
  return (
    <div className="full" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span className="lbl">Теги</span>
      <div className="field" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', height: 'auto', minHeight: 36, padding: '4px 8px' }}>
        {value.map((t) => (
          <button key={t} type="button" className="tag" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Прибрати тег ${t}`}>#{t} ×</button>
        ))}
        <input className="inline-input" style={{ flex: 1, minWidth: 120, fontSize: 12 }} placeholder={value.length ? '' : 'напр. кава, таксі, figma — Enter'} value={v}
          onChange={(e) => setV(e.target.value)} aria-label="Новий тег"
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(v); } else if (e.key === 'Backspace' && !v && value.length) onChange(value.slice(0, -1)); }}
          onBlur={() => v && add(v)} />
      </div>
      {left.length ? (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {left.map((s) => <button key={s} type="button" className="btn link" style={{ fontSize: 11 }} onClick={() => add(s)}>#{s}</button>)}
        </div>
      ) : null}
    </div>
  );
}

function TxModal({ tx, allTags, onSave, onClose, onDelete }) {
  const [f, setF] = useState({ ...tx, tags: Array.isArray(tx.tags) ? tx.tags : [] });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const cats = f.kind === 'income' ? IN_CATS : OUT_CATS;
  return (
    <Modal title={tx.id ? 'Запис' : 'Новий запис'} onClose={onClose}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
        <div className="full"><Pills label="Тип" value={f.kind} onChange={(k) => setF({ ...f, kind: k, category: (k === 'income' ? IN_CATS : OUT_CATS)[0] })} items={[['expense', 'Витрата'], ['income', 'Дохід']]} /></div>
        <label>Сума<input className="field" type="number" min="0" step="0.01" required autoFocus value={f.amount} onChange={set('amount')} /></label>
        <label>Валюта<select className="field" value={f.currency} onChange={set('currency')}><option value="USD">$ долари</option><option value="UAH">₴ гривні</option></select></label>
        <label>Категорія<select className="field" value={f.category} onChange={set('category')}>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Дата<input className="field" type="date" value={f.day} onChange={set('day')} /></label>
        <TagInput value={f.tags} onChange={(tags) => setF((x) => ({ ...x, tags }))} suggestions={allTags} />
        <label className="full">Коментар<input className="field" value={f.note} onChange={set('note')} /></label>
        {f.kind === 'income' && f.category === 'Клієнти' ? <p className="full muted2" style={{ margin: 0, fontSize: 11 }}>Оплати, відмічені на сторінці клієнта, вже потрапляють сюди самі. Тут додавай лише те, чого там немає.</p> : null}
        <div className="full between">
          {onDelete ? <button type="button" className="btn link" onClick={onDelete}>Видалити</button> : <span />}
          <button className="btn" style={{ height: 32 }}>Зберегти</button>
        </div>
      </form>
    </Modal>
  );
}

function SubModal({ sub, onSave, onClose, onDelete }) {
  const [f, setF] = useState(sub);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal title={sub.id ? sub.name : 'Нова підписка'} onClose={onClose}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
        <label className="full">Назва<input className="field" required autoFocus placeholder="Figma, Webflow, ChatGPT…" value={f.name} onChange={set('name')} /></label>
        <label>Сума<input className="field" type="number" min="0" step="0.01" required value={f.amount} onChange={set('amount')} /></label>
        <label>Валюта<select className="field" value={f.currency} onChange={set('currency')}><option value="USD">$</option><option value="UAH">₴</option></select></label>
        <label>Як часто<select className="field" value={f.period} onChange={set('period')}><option value="month">Щомісяця</option><option value="year">Раз на рік</option></select></label>
        <label>Наступне списання<input className="field" type="date" value={f.next_date} onChange={set('next_date')} /></label>
        <label className="full">Категорія<select className="field" value={f.category} onChange={set('category')}>{OUT_CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="full" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <input type="checkbox" checked={!!f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Активна (зніми, якщо поставила на паузу)
        </label>
        <p className="full muted2" style={{ margin: 0, fontSize: 11 }}>Кнопка «Оплачено» записує витрату з тегами #підписка і #{f.name || 'назва'} та переносить дату на наступне списання.</p>
        <div className="full between">
          {onDelete ? <button type="button" className="btn link" onClick={onDelete}>Видалити</button> : <span />}
          <button className="btn" style={{ height: 32 }}>Зберегти</button>
        </div>
      </form>
    </Modal>
  );
}
