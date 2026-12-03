'use client';

import { Icon } from './Icons';
import { monthName, parse, toISO } from '@/lib/dates';

// Shown when a section's table hasn't been created yet in Supabase.
export function SetupNotice({ show }) {
  if (!show) return null;
  return (
    <div className="card" style={{ borderColor: 'var(--red)' }}>
      <p className="card-title" style={{ fontSize: 13 }}>Цей розділ ще не підключений до бази</p>
      <p className="muted2" style={{ margin: '6px 0 0', fontSize: 12 }}>
        Відкрий у GitHub файл <b>supabase/schema-v2.sql</b>, скопіюй його і запусти в Supabase → SQL Editor → Run. Потім онови сторінку.
      </p>
    </div>
  );
}

export function Stat({ label, value, unit, sub, tone }) {
  return (
    <div className="stat">
      <span className="mono-label">[ {label} ]</span>
      <span className="big">{value}{unit ? <small>{unit}</small> : null}</span>
      {sub ? <span className={`sub${tone ? ` ${tone}` : ''}`}>{sub}</span> : null}
    </div>
  );
}

// Rounded pill filter, same look as the stage filter in «Банк ідей».
export function Pills({ items, value, onChange, label }) {
  return (
    <div className="pills" role="tablist" aria-label={label}>
      {items.map(([v, l]) => (
        <button key={v} type="button" role="tab" aria-selected={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

export function shiftMonth(month, n) {
  const d = parse(`${month}-01`);
  d.setMonth(d.getMonth() + n);
  return toISO(d).slice(0, 7);
}

export function MonthNav({ month, onChange }) {
  return (
    <div className="row">
      <button type="button" className="icon-btn" aria-label="Попередній місяць" onClick={() => onChange(shiftMonth(month, -1))}><Icon.chevronL /></button>
      <span className="mono-label" style={{ minWidth: 92, textAlign: 'center' }}>{monthName(`${month}-01`)} {month.slice(0, 4)}</span>
      <button type="button" className="icon-btn" aria-label="Наступний місяць" onClick={() => onChange(shiftMonth(month, 1))}><Icon.chevronR /></button>
    </div>
  );
}

export function Check({ on, onClick, label }) {
  return (
    <button type="button" className="check-hit" onClick={onClick} aria-label={label} aria-pressed={!!on}>
      <span className={`check${on ? ' on' : ''}`}>{on ? '✓' : ''}</span>
    </button>
  );
}

export function Progress({ pct }) {
  const p = Math.max(0, Math.min(100, pct || 0));
  return <div className="bar" role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${p}%` }} /></div>;
}
