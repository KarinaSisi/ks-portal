'use client';

import { useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import { Icon } from '@/components/Icons';
import { SetupNotice, Stat, Check, Progress } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useRows } from '@/lib/rows';

export default function CoursePage() {
  const mods = useRows('course_modules', (q) => q.order('sort').order('created_at'));
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState('');

  useEffect(() => {
    supabase.from('settings').select('course_notes').maybeSingle().then(({ data }) => setNotes(data?.course_notes || ''));
  }, []);

  const done = mods.rows.filter((m) => m.done).length;
  const pct = mods.rows.length ? (done / mods.rows.length) * 100 : 0;
  const left = mods.rows.filter((m) => !m.done);

  async function add(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const sort = mods.rows.length ? Math.max(...mods.rows.map((m) => m.sort)) + 1 : 0;
    await mods.add({ title: title.trim(), sort });
    setTitle('');
  }

  async function move(m, dir) {
    const i = mods.rows.findIndex((x) => x.id === m.id);
    const o = mods.rows[i + dir];
    if (!o) return;
    await Promise.all([
      supabase.from('course_modules').update({ sort: o.sort === m.sort ? m.sort + dir : o.sort }).eq('id', m.id),
      supabase.from('course_modules').update({ sort: m.sort }).eq('id', o.id)
    ]);
    mods.load();
  }

  async function saveNotes() {
    const { error } = await supabase.from('settings').upsert({ course_notes: notes });
    setSaved(error ? 'Не вдалося зберегти' : 'Збережено ✓');
    setTimeout(() => setSaved(''), 1500);
  }

  return (
    <Shell>
      <Banner crumb="Робота // Моє навчання" title="Навчання" serif="план" />
      <SetupNotice show={mods.needsSetup} />

      <div className="grid3">
        <Stat label="Готовність курсу" value={`${Math.round(pct)}%`} sub={<Progress pct={pct} />} />
        <Stat label="Зроблено" value={`${done}/${mods.rows.length}`} unit="блоків" />
        <Stat label="Лишилось" value={left.length} unit="блоків" sub={left[0] ? `Далі: ${left[0].title}` : mods.rows.length ? 'Курс готовий' : 'Додай блоки курсу нижче'} tone={!left.length && mods.rows.length ? 'green' : ''} />
      </div>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="card-title">Що треба зробити для курсу</h2>
        <form className="addbar" onSubmit={add}>
          <input className="field" style={{ flex: 1 }} placeholder="+  Модуль, урок, лендинг, домашки, бонуси…" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Новий блок курсу" />
          <button className="btn"><Icon.plus /> Додати</button>
        </form>
        <div>
          {mods.rows.map((m, i) => (
            <div key={m.id} className="list-row" style={{ gridTemplateColumns: '30px 28px minmax(0, 1fr) auto auto 26px' }}>
              <Check on={m.done} onClick={() => mods.patch(m.id, { done: !m.done })} label={m.done ? `Повернути: ${m.title}` : `Готово: ${m.title}`} />
              <span className="mono-label">{String(i + 1).padStart(2, '0')}</span>
              <input className="inline-input" style={{ fontSize: 13, textDecoration: m.done ? 'line-through' : 'none', color: m.done ? 'var(--gray)' : 'var(--white)' }}
                defaultValue={m.title} aria-label="Назва блоку" onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== m.title) mods.patch(m.id, { title: v }); }} />
              <button type="button" className="icon-btn" aria-label="Вище" disabled={i === 0} onClick={() => move(m, -1)} style={{ transform: 'rotate(90deg)' }}><Icon.chevronL /></button>
              <button type="button" className="icon-btn" aria-label="Нижче" disabled={i === mods.rows.length - 1} onClick={() => move(m, 1)} style={{ transform: 'rotate(90deg)' }}><Icon.chevronR /></button>
              <button type="button" className="icon-btn" aria-label={`Видалити: ${m.title}`} onClick={() => mods.remove(m.id)}><Icon.close /></button>
            </div>
          ))}
          {mods.loaded && !mods.rows.length ? <div className="empty">Розпиши курс на блоки — відсоток готовності порахується сам</div> : null}
        </div>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="card-title">Нотатки по курсу</h2>
        <textarea className="field" rows={8} placeholder="Ідеї, структура, ціни, що продавати, кому…" value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="Нотатки по курсу" />
        <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={saveNotes}>{saved || '+ Зберегти нотатки'}</button>
      </section>
    </Shell>
  );
}
