'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import Modal from '@/components/Modal';
import { Icon } from '@/components/Icons';
import { SetupNotice, Stat } from '@/components/ui';
import { ThreadModal, EMPTY, firstLine, threadRow } from '@/components/ThreadModal';
import { supabase } from '@/lib/supabase';
import { useRows, toForm } from '@/lib/rows';
import { today, dm } from '@/lib/dates';

const EMPTY_SNAP = { day: '', followers: '', views: '', likes: '', profile_views: '', saves: '', leads: '', note: '' };
// Threads → Insights calls these: followers, views, likes, replies, reposts.
const LABELS = { followers: 'Підписники', views: 'Перегляди', likes: 'Лайки', profile_views: 'Відповіді', saves: 'Репости' };
const n = (v) => Number(v || 0);
const fmt = (v) => (v == null || v === '' ? '—' : Number(v).toLocaleString('uk-UA'));
const num = (v) => (v === '' || v == null ? null : Number(v));

export default function ThreadsStatsPage() {
  const t0 = today();
  const snaps = useRows('portfolio_stats', (q) => q.eq('platform', 'threads').order('day'));
  const posts = useRows('content_items', (q) => q.eq('platform', 'threads').eq('stage', 'published').order('publish_date', { ascending: false }));
  const [leads, setLeads] = useState([]);
  const [snapEdit, setSnapEdit] = useState(null);
  const [editing, setEditing] = useState(null);

  const media = useRows('th_media', (q) => q.order('posted_at', { ascending: false }));
  const [integ, setInteg] = useState(undefined);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');

  const loadInteg = useCallback(async () => {
    const { data } = await supabase.from('integrations').select('provider,account,synced_at,last_error').eq('provider', 'threads').maybeSingle();
    setInteg(data || null);
    return data || null;
  }, []);

  const sync = useCallback(async () => {
    setSyncing(true); setSyncMsg('');
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch('/api/threads/sync', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify({ day: today() }) });
    const b = await res.json().catch(() => ({}));
    setSyncMsg(res.ok ? (b.insightErr ? `Пости є, але статистику Threads не віддав: ${b.insightErr}` : `Оновлено: ${b.posts} постів`) : b.error || 'Не вдалося оновити');
    await Promise.all([snaps.load(), media.load(), loadInteg()]);
    setSyncing(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadInteg().then((i) => { if (i && (!i.synced_at || Date.now() - new Date(i.synced_at).getTime() > 6 * 36e5)) sync(); });
  }, [loadInteg, sync]);

  async function connect(token) {
    const { error } = await supabase.from('integrations').upsert({ provider: 'threads', token: token.trim(), refreshed_at: new Date().toISOString() });
    if (error) return alert('Не вдалося зберегти: ' + error.message);
    await loadInteg();
    sync();
  }
  async function disconnect() {
    if (!confirm('Відключити Threads? Вже підтягнуті цифри залишаться.')) return;
    await supabase.from('integrations').delete().eq('provider', 'threads');
    setInteg(null);
  }

  const hasAuto = media.rows.length > 0;
  const autoTop = [...media.rows].sort((a, b) => n(b.views) - n(a.views)).slice(0, 8);
  const autoAvg = media.rows.filter((m) => m.views != null);
  const avgAuto = autoAvg.length ? Math.round(autoAvg.reduce((s2, m) => s2 + n(m.views), 0) / autoAvg.length) : 0;
  const erAuto = (m) => (n(m.views) ? Math.round(((n(m.likes) + n(m.replies) + n(m.reposts) + n(m.quotes)) / n(m.views)) * 1000) / 10 : 0);

  useEffect(() => {
    supabase.from('leads').select('*').eq('channel', 'Threads').order('contact_date', { ascending: false }).then(({ data }) => setLeads(data || []));
  }, []);

  const last = snaps.rows[snaps.rows.length - 1];
  const prev = snaps.rows[snaps.rows.length - 2];
  const delta = (k) => (last && prev && last[k] != null && prev[k] != null ? n(last[k]) - n(prev[k]) : null);
  const sub = (k) => { const d = delta(k); return d == null ? (last ? `на ${dm(last.day)}` : 'Внеси перші цифри') : `${d >= 0 ? '+' : ''}${d.toLocaleString('uk-UA')} з ${dm(prev.day)}`; };

  const withViews = posts.rows.filter((p) => p.views != null);
  const avgViews = withViews.length ? Math.round(withViews.reduce((s, p) => s + n(p.views), 0) / withViews.length) : 0;
  const top = [...posts.rows].filter((p) => p.hit || p.views != null).sort((a, b) => (b.hit - a.hit) || n(b.views) - n(a.views)).slice(0, 8);
  const er = (p) => (n(p.views) ? Math.round(((n(p.likes) + n(p.comments) + n(p.shares)) / n(p.views)) * 1000) / 10 : 0);
  const rubricStats = useMemo(() => {
    const m = {};
    withViews.forEach((p) => { const r = p.rubric || 'Інше'; m[r] = m[r] || { sum: 0, c: 0 }; m[r].sum += n(p.views); m[r].c += 1; });
    const rows = Object.entries(m).map(([r, v]) => ({ r, avg: Math.round(v.sum / v.c), c: v.c }));
    const max = Math.max(1, ...rows.map((x) => x.avg));
    return rows.sort((a, b) => b.avg - a.avg).map((x) => ({ ...x, w: (x.avg / max) * 100 }));
  }, [withViews]);
  const monthLeads = leads.filter((l) => (l.contact_date || '').slice(0, 7) === t0.slice(0, 7)).length;

  const chart = snaps.rows.slice(-12);
  const maxF = Math.max(1, ...chart.map((s) => n(s.followers)));
  const minF = Math.min(...chart.map((s) => n(s.followers)));

  async function saveSnap(f) {
    const ok = await snaps.save({ ...f, platform: 'threads', day: f.day || t0, followers: num(f.followers), views: num(f.views), likes: num(f.likes), profile_views: num(f.profile_views), saves: num(f.saves), leads: num(f.leads) });
    if (ok) setSnapEdit(null);
  }
  async function savePost(f) {
    const ok = await posts.save({ ...threadRow(f), id: f.id });
    if (ok) setEditing(null);
  }

  return (
    <Shell>
      <Banner crumb="Особисте // Threads // Статистика" title="Статистика" serif="threads" />
      <SetupNotice show={snaps.needsSetup} />

      {integ === null ? <ConnectCard onConnect={connect} /> : null}
      {integ ? (
        <div className="card between" style={{ padding: '12px 16px', flexWrap: 'wrap' }}>
          <span className="row" style={{ gap: 10 }}>
            <span className="prio" style={{ background: integ.last_error ? 'var(--red)' : 'var(--green)' }} />
            <span style={{ fontSize: 12 }}>Threads підключено{integ.account ? ` // @${integ.account}` : ''}</span>
            <span className="mono-label">{syncing ? 'Оновлюю…' : integ.synced_at ? `оновлено ${new Date(integ.synced_at).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}</span>
          </span>
          <span className="row">
            {integ.last_error ? <span className="red" style={{ fontSize: 11 }}>{integ.last_error}</span> : syncMsg ? <span className="muted" style={{ fontSize: 11 }}>{syncMsg}</span> : null}
            <button type="button" className="btn" disabled={syncing} onClick={sync}>{syncing ? 'Оновлюю…' : 'Оновити з Threads'}</button>
            <button type="button" className="btn link" onClick={disconnect}>Відключити</button>
          </span>
        </div>
      ) : null}

      <div className="between">
        <span className="mono-label">[ {last ? `Останній знімок: ${dm(last.day)}` : 'Знімків ще немає'} — перегляди, лайки, відповіді за 7 днів ]</span>
        <button type="button" className={integ ? 'btn ghost' : 'btn'} onClick={() => setSnapEdit({ ...EMPTY_SNAP, day: t0, followers: last?.followers ?? '' })}><Icon.plus /> Внести вручну</button>
      </div>

      <div className="grid4">
        <Stat label="Підписники" value={fmt(last?.followers)} sub={sub('followers')} tone={delta('followers') < 0 ? 'red' : delta('followers') > 0 ? 'green' : ''} />
        <Stat label="Перегляди" value={fmt(last?.views)} sub={sub('views')} />
        <Stat label="Сер. перегляди поста" value={(hasAuto ? avgAuto : avgViews).toLocaleString('uk-UA')} sub={hasAuto ? `по ${autoAvg.length} останніх постах` : withViews.length ? `по ${withViews.length} постах` : 'Внеси перегляди в пости'} />
        <Stat label="Заявки з Threads" value={monthLeads} unit="цього місяця" sub={`${leads.length} усього // ${leads.filter((l) => l.status === 'Оплата').length} оплатили`} />
      </div>

      <section className="card">
        <h2 className="card-title" style={{ marginBottom: 14 }}>Ріст підписників</h2>
        {chart.length > 1 ? (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${chart.length}, minmax(0, 1fr))`, gap: 6, alignItems: 'end', height: 150 }} role="img" aria-label="Підписники по знімках">
            {chart.map((s) => {
              const h = maxF === minF ? 60 : 20 + ((n(s.followers) - minF) / (maxF - minF)) * 80;
              return (
                <button key={s.id} type="button" onClick={() => setSnapEdit(toForm(s, EMPTY_SNAP))} title={`${dm(s.day)}: ${fmt(s.followers)}`}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, background: 'none', border: 0, padding: 0, height: '100%', justifyContent: 'flex-end', color: 'var(--white)' }}>
                  <span style={{ fontSize: 9 }} className="muted">{fmt(s.followers)}</span>
                  <span style={{ width: '100%', height: `${h}%`, background: s.id === last?.id ? 'var(--white)' : 'var(--gray)', borderRadius: 1 }} />
                  <span className="mono-label">{dm(s.day)}</span>
                </button>
              );
            })}
          </div>
        ) : <div className="empty">Внось цифри раз на тиждень — тут з’явиться графік</div>}
      </section>

      <div className="grid2" style={{ gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)' }}>
        <section className="card">
          <div className="between" style={{ marginBottom: 6 }}>
            <h2 className="card-title">Що заходить</h2>
            {hasAuto ? <span className="mono-label">[ Останні {media.rows.length} постів з Threads ]</span> : null}
          </div>
          {hasAuto ? autoTop.map((m) => (
            <a key={m.id} href={m.permalink} target="_blank" rel="noreferrer" className="list-row" style={{ gridTemplateColumns: 'minmax(0, 1fr) auto auto', textDecoration: 'none', color: 'var(--white)' }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                <span style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{firstLine(m.text) || 'Пост без тексту'}</span>
                <span className="muted" style={{ fontSize: 10.5 }}>{dm((m.posted_at || '').slice(0, 10))} // {fmt(m.likes)} лайк. // {fmt(m.replies)} відп. // {fmt(m.reposts)} репост.</span>
              </span>
              <span className="mono-label">{fmt(m.views)} перегл.</span>
              <span className="tag">{erAuto(m)}%</span>
            </a>
          )) : null}
          {!hasAuto ? top.map((p) => (
            <button key={p.id} type="button" onClick={() => setEditing(toForm(p, EMPTY))} className="list-row" style={{ gridTemplateColumns: 'minmax(0, 1fr) auto auto', width: '100%', background: 'none', border: 0, borderTop: '1px solid var(--line)', color: 'var(--white)', textAlign: 'left', padding: 0 }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                <span style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.hit ? '★ ' : ''}{firstLine(p.script || p.title)}</span>
                <span className="muted" style={{ fontSize: 10.5 }}>{dm(p.publish_date)} // {fmt(p.likes)} лайк. // {fmt(p.comments)} відп. // {fmt(p.shares)} репост.</span>
              </span>
              <span className="mono-label">{fmt(p.views)} перегл.</span>
              <span className="tag">{er(p)}%</span>
            </button>
          )) : null}
          {!hasAuto && posts.loaded && !top.length ? <div className="empty">Познач опубліковані пости «Зайшло» або внеси їх перегляди — тут з’являться найкращі</div> : null}
        </section>

        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="card-title">Рубрики // сер. перегляди</h2>
          {rubricStats.map((r) => (
            <div key={r.r} style={{ display: 'grid', gridTemplateColumns: '120px 1fr 64px', gap: 12, alignItems: 'center', fontFamily: 'var(--sans)', fontSize: 12, letterSpacing: '-0.04em' }}>
              <span>{r.r}</span>
              <div className="bar" style={{ height: 10 }}><span style={{ width: `${r.w}%` }} /></div>
              <span style={{ textAlign: 'right' }}>{r.avg.toLocaleString('uk-UA')}</span>
            </div>
          ))}
          {!rubricStats.length ? <div className="empty">З’явиться, коли будуть пости з переглядами</div> : null}
        </section>
      </div>

      <section className="card">
        <div className="between" style={{ marginBottom: 6 }}>
          <h2 className="card-title">Заявки з Threads</h2>
          <Link href="/lidgen" className="btn link">Лідген →</Link>
        </div>
        {leads.slice(0, 8).map((l) => (
          <div key={l.id} className="list-row" style={{ gridTemplateColumns: '50px minmax(0, 1fr) auto' }}>
            <span className="mono-label">{dm(l.contact_date)}</span>
            <span style={{ fontSize: 13 }}>{l.client}{l.niche ? <span className="muted"> // {l.niche}</span> : null}</span>
            <span className="tag">{l.status}</span>
          </div>
        ))}
        {!leads.length ? <div className="empty">Ліди з каналом «Threads» у «Лідгені» з’являться тут</div> : null}
      </section>

      {snapEdit ? (
        <Modal title={snapEdit.id ? `Знімок ${dm(snapEdit.day)}` : 'Цифри Threads'} onClose={() => setSnapEdit(null)}>
          <SnapForm s={snapEdit} onSave={saveSnap} onDelete={snapEdit.id ? async () => { if (await snaps.remove(snapEdit.id)) setSnapEdit(null); } : null} />
        </Modal>
      ) : null}
      {editing ? <ThreadModal post={editing} onSave={savePost} onClose={() => setEditing(null)} onDelete={async () => { if (await posts.remove(editing.id, 'Видалити пост?')) setEditing(null); }} /> : null}
    </Shell>
  );
}

function SnapForm({ s, onSave, onDelete }) {
  const [f, setF] = useState(s);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
      <label>Дата<input className="field" type="date" value={f.day} onChange={set('day')} /></label>
      {Object.entries(LABELS).map(([k, l]) => <label key={k}>{l}{k === 'followers' ? '' : ' (за 7 днів)'}<input className="field" type="number" min="0" value={f[k] ?? ''} onChange={set(k)} /></label>)}
      <label>Заявки за період<input className="field" type="number" min="0" value={f.leads ?? ''} onChange={set('leads')} /></label>
      <label className="full">Нотатка<input className="field" placeholder="Напр. завірусився пост про…" value={f.note} onChange={set('note')} /></label>
      <div className="full between">
        {onDelete ? <button type="button" className="btn link" onClick={onDelete}>Видалити</button> : <span />}
        <button className="btn" style={{ height: 32 }}>Зберегти</button>
      </div>
    </form>
  );
}

function ConnectCard({ onConnect }) {
  const [token, setToken] = useState('');
  const [open, setOpen] = useState(false);
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="between" style={{ flexWrap: 'wrap' }}>
        <div>
          <h2 className="card-title">Підключи Threads — цифри підтягуватимуться самі</h2>
          <span className="mono-label">[ Підписники, перегляди, лайки, відповіді, репости і цифри кожного поста ]</span>
        </div>
        <button type="button" className="btn link" onClick={() => setOpen((v) => !v)}>{open ? 'Сховати інструкцію' : 'Як отримати токен'}</button>
      </div>
      {open ? (
        <ol className="muted2" style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.7 }}>
          <li>developers.facebook.com → Мої застосунки → Створити застосунок → сценарій «Доступ до Threads API».</li>
          <li>Сценарії використання → Threads → Налаштувати: додай дозволи threads_basic і threads_manage_insights.</li>
          <li>Ролі в застосунку → Ролі → Тестувальники Threads → додай свій нік. Прийми запрошення: Threads → Налаштування → Обліковий запис → Дозволи для вебсайтів → Запрошення.</li>
          <li>У налаштуваннях Threads у застосунку знайди «User Token Generator» → Generate access token → скопіюй і встав нижче.</li>
        </ol>
      ) : null}
      <form className="addbar" onSubmit={(e) => { e.preventDefault(); if (token.trim()) onConnect(token); }}>
        <input className="field" style={{ flex: 1 }} type="password" autoComplete="off" placeholder="Встав токен Threads" value={token} onChange={(e) => setToken(e.target.value)} aria-label="Токен Threads" />
        <button className="btn">Підключити</button>
      </form>
      <span className="muted" style={{ fontSize: 10.5 }}>Токен зберігається тільки в твоїй базі й використовується лише для читання статистики.</span>
    </section>
  );
}
