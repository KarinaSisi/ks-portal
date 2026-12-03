'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import Modal from '@/components/Modal';
import PostModal, { cleanPost } from '@/components/PostModal';
import { Icon } from '@/components/Icons';
import { SetupNotice, Stat, Pills } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useRows, toForm } from '@/lib/rows';
import { today, dm, addDays } from '@/lib/dates';

const EMPTY = { day: '', followers: '', reach: '', views: '', profile_visits: '', leads: '', note: '' };
const n = (v) => Number(v || 0);
const fmt = (v) => (v == null || v === '' ? '—' : Number(v).toLocaleString('uk-UA'));
const delta = (a, b) => (a == null || b == null ? null : Number(a) - Number(b));

export default function IgStatsPage() {
  const t0 = today();
  const snaps = useRows('ig_stats', (q) => q.order('day', { ascending: true }));
  const posts = useRows('content_items', (q) => q.eq('platform', 'instagram').eq('stage', 'published').order('publish_date', { ascending: false }));
  const [leads, setLeads] = useState([]);
  const [editing, setEditing] = useState(null);
  const [post, setPost] = useState(null);
  const [by, setBy] = useState('rubric');

  useEffect(() => {
    supabase.from('leads').select('*').eq('channel', 'Instagram').order('contact_date', { ascending: false }).then(({ data }) => setLeads(data || []));
  }, []);

  const last = snaps.rows[snaps.rows.length - 1];
  const prev = snaps.rows[snaps.rows.length - 2];
  const monthLeads = leads.filter((l) => (l.contact_date || '').slice(0, 7) === t0.slice(0, 7));
  const paidLeads = leads.filter((l) => l.status === 'Оплата').length;
  const sign = (d) => (d == null ? '' : `${d >= 0 ? '+' : ''}${d.toLocaleString('uk-UA')} з ${dm(prev.day)}`);

  const chart = snaps.rows.slice(-12);
  const maxF = Math.max(1, ...chart.map((s) => n(s.followers)));
  const minF = Math.min(...chart.map((s) => n(s.followers)));

  const top = useMemo(() => [...posts.rows].filter((p) => p.hit || p.views != null)
    .sort((a, b) => (b.hit - a.hit) || n(b.views) - n(a.views)).slice(0, 8), [posts.rows]);
  const groups = useMemo(() => {
    const m = {};
    posts.rows.filter((p) => p.views != null).forEach((p) => {
      const k = (by === 'rubric' ? p.rubric : p.format) || 'Інше';
      m[k] = m[k] || { v: 0, s: 0, f: 0, c: 0 };
      m[k].v += n(p.views); m[k].s += n(p.saves); m[k].f += n(p.new_followers); m[k].c += 1;
    });
    const rows = Object.entries(m).map(([k, x]) => ({ k, views: Math.round(x.v / x.c), saves: Math.round(x.s / x.c), fol: Math.round(x.f / x.c), c: x.c }));
    const max = Math.max(1, ...rows.map((r) => r.views));
    return rows.sort((a, b) => b.views - a.views).map((r) => ({ ...r, w: (r.views / max) * 100 }));
  }, [posts.rows, by]);

  async function saveSnap(f) {
    const num = (v) => (v === '' ? null : Number(v));
    const ok = await snaps.save({ ...f, day: f.day || t0, followers: num(f.followers), reach: num(f.reach), views: num(f.views), profile_visits: num(f.profile_visits), leads: num(f.leads) });
    if (ok) setEditing(null);
  }

  async function savePost(f) {
    const { error } = await supabase.from('content_items').update(cleanPost(f)).eq('id', f.id);
    if (error) return alert(error.message);
    setPost(null);
    posts.load();
  }

  return (
    <Shell>
      <Banner crumb="Особисте // Інстаграм // Статистика" title="Статистика" serif="inst" />
      <SetupNotice show={snaps.needsSetup} />

      <div className="between">
        <span className="mono-label">[ {last ? `Останній знімок: ${dm(last.day)}` : 'Знімків ще немає'} — цифри з Instagram → Професійна панель ]</span>
        <button type="button" className="btn" onClick={() => setEditing({ ...EMPTY, day: t0, followers: last?.followers ?? '' })}><Icon.plus /> Внести цифри</button>
      </div>

      <div className="grid4">
        <Stat label="Підписники" value={fmt(last?.followers)} sub={sign(delta(last?.followers, prev?.followers))} tone={delta(last?.followers, prev?.followers) < 0 ? 'red' : 'green'} />
        <Stat label="Охоплення" value={fmt(last?.reach)} sub={sign(delta(last?.reach, prev?.reach))} />
        <Stat label="Перегляди" value={fmt(last?.views)} sub={sign(delta(last?.views, prev?.views))} />
        <Stat label="Заявки з Instagram" value={monthLeads.length} unit="цього місяця" sub={`${leads.length} усього // ${paidLeads} оплатили`} />
      </div>

      <section className="card">
        <h2 className="card-title" style={{ marginBottom: 14 }}>Ріст підписників</h2>
        {chart.length > 1 ? (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${chart.length}, minmax(0, 1fr))`, gap: 6, alignItems: 'end', height: 160 }} role="img" aria-label="Підписники по знімках">
            {chart.map((s) => {
              const h = maxF === minF ? 60 : 20 + ((n(s.followers) - minF) / (maxF - minF)) * 80;
              return (
                <button key={s.id} type="button" onClick={() => setEditing(toForm(s, EMPTY))} title={`${dm(s.day)}: ${fmt(s.followers)}`}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, background: 'none', border: 0, padding: 0, height: '100%', justifyContent: 'flex-end', color: 'var(--white)' }}>
                  <span style={{ fontSize: 9 }} className="muted">{fmt(s.followers)}</span>
                  <span style={{ width: '100%', height: `${h}%`, background: s.id === last?.id ? 'var(--white)' : 'var(--gray)', borderRadius: 1 }} />
                  <span className="mono-label">{dm(s.day)}</span>
                </button>
              );
            })}
          </div>
        ) : <div className="empty">Внось цифри раз на тиждень — тут з’явиться графік росту</div>}
      </section>

      <div className="grid2" style={{ gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)' }}>
        <section className="card">
          <h2 className="card-title" style={{ marginBottom: 6 }}>Що заходить</h2>
          {top.map((p) => (
            <button key={p.id} type="button" onClick={() => setPost(p)} className="list-row" style={{ gridTemplateColumns: 'minmax(0, 1fr) auto auto', width: '100%', background: 'none', border: 0, borderTop: '1px solid var(--line)', color: 'var(--white)', textAlign: 'left', padding: 0 }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                <span style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.hit ? '★ ' : ''}{p.title}</span>
                <span className="muted" style={{ fontSize: 10.5 }}>{dm(p.publish_date)} // {p.format} // {(p.rubric || '').toLowerCase()}</span>
              </span>
              <span className="mono-label">{fmt(p.views)} перегл. // {fmt(p.saves)} збер.</span>
              <span className="tag">+{n(p.new_followers)} підп.</span>
            </button>
          ))}
          {posts.loaded && !top.length ? <div className="empty">Відкрий опублікований пост у контент-плані й внеси результати — тут з’являться найкращі</div> : null}
        </section>

        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="between">
            <h2 className="card-title">Середні перегляди</h2>
            <Pills label="Групувати" value={by} onChange={setBy} items={[['rubric', 'Рубрики'], ['format', 'Формати']]} />
          </div>
          {groups.map((g) => (
            <div key={g.k} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 64px', gap: 12, alignItems: 'center', fontFamily: 'var(--sans)', fontSize: 12, letterSpacing: '-0.04em' }}>
              <span>{g.k}</span>
              <div className="bar" style={{ height: 10 }}><span style={{ width: `${g.w}%` }} /></div>
              <span style={{ textAlign: 'right' }}>{fmt(g.views)}</span>
            </div>
          ))}
          {!groups.length ? <div className="empty">Поки немає постів з цифрами</div> : null}
        </section>
      </div>

      <section className="card">
        <div className="between" style={{ marginBottom: 6 }}>
          <h2 className="card-title">Заявки з Instagram</h2>
          <Link href="/lidgen" className="btn link">Усі ліди →</Link>
        </div>
        {leads.slice(0, 10).map((l) => (
          <div key={l.id} className="list-row" style={{ gridTemplateColumns: '60px minmax(0, 1fr) auto auto' }}>
            <span className="mono-label">{dm(l.contact_date)}</span>
            <span style={{ fontSize: 13 }}>{l.client}{l.niche ? <span className="muted"> // {l.niche}</span> : null}</span>
            <span className="muted" style={{ fontSize: 11 }}>{l.budget || ''}</span>
            <span className="tag">{l.status}</span>
          </div>
        ))}
        {!leads.length ? <div className="empty">Ліди з каналом «Instagram» у «Лідгені» з’являться тут</div> : null}
      </section>

      <section className="card">
        <h2 className="card-title" style={{ marginBottom: 6 }}>Усі знімки</h2>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Дата</th><th>Підписники</th><th>Охоплення</th><th>Перегляди</th><th>Візити профілю</th><th>Заявки</th><th>Нотатка</th></tr></thead>
            <tbody>
              {[...snaps.rows].reverse().map((s) => (
                <tr key={s.id} className="clickable" onClick={() => setEditing(toForm(s, EMPTY))}>
                  <td>{dm(s.day)}</td><td>{fmt(s.followers)}</td><td>{fmt(s.reach)}</td><td>{fmt(s.views)}</td><td>{fmt(s.profile_visits)}</td><td>{fmt(s.leads)}</td>
                  <td style={{ textTransform: 'none' }}>{s.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {snaps.loaded && !snaps.rows.length ? <div className="empty">Знімків ще немає</div> : null}
        </div>
      </section>

      {editing ? (
        <Modal title={editing.id ? `Знімок ${dm(editing.day)}` : 'Цифри з Instagram'} onClose={() => setEditing(null)}>
          <SnapForm s={editing} onSave={saveSnap} onDelete={editing.id ? async () => { if (await snaps.remove(editing.id)) setEditing(null); } : null} since={prev ? addDays(prev.day, 0) : null} />
        </Modal>
      ) : null}
      {post ? <PostModal post={post} onSave={savePost} onClose={() => setPost(null)} /> : null}
    </Shell>
  );
}

function SnapForm({ s, onSave, onDelete }) {
  const [f, setF] = useState(s);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
      <label>Дата<input className="field" type="date" value={f.day} onChange={set('day')} /></label>
      <label>Підписники<input className="field" type="number" min="0" value={f.followers} onChange={set('followers')} /></label>
      <label>Охоплення (за 7 днів)<input className="field" type="number" min="0" value={f.reach} onChange={set('reach')} /></label>
      <label>Перегляди (за 7 днів)<input className="field" type="number" min="0" value={f.views} onChange={set('views')} /></label>
      <label>Візити профілю<input className="field" type="number" min="0" value={f.profile_visits} onChange={set('profile_visits')} /></label>
      <label>Заявки в директ<input className="field" type="number" min="0" value={f.leads} onChange={set('leads')} /></label>
      <label className="full">Нотатка<input className="field" placeholder="Напр. завірусився рілс про…" value={f.note} onChange={set('note')} /></label>
      <div className="full between">
        {onDelete ? <button type="button" className="btn link" onClick={onDelete}>Видалити</button> : <span />}
        <button className="btn" style={{ height: 32 }}>Зберегти</button>
      </div>
    </form>
  );
}
