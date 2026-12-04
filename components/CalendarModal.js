'use client';

import { useEffect, useState } from 'react';
import Modal from './Modal';
import { supabase } from '@/lib/supabase';

// Gives you the secret subscription link for the iPhone / Mac calendar.
export default function CalendarModal({ onClose }) {
  const [token, setToken] = useState('');
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);

  async function load() {
    let { data, error } = await supabase.from('calendar_feeds').select('token').maybeSingle();
    if (!error && !data) ({ data, error } = await supabase.from('calendar_feeds').insert({}).select('token').single());
    if (error) setErr(/calendar_feeds|schema cache|does not exist/i.test(error.message) ? 'Спершу запусти supabase/schema-v7-calendar.sql у Supabase, потім відкрий це вікно ще раз.' : error.message);
    else setToken(data.token);
  }
  useEffect(() => { load(); }, []);

  async function regenerate() {
    if (!confirm('Створити нове посилання? Старе перестане працювати — у календарі доведеться підписатися заново.')) return;
    await supabase.from('calendar_feeds').delete().neq('token', '');
    setToken('');
    load();
  }

  const host = typeof window !== 'undefined' ? window.location.host : 'ks-portal-phi.vercel.app';
  const https = token ? `https://${host}/api/calendar/${token}.ics` : '';
  const webcal = https.replace(/^https:/, 'webcal:');

  return (
    <Modal title="Календар iPhone / Mac" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 12 }}>
        <p className="muted2" style={{ margin: 0 }}>
          У календар потраплять: задачі з «Сьогодні» (з часом — як події, з нагадуванням за 15 хв), дедлайни і здачі проєктів, очікувані оплати, публікації, кому написати з лідгену, списання підписок, кроки цілі, кінець навчання учениць. Календар сам оновлюється приблизно раз на годину.
        </p>
        {err ? <p className="red" style={{ margin: 0 }}>{err}</p> : null}
        {token ? (
          <>
            <a className="btn" href={webcal} style={{ alignSelf: 'flex-start' }}>Підписатися на цьому пристрої</a>
            <div className="addbar">
              <input className="field" style={{ flex: 1, fontSize: 11 }} readOnly value={https} aria-label="Посилання на календар" onFocus={(e) => e.target.select()} />
              <button type="button" className="btn ghost" onClick={async () => { try { await navigator.clipboard.writeText(https); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} }}>{copied ? 'Скопійовано ✓' : 'Скопіювати'}</button>
            </div>
            <div className="muted2" style={{ lineHeight: 1.7 }}>
              <b style={{ color: 'var(--white)' }}>На iPhone вручну:</b> Налаштування → Календар → Облікові записи → Додати обліковий запис → Інше → Додати календар-підписку → встав посилання → Далі → Зберегти.<br />
              <b style={{ color: 'var(--white)' }}>На Mac:</b> Календар → Файл → Нова підписка на календар → встав посилання → у «Автооновлення» обери «Щогодини» → Зберегти. Якщо в «Розташування» обрати iCloud — підписка з’явиться і на iPhone.
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 10.5 }}>Посилання секретне: хто його знає, бачить твої задачі. Не пересилай його нікому. Якщо випадково поділилась —</p>
            <button type="button" className="btn link" style={{ alignSelf: 'flex-start' }} onClick={regenerate}>створи нове посилання</button>
          </>
        ) : !err ? <p className="muted">Готую посилання…</p> : null}
      </div>
    </Modal>
  );
}
