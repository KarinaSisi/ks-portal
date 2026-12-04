'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import PhotoPicker from '@/components/PhotoPicker';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import Agreements from '@/components/Agreements';
import Modal from '@/components/Modal';
import TaskRow from '@/components/TaskRow';
import { Icon } from '@/components/Icons';
import { supabase } from '@/lib/supabase';
import { money } from '@/lib/money';
import { today, dm, dmy } from '@/lib/dates';

export default function ClientPage() {
  const { id } = useParams();
  const router = useRouter();
  const [p, setP] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [payments, setPayments] = useState([]);
  const [editSums, setEditSums] = useState(false);
  const [calls, setCalls] = useState([]);
  const [docs, setDocs] = useState([]);
  const [tab, setTab] = useState('notes');
  const [showHistory, setShowHistory] = useState(false);
  const [modal, setModal] = useState('');
  const [draft, setDraft] = useState({ title: '', due: '' });
  const [notes, setNotes] = useState({ agreements: '', notes: '' });
  const [saved, setSaved] = useState(false);
  const [openCall, setOpenCall] = useState('');

  const load = useCallback(async () => {
    const [pr, t, pay, c, d] = await Promise.all([
      supabase.from('projects').select('*').eq('id', id).maybeSingle(),
      supabase.from('project_tasks').select('*').eq('project_id', id).order('created_at'),
      supabase.from('payments').select('*').eq('project_id', id).order('due', { ascending: true, nullsFirst: false }),
      supabase.from('project_calls').select('*').eq('project_id', id).order('call_date', { ascending: false }),
      supabase.from('project_docs').select('*').eq('project_id', id).order('created_at')
    ]);
    if (!pr.data) return router.replace('/clients');
    setP(pr.data);
    setNotes({ agreements: pr.data.agreements || '', notes: pr.data.notes || '' });
    setTasks(t.data || []);
    setPayments(pay.data || []);
    setCalls(c.data || []);
    setDocs(d.data || []);
  }, [id, router]);

  useEffect(() => { load(); }, [load]);

  if (!p) return <Shell><div className="loading">Завантаження…</div></Shell>;

  const done = tasks.filter((t) => t.done).length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const paid = payments.filter((x) => x.paid).reduce((s, x) => s + Number(x.amount), 0);
  const planned = payments.reduce((s, x) => s + Number(x.amount), 0);
  const total = Number(p.total || 0) || planned; // no total set yet → use the sum of all payments
  const nextDue = payments.find((x) => !x.paid);
  const expected = Math.max(total - paid, 0);
  const sorted = [...tasks].sort((a, b) => Number(a.done) - Number(b.done) || (a.due || '9999').localeCompare(b.due || '9999'));

  // Typing the paid total: the difference is recorded as a paid payment, so history stays correct.
  async function setPaidTotal(v) {
    const diff = Math.round((v - paid) * 100) / 100;
    if (!diff) return;
    if (diff < 0) { alert('Щоб зменшити суму — відкрий «Історію» і зніми галочку або видали зайвий платіж.'); return; }
    const { data, error } = await supabase.from('payments').insert({ project_id: p.id, amount: diff, label: paid ? 'Оплата' : 'Передоплата', paid: true, paid_at: today() }).select().single();
    if (error) return alert(error.message);
    setPayments([...payments, data]);
  }

  async function patchProject(patch) {
    setP({ ...p, ...patch });
    await supabase.from('projects').update(patch).eq('id', id);
  }

  async function addTask(e) {
    e.preventDefault();
    if (!draft.title.trim()) return;
    const { data } = await supabase.from('project_tasks').insert({ project_id: id, title: draft.title.trim(), due: draft.due || null }).select().single();
    if (data) setTasks([...tasks, data]);
    setDraft({ title: '', due: '' });
  }

  async function updateTask(tid, patch) {
    setTasks((ts) => ts.map((t) => (t.id === tid ? { ...t, ...patch } : t)));
    await supabase.from('project_tasks').update(patch).eq('id', tid);
  }

  async function deleteTask(tid) {
    setTasks((ts) => ts.filter((t) => t.id !== tid));
    await supabase.from('project_tasks').delete().eq('id', tid);
  }

  async function addFeature() {
    const f = prompt('Що входить у сайт? (напр. «Полиця кейсів з 3D»)');
    if (f) patchProject({ features: [...(p.features || []), f] });
  }

  function removeFeature(i) {
    if (confirm('Прибрати цей пункт?')) patchProject({ features: p.features.filter((_, j) => j !== i) });
  }

  async function saveNotes() {
    await patchProject({ notes: notes.notes });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  async function togglePaid(x) {
    const patch = { paid: !x.paid, paid_at: !x.paid ? today() : null };
    setPayments((ps) => ps.map((y) => (y.id === x.id ? { ...y, ...patch } : y)));
    await supabase.from('payments').update(patch).eq('id', x.id);
  }

  async function removeRow(table, rid, setter, list) {
    if (!confirm('Видалити?')) return;
    setter(list.filter((r) => r.id !== rid));
    await supabase.from(table).delete().eq('id', rid);
  }

  async function insertRow(table, row, setter, list) {
    const { data, error } = await supabase.from(table).insert({ ...row, project_id: id }).select().single();
    if (error) return alert(error.message);
    setter([...list, data]);
    setModal('');
  }

  async function toggleArchive() {
    const archived = !p.archived;
    await patchProject({ archived, archived_at: archived ? today() : null });
    if (archived) router.push('/clients');
  }


  return (
    <Shell>
      <Banner crumb="Робота // Клієнти" title="Сайти" serif={p.name} photo={p.cover_url || undefined} />

      <div className="row" style={{ justifyContent: 'flex-end', gap: 14 }}>
        <button type="button" className="btn link" onClick={() => setModal('project')}>Редагувати проєкт</button>
        <button type="button" className="btn link" onClick={toggleArchive}>{p.archived ? 'Повернути з архіву' : 'Здати й перенести в архів'}</button>
      </div>

      <div className="grid2" style={{ gridTemplateColumns: 'minmax(0, 2.7fr) minmax(0, 1fr)' }}>
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="between">
            <span style={{ fontFamily: 'var(--sans)', fontSize: 12, letterSpacing: '-0.05em' }}>Сайт // готовність</span>
            <span className="mono-label">Зроблено: {done} &nbsp; Лишилось: {tasks.length - done}</span>
          </div>
          <div className="row" style={{ gap: 18 }}>
            <span style={{ fontFamily: 'var(--sans)', fontWeight: 500, fontSize: 40, letterSpacing: '-0.05em', lineHeight: 1 }}>{pct}%</span>
            <div className="bar" style={{ flex: 1, height: 10 }}><span style={{ width: `${pct}%` }} /></div>
          </div>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            {(p.features || []).map((f, i) => (
              <button key={i} type="button" className="chip" style={{ border: 0 }} title="Натисни, щоб прибрати" onClick={() => removeFeature(i)}>+ {f}</button>
            ))}
            <button type="button" className="chip" style={{ border: '1px dashed var(--line)', background: 'none' }} onClick={addFeature}>+ додати пункт</button>
          </div>
        </section>

        <section className="card handles" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="between">
            <span style={{ fontFamily: 'var(--sans)', fontSize: 12, letterSpacing: '-0.05em' }}>Оплата</span>
            <span className="row" style={{ gap: 10 }}>
              <button type="button" className="btn link" style={{ fontSize: 10.5 }} onClick={() => setEditSums((v) => !v)} aria-expanded={editSums}>{editSums ? 'Готово' : 'Змінити суми'}</button>
              <span className="mono-label">[ {p.currency} ]</span>
            </span>
          </div>
          <div className="row" style={{ alignItems: 'baseline', gap: 6 }}>
            <span style={{ fontFamily: 'var(--sans)', fontWeight: 500, fontSize: 32, letterSpacing: '-0.05em', lineHeight: 1 }}>{money(paid, p.currency)}</span>
            <span className="muted" style={{ fontSize: 11 }}>/ {money(total, p.currency)}</span>
          </div>
          <div className="bar" style={{ height: 3 }}><span style={{ width: `${total ? Math.min((paid / total) * 100, 100) : 0}%` }} /></div>
          {editSums ? <div className="grid2" style={{ gap: 8 }}>
            <label className="lbl">Вся сума
              <input className="field" type="number" min="0" key={`t-${p.total}`} defaultValue={p.total || ''} placeholder="напр. 800"
                onBlur={(e) => { const v = Number(e.target.value) || 0; if (v !== Number(p.total || 0)) patchProject({ total: v }); }}
                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
            </label>
            <label className="lbl">Вже оплатили
              <input className="field" type="number" min="0" key={`p-${paid}`} defaultValue={paid || ''} placeholder="0"
                onBlur={(e) => setPaidTotal(Number(e.target.value) || 0)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.currentTarget.blur(); setEditSums(false); } }} />
            </label>
          </div> : null}
          <div className="between" style={{ fontSize: 10 }}>
            <span className="muted">Очікується</span>
            <span className={nextDue?.due && nextDue.due < today() ? 'red' : ''}>{money(expected, p.currency)}{nextDue?.due ? ` // до ${dm(nextDue.due)}` : ''}</span>
          </div>
          <div className="row">
            <button type="button" className="btn" onClick={() => setModal('payment')}><Icon.plus /> Платіж</button>
            <button type="button" className="btn ghost" onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory}>Історія</button>
          </div>
          {showHistory ? (
            <div>
              {payments.map((x) => (
                <div key={x.id} className="list-row" style={{ gridTemplateColumns: '30px minmax(0,1fr) auto 26px', minHeight: 40, fontSize: 11 }}>
                  <button type="button" className="check-hit" onClick={() => togglePaid(x)} aria-label={x.paid ? 'Позначити неоплаченим' : 'Позначити оплаченим'}>
                    <span className={`check${x.paid ? ' on' : ''}`}>{x.paid ? '✓' : ''}</span>
                  </button>
                  <span>{x.label} <span className="muted">{x.paid ? dm(x.paid_at) : x.due ? `до ${dm(x.due)}` : ''}</span></span>
                  <span>{money(x.amount, p.currency)}</span>
                  <button type="button" className="icon-btn" aria-label="Видалити платіж" onClick={() => removeRow('payments', x.id, setPayments, payments)}><Icon.close /></button>
                </div>
              ))}
              {!payments.length ? <div className="empty" style={{ padding: 12 }}>Платежів ще немає</div> : null}
            </div>
          ) : null}
        </section>
      </div>

      <div className="grid2" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', alignItems: 'start' }}>
        <section className="card">
          <form onSubmit={addTask} className="row" style={{ background: 'var(--field)', padding: 4, borderRadius: 2, gap: 4 }}>
            <input className="field" style={{ flex: 1, background: 'none' }} placeholder="+  Додати задачу…" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} aria-label="Нова задача" />
            <input type="date" className="date" value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} aria-label="Дедлайн нової задачі" />
            <button className="btn">Додати</button>
          </form>
          <h2 className="card-title" style={{ margin: '18px 0 6px' }}>Що лишилось зробити:</h2>
          {sorted.map((t) => (
            <TaskRow key={t.id} task={t}
              onToggle={() => updateTask(t.id, { done: !t.done })}
              onDate={(due) => updateTask(t.id, { due })}
              onDelete={() => deleteTask(t.id)} />
          ))}
          {!tasks.length ? <div className="empty">Додай першу задачу по проєкту</div> : null}
        </section>

        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'notes'} className={tab === 'notes' ? 'on' : ''} onClick={() => setTab('notes')}>Нотатки</button>
            <button type="button" role="tab" aria-selected={tab === 'calls'} className={tab === 'calls' ? 'on' : ''} onClick={() => setTab('calls')}>Дзвінки<sup>{calls.length}</sup></button>
            <button type="button" role="tab" aria-selected={tab === 'docs'} className={tab === 'docs' ? 'on' : ''} onClick={() => setTab('docs')}>Документи<sup>{docs.length}</sup></button>
          </div>

          {tab === 'notes' ? (
            <>
              <Agreements value={notes.agreements} onSave={(v) => { setNotes((n) => ({ ...n, agreements: v })); patchProject({ agreements: v }); }} />
              <label className="lbl">Нотатки
                <textarea className="field" rows={6} value={notes.notes} onChange={(e) => setNotes({ ...notes, notes: e.target.value })} />
              </label>
              <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={saveNotes}>{saved ? 'Збережено ✓' : '+ Зберегти нотатки'}</button>
            </>
          ) : null}

          {tab === 'calls' ? (
            <div>
              {calls.map((c) => (
                <div key={c.id} style={{ borderTop: '1px solid var(--line)' }}>
                  <button type="button" onClick={() => setOpenCall(openCall === c.id ? '' : c.id)} aria-expanded={openCall === c.id}
                    style={{ width: '100%', display: 'grid', gridTemplateColumns: '44px minmax(0,1fr) auto 14px', gap: 10, alignItems: 'center', minHeight: 46, background: 'none', border: 0, padding: 0, textAlign: 'left' }}>
                    <span className="muted">{dm(c.call_date)}</span>
                    <span style={{ fontSize: 12.5 }}>{c.title}</span>
                    <span className="muted">{c.duration}</span>
                    <Icon.chevronD />
                  </button>
                  {openCall === c.id ? (
                    <div style={{ padding: '0 0 14px 54px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {c.summary ? <p style={{ margin: 0, whiteSpace: 'pre-line', lineHeight: 1.5 }}>{c.summary}</p> : <p className="muted" style={{ margin: 0 }}>Підсумків не записано</p>}
                      <div className="row">
                        {c.url ? <a href={c.url} target="_blank" rel="noreferrer" className="row" style={{ gap: 6 }}><Icon.play /> Відкрити запис</a> : null}
                        <button type="button" className="btn link" onClick={() => removeRow('project_calls', c.id, setCalls, calls)}>Видалити</button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ))}
              {!calls.length ? <div className="empty">Записів дзвінків ще немає</div> : null}
              <button type="button" className="btn" style={{ marginTop: 12 }} onClick={() => setModal('call')}><Icon.plus /> Додати запис</button>
            </div>
          ) : null}

          {tab === 'docs' ? (
            <div>
              {docs.map((d) => (
                <div key={d.id} className="list-row" style={{ gridTemplateColumns: '40px minmax(0,1fr) auto 26px', minHeight: 48 }}>
                  <span className="tag" style={{ justifyContent: 'center' }}>{(d.kind || 'link').slice(0, 4)}</span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 12.5 }}>{d.title}</span>
                    {d.meta ? <span className="muted" style={{ fontSize: 10.5 }}>{d.meta}</span> : null}
                  </span>
                  {d.url ? <a href={d.url} target="_blank" rel="noreferrer" aria-label={`Відкрити ${d.title}`} className="icon-btn"><Icon.link /></a> : <span />}
                  <button type="button" className="icon-btn" aria-label={`Видалити ${d.title}`} onClick={() => removeRow('project_docs', d.id, setDocs, docs)}><Icon.close /></button>
                </div>
              ))}
              {!docs.length ? <div className="empty">Документів ще немає</div> : null}
              <button type="button" className="btn" style={{ marginTop: 12 }} onClick={() => setModal('doc')}><Icon.plus /> Документ / посилання</button>
            </div>
          ) : null}
        </section>
      </div>

      {modal === 'payment' ? (
        <FormModal title="Новий платіж" onClose={() => setModal('')}
          fields={[
            { k: 'amount', label: `Сума (${p.currency})`, type: 'number', required: true },
            { k: 'label', label: 'Назва', placeholder: 'Передоплата / Залишок' },
            { k: 'due', label: 'Очікується до', type: 'date' },
            { k: 'paid', label: 'Вже оплачено', type: 'checkbox' }
          ]}
          onSave={(v) => insertRow('payments', { amount: Number(v.amount), label: v.label || 'Платіж', due: v.due || null, paid: !!v.paid, paid_at: v.paid ? today() : null }, setPayments, payments)} />
      ) : null}
      {modal === 'call' ? (
        <FormModal title="Запис дзвінка" onClose={() => setModal('')}
          fields={[
            { k: 'call_date', label: 'Дата', type: 'date', required: true, def: today() },
            { k: 'title', label: 'Тема', required: true, placeholder: 'Правки головної' },
            { k: 'duration', label: 'Тривалість', placeholder: '40 хв' },
            { k: 'url', label: 'Посилання на запис', type: 'url', placeholder: 'read.ai / Zoom / Drive' },
            { k: 'summary', label: 'Підсумки й домовленості', type: 'textarea' }
          ]}
          onSave={(v) => insertRow('project_calls', { ...v, url: v.url || null }, setCalls, calls)} />
      ) : null}
      {modal === 'doc' ? (
        <FormModal title="Документ / посилання" onClose={() => setModal('')}
          fields={[
            { k: 'title', label: 'Назва', required: true, placeholder: 'Бриф, Договір, ТЗ, Figma…' },
            { k: 'kind', label: 'Тип', placeholder: 'DOC / PDF / FIG' },
            { k: 'url', label: 'Посилання', type: 'url' },
            { k: 'meta', label: 'Примітка', placeholder: 'напр. підписано 16.11' }
          ]}
          onSave={(v) => insertRow('project_docs', { ...v, url: v.url || null }, setDocs, docs)} />
      ) : null}
      {modal === 'project' ? (
        <FormModal title="Проєкт" onClose={() => setModal('')}
          fields={[
            { k: 'name', label: 'Назва', required: true, def: p.name },
            { k: 'site_type', label: 'Тип сайту', def: p.site_type || '', placeholder: 'Лендинг / Багатосторінковий' },
            { k: 'total', label: 'Сума за проєкт', type: 'number', def: p.total },
            { k: 'currency', label: 'Валюта', type: 'select', options: ['USD', 'UAH'], def: p.currency },
            { k: 'due', label: 'Здача', type: 'date', def: p.due || '' },
            { k: 'cover_url', label: 'Обкладинка', type: 'photo', def: p.cover_url || '' }
          ]}
          onSave={async (v) => { await patchProject({ ...v, total: Number(v.total) || 0, due: v.due || null, cover_url: v.cover_url || null }); setModal(''); }} />
      ) : null}

      {p.due ? <p className="muted" style={{ textAlign: 'right', margin: 0 }}>Здача проєкту: {dmy(p.due)}</p> : null}
    </Shell>
  );
}

function FormModal({ title, fields, onSave, onClose }) {
  const [v, setV] = useState(Object.fromEntries(fields.map((f) => [f.k, f.def ?? (f.type === 'checkbox' ? false : '')])));
  return (
    <Modal title={title} onClose={onClose}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(v); }}>
        {fields.map((f) => f.type === 'photo' ? (
          <PhotoPicker key={f.k} label={f.label} value={v[f.k]} onChange={(url) => setV((x) => ({ ...x, [f.k]: url }))} />
        ) : (
          <label key={f.k} className={f.type === 'textarea' || f.type === 'url' ? 'full' : ''} style={f.type === 'checkbox' ? { flexDirection: 'row', alignItems: 'center', gap: 8 } : undefined}>
            {f.type === 'checkbox' ? <input type="checkbox" checked={!!v[f.k]} onChange={(e) => setV({ ...v, [f.k]: e.target.checked })} /> : null}
            {f.label}
            {f.type === 'textarea' ? (
              <textarea className="field" rows={5} value={v[f.k]} onChange={(e) => setV({ ...v, [f.k]: e.target.value })} />
            ) : f.type === 'select' ? (
              <select className="field" value={v[f.k]} onChange={(e) => setV({ ...v, [f.k]: e.target.value })}>{f.options.map((o) => <option key={o}>{o}</option>)}</select>
            ) : f.type === 'checkbox' ? null : (
              <input className="field" type={f.type || 'text'} required={f.required} placeholder={f.placeholder} value={v[f.k]} onChange={(e) => setV({ ...v, [f.k]: e.target.value })} />
            )}
          </label>
        ))}
        <div className="full" style={{ textAlign: 'right' }}><button className="btn" style={{ height: 32 }}>Зберегти</button></div>
      </form>
    </Modal>
  );
}
