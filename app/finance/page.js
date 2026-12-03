'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import Modal from '@/components/Modal';
import { Icon } from '@/components/Icons';
import { SetupNotice, Stat, Pills, MonthNav } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useRows, toForm } from '@/lib/rows';
import { today, dm, addDays, parse, toISO } from '@/lib/dates';
import { money } from '@/lib/money';

const IN_CATS = ['Клієнти', 'Кураторство', 'Мій курс', 'Консультації', 'Інше'];
const OUT_CATS = ['Житло', 'Їжа', 'Транспорт', 'Сервіси / підписки', 'Реклама', 'Навчання', 'Здоров’я і краса', 'Одяг', 'Розваги', 'Подарунки', 'Податки', 'Інше'];
const EMPTY = { day: '', kind: 'income', amount: '', currency: 'USD', category: 'Клієнти', note: '' };

export default function FinancePage() {
  const t0 = today();
  const [month, setMonth] = useState(t0.slice(0, 7));
  const from = `${month}-01`;
  const next = parse(from); next.setMonth(next.getMonth() + 1);
  const to = addDays(toISO(next), -1);
  const tx = useRows('transactions', (q) => q.gte('day', from).lte('day', to).order('day', { ascending: false }), [month]);
  const [clientPay, setClientPay] = useState([]);
  const [kind, setKind] = useState('all');
  const [editing, setEditing] = useState(null);

  // Paid client payments land here automatically, so you don't enter them twice.
  useEffect(() => {
    Promise.all([
      supabase.from('payments').select('*').eq('paid', true).gte('paid_at', from).lte('paid_at', to),
      supabase.from('projects').select('id,name,currency')
    ]).then(([p, pr]) => {
      const byId = Object.fromEntries((pr.data || []).map((x) => [x.id, x]));
      setClientPay((p.data || []).map((x) => ({
        id: `pay-${x.id}`, auto: true, project_id: x.project_id, day: x.paid_at, kind: 'income', amount: x.amount,
        currency: byId[x.project_id]?.currency || 'USD', category: 'Клієнти', note: `${byId[x.project_id]?.name || 'Проєкт'}${x.label ? ` // ${x.label}` : ''}`
      })));
    });
  }, [from, to]);

  const all = useMemo(() => [...tx.rows, ...clientPay].sort((a, b) => (a.day < b.day ? 1 : -1)), [tx.rows, clientPay]);
  const shown = all.filter((x) => kind === 'all' || x.kind === kind);

  const sum = (k, cur) => all.filter((x) => x.kind === k && x.currency === cur).reduce((s, x) => s + Number(x.amount), 0);
  const inUSD = sum('income', 'USD'), inUAH = sum('income', 'UAH'), outUSD = sum('expense', 'USD'), outUAH = sum('expense', 'UAH');
  const both = (usd, uah) => (uah ? `${money(usd)} · ${money(uah, 'UAH')}` : money(usd));

  const cats = useMemo(() => {
    const m = {};
    all.filter((x) => x.kind === 'expense').forEach((x) => {
      const k = `${x.category || 'Інше'}|${x.currency}`;
      m[k] = (m[k] || 0) + Number(x.amount);
    });
    const rows = Object.entries(m).map(([k, v]) => ({ cat: k.split('|')[0], cur: k.split('|')[1], v }));
    const max = Math.max(1, ...rows.map((r) => r.v));
    return rows.sort((a, b) => b.v - a.v).map((r) => ({ ...r, w: (r.v / max) * 100 }));
  }, [all]);

  const sources = useMemo(() => {
    const m = {};
    all.filter((x) => x.kind === 'income').forEach((x) => { const k = `${x.category || 'Інше'}|${x.currency}`; m[k] = (m[k] || 0) + Number(x.amount); });
    return Object.entries(m).map(([k, v]) => ({ cat: k.split('|')[0], cur: k.split('|')[1], v })).sort((a, b) => b.v - a.v);
  }, [all]);

  async function save(f) {
    const ok = await tx.save({ ...f, amount: Number(f.amount) || 0, day: f.day || t0 });
    if (ok) setEditing(null);
  }

  return (
    <Shell>
      <Banner crumb="Особисте // Фінанси" title="Фінанси" serif="гроші" />
      <SetupNotice show={tx.needsSetup} />

      <div className="between">
        <MonthNav month={month} onChange={setMonth} />
        <button type="button" className="btn" onClick={() => setEditing({ ...EMPTY, day: month === t0.slice(0, 7) ? t0 : from })}><Icon.plus /> Додати запис</button>
      </div>

      <div className="grid4">
        <Stat label="Дохід" value={both(inUSD, inUAH)} sub="за місяць, включно з оплатами клієнтів" />
        <Stat label="Витрати" value={both(outUSD, outUAH)} />
        <Stat label="Залишок у $" value={money(inUSD - outUSD)} tone={inUSD - outUSD < 0 ? 'red' : 'green'} sub={inUSD - outUSD < 0 ? 'витрати більші за дохід' : 'в плюсі'} />
        <Stat label="Залишок у ₴" value={money(inUAH - outUAH, 'UAH')} tone={inUAH - outUAH < 0 ? 'red' : ''} />
      </div>

      <div className="grid2">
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
          <h2 className="card-title">На що йдуть</h2>
          {cats.map((c) => (
            <div key={c.cat + c.cur} style={{ display: 'grid', gridTemplateColumns: '120px 1fr 90px', gap: 12, alignItems: 'center', fontFamily: 'var(--sans)', fontSize: 12, letterSpacing: '-0.04em' }}>
              <span>{c.cat}</span>
              <div className="bar" style={{ height: 10 }}><span style={{ width: `${c.w}%` }} /></div>
              <span style={{ textAlign: 'right' }}>{money(c.v, c.cur)}</span>
            </div>
          ))}
          {!cats.length ? <div className="empty">Витрат за цей місяць ще немає</div> : null}
        </section>
      </div>

      <section className="card" style={{ paddingTop: 16 }}>
        <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
          <h2 className="card-title">Записи</h2>
          <Pills label="Тип" value={kind} onChange={setKind} items={[['all', 'Усі'], ['income', 'Доходи'], ['expense', 'Витрати']]} />
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Дата</th><th>Тип</th><th>Категорія</th><th>Коментар</th><th style={{ textAlign: 'right' }}>Сума</th></tr></thead>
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
                  <td className={x.kind === 'income' ? 'green' : ''} style={{ textAlign: 'right', fontWeight: 500 }}>{x.kind === 'income' ? '+' : '−'}{money(x.amount, x.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {tx.loaded && !shown.length ? <div className="empty">За цей місяць записів немає</div> : null}
        </div>
      </section>

      {editing ? <TxModal tx={editing} onSave={save} onClose={() => setEditing(null)} onDelete={editing.id ? async () => { if (await tx.remove(editing.id, 'Видалити запис?')) setEditing(null); } : null} /> : null}
    </Shell>
  );
}

function TxModal({ tx, onSave, onClose, onDelete }) {
  const [f, setF] = useState(tx);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const cats = f.kind === 'income' ? IN_CATS : OUT_CATS;
  return (
    <Modal title={tx.id ? 'Запис' : 'Новий запис'} onClose={onClose}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
        <div className="full"><Pills label="Тип" value={f.kind} onChange={(k) => setF({ ...f, kind: k, category: (k === 'income' ? IN_CATS : OUT_CATS)[0] })} items={[['income', 'Дохід'], ['expense', 'Витрата']]} /></div>
        <label>Сума<input className="field" type="number" min="0" step="0.01" required autoFocus value={f.amount} onChange={set('amount')} /></label>
        <label>Валюта<select className="field" value={f.currency} onChange={set('currency')}><option value="USD">$ долари</option><option value="UAH">₴ гривні</option></select></label>
        <label>Категорія<select className="field" value={f.category} onChange={set('category')}>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Дата<input className="field" type="date" value={f.day} onChange={set('day')} /></label>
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
