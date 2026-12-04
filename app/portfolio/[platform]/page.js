'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import Modal from '@/components/Modal';
import { Icon } from '@/components/Icons';
import { SetupNotice, Stat, Pills, Check, Progress } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useRows, toForm } from '@/lib/rows';
import { today, deadline, dm } from '@/lib/dates';

// What each platform calls its numbers, and what a well-packed profile needs.
const PLATFORMS = {
  behance: {
    title: 'Behance', serif: 'кейси', channel: 'Behance', kinds: ['Кейс', 'Концепт', 'Редизайн'], plan: 'План кейсів', where: 'Behance → Insights',
    m: { followers: 'Підписники', views: 'Перегляди проєктів', likes: 'Оцінки', profile_views: 'Перегляди профілю', saves: 'Збереження в мудборди' },
    item: { views: 'Перегляди', likes: 'Оцінки', comments: 'Коментарі', saves: 'Збереження' },
    checks: ['Аватар, ім’я і професія в шапці', 'Обкладинка профілю в твоєму стилі', 'Опис: чим допомагаю, для кого, як зв’язатися', '3+ сильних кейси в профілі', 'Обкладинки кейсів в одному стилі', 'У кожному кейсі: задача → рішення → результат', 'Відгук клієнта хоча б в одному кейсі', 'Посилання на Instagram / Telegram / сайт', 'Увімкнено «Available for freelance» / Hire me', 'Новий кейс щомісяця']
  },
  linkedin: {
    title: 'LinkedIn', serif: 'пости', channel: 'LinkedIn', kinds: ['Пост', 'Кейс', 'Карусель', 'Стаття'], plan: 'План публікацій', where: 'LinkedIn → Analytics',
    m: { followers: 'Підписники', views: 'Покази постів', likes: 'Реакції', profile_views: 'Перегляди профілю', saves: 'Появи в пошуку' },
    item: { views: 'Покази', likes: 'Реакції', comments: 'Коментарі', saves: 'Репости' },
    checks: ['Фото і банер з тим, що ти робиш', 'Headline: хто я + для кого + який результат', 'About з історією і закликом написати', 'Featured: кейси, портфоліо, Behance', 'Досвід і послуги заповнені', 'Увімкнено «Providing services»', 'Рекомендації від клієнтів', '2–3 пости на тиждень', 'Коментувати 10 постів потенційних клієнтів на тиждень', 'Додавати в контакти власників бізнесу з ніші']
  },
  dribbble: {
    title: 'Dribbble', serif: 'shots', channel: 'Dribbble', kinds: ['Shot', 'Анімація', 'Кейс'], plan: 'План шотів', where: 'Dribbble → профіль / Pro analytics',
    m: { followers: 'Підписники', views: 'Перегляди шотів', likes: 'Лайки', profile_views: 'Перегляди профілю', saves: 'Збереження' },
    item: { views: 'Перегляди', likes: 'Лайки', comments: 'Коментарі', saves: 'Збереження' },
    checks: ['Аватар і короткий опис з нішею', 'Статус «Available for work»', '6+ шотів у профілі', 'Шоти в одному візуальному стилі', 'Теги в кожному шоті', '1–2 шоти на тиждень', 'Посилання на Behance і контакти']
  },
  pinterest: {
    title: 'Pinterest', serif: 'піни', channel: 'Pinterest', kinds: ['Пін', 'Дошка', 'Відео-пін'], plan: 'План пінів', where: 'Pinterest → Analytics',
    m: { followers: 'Підписники', views: 'Покази', likes: 'Взаємодії', profile_views: 'Переходи на сайт', saves: 'Збереження' },
    item: { views: 'Покази', likes: 'Взаємодії', comments: 'Переходи', saves: 'Збереження' },
    checks: ['Бізнес-акаунт', 'Опис профілю з ключовими словами (вебдизайн, лендинг…)', 'Дошки за темами: лендинги, UI, кольори, типографіка', 'Кожен пін веде на кейс або сайт', 'Ключові слова в назвах і описах пінів', '5+ пінів на тиждень']
  }
};
const STATUSES = [['idea', 'Ідея'], ['work', 'В роботі'], ['ready', 'Готово'], ['published', 'Опубліковано']];
const EMPTY = { title: '', kind: '', status: 'idea', planned: '', url: '', note: '', views: '', likes: '', comments: '', saves: '', leads: '' };
const EMPTY_SNAP = { day: '', followers: '', views: '', likes: '', profile_views: '', saves: '', leads: '', note: '' };
const n = (v) => Number(v || 0);
const fmt = (v) => (v == null || v === '' ? '—' : Number(v).toLocaleString('uk-UA'));
const num = (v) => (v === '' || v == null ? null : Number(v));

export default function PortfolioPage() {
  const { platform } = useParams();
  const cfg = PLATFORMS[platform] || PLATFORMS.behance;
  const t0 = today();
  const items = useRows('portfolio_items', (q) => q.eq('platform', platform).order('planned', { nullsFirst: false }).order('created_at'), [platform]);
  const snaps = useRows('portfolio_stats', (q) => q.eq('platform', platform).order('day'), [platform]);
  const checks = useRows('profile_checks', (q) => q.eq('platform', platform).order('created_at'), [platform]);
  const [filter, setFilter] = useState('open');
  const [editing, setEditing] = useState(null);
  const [snapEdit, setSnapEdit] = useState(null);
  const [archived, setArchived] = useState([]);
  const [leads, setLeads] = useState([]);
  const [newCheck, setNewCheck] = useState('');
  const seeded = useRef('');

  useEffect(() => {
    supabase.from('leads').select('*').eq('channel', cfg.channel).order('contact_date', { ascending: false }).then(({ data }) => setLeads(data || []));
    if (platform !== 'behance') return;
    supabase.from('projects').select('id,name,case_done').eq('archived', true).eq('case_done', false).then(({ data }) => setArchived(data || []));
  }, [platform, cfg.channel]);

  // First visit: fill the profile checklist with the basics for this platform.
  useEffect(() => {
    if (!checks.loaded || checks.needsSetup || checks.rows.length || seeded.current === platform) return;
    seeded.current = platform;
    supabase.from('profile_checks').insert(cfg.checks.map((title) => ({ platform, title }))).then(() => checks.load());
  }, [checks.loaded, checks.rows.length, checks.needsSetup, platform]); // eslint-disable-line react-hooks/exhaustive-deps

  const last = snaps.rows[snaps.rows.length - 1];
  const prev = snaps.rows[snaps.rows.length - 2];
  const delta = (k) => (last && prev && last[k] != null && prev[k] != null ? n(last[k]) - n(prev[k]) : null);
  const deltaSub = (k) => { const d = delta(k); return d == null ? (last ? `на ${dm(last.day)}` : 'Внеси перші цифри') : `${d >= 0 ? '+' : ''}${d.toLocaleString('uk-UA')} з ${dm(prev.day)}`; };
  const monthLeads = leads.filter((l) => (l.contact_date || '').slice(0, 7) === t0.slice(0, 7)).length;
  const paid = leads.filter((l) => l.status === 'Оплата').length;

  const published = items.rows.filter((x) => x.status === 'published');
  const withViews = published.filter((x) => x.views != null);
  const top = [...withViews].sort((a, b) => n(b.views) - n(a.views)).slice(0, 6);
  const er = (x) => (n(x.views) ? Math.round(((n(x.likes) + n(x.comments) + n(x.saves)) / n(x.views)) * 1000) / 10 : 0);
  const avgEr = withViews.length ? Math.round((withViews.reduce((s, x) => s + er(x), 0) / withViews.length) * 10) / 10 : 0;
  const byKind = useMemo(() => {
    const g = {};
    withViews.forEach((x) => { const k = x.kind || 'Інше'; g[k] = g[k] || { v: 0, c: 0 }; g[k].v += n(x.views); g[k].c += 1; });
    const rows = Object.entries(g).map(([k, x]) => ({ k, avg: Math.round(x.v / x.c), c: x.c }));
    const max = Math.max(1, ...rows.map((r) => r.avg));
    return rows.sort((a, b) => b.avg - a.avg).map((r) => ({ ...r, w: (r.avg / max) * 100 }));
  }, [withViews]);

  const inWork = items.rows.filter((x) => x.status === 'work').length;
  const next = items.rows.filter((x) => x.status !== 'published' && x.planned).sort((a, b) => (a.planned < b.planned ? -1 : 1))[0];
  const shown = items.rows.filter((x) => filter === 'all' || (filter === 'open' ? x.status !== 'published' : x.status === filter));
  const checksDone = checks.rows.filter((c) => c.done).length;
  const toCase = archived.filter((p) => !items.rows.some((x) => x.title === p.name));

  const chart = snaps.rows.slice(-12);
  const maxF = Math.max(1, ...chart.map((s) => n(s.followers)));
  const minF = Math.min(...chart.map((s) => n(s.followers)));

  async function save(f) {
    const ok = await items.save({ ...f, platform, kind: f.kind || cfg.kinds[0], views: num(f.views), likes: num(f.likes), comments: num(f.comments), saves: num(f.saves), leads: num(f.leads) });
    if (ok) setEditing(null);
  }
  async function saveSnap(f) {
    const ok = await snaps.save({ ...f, platform, day: f.day || t0, followers: num(f.followers), views: num(f.views), likes: num(f.likes), profile_views: num(f.profile_views), saves: num(f.saves), leads: num(f.leads) });
    if (ok) setSnapEdit(null);
  }

  return (
    <Shell>
      <Banner crumb={`Робота // ${cfg.title}`} title={cfg.title} serif={cfg.serif} />
      <SetupNotice show={snaps.needsSetup || items.needsSetup} />

      <div className="between">
        <span className="mono-label">[ {last ? `Останній знімок: ${dm(last.day)}` : 'Знімків ще немає'} — цифри з {cfg.where}, раз на тиждень ]</span>
        <button type="button" className="btn" onClick={() => setSnapEdit({ ...EMPTY_SNAP, day: t0, followers: last?.followers ?? '' })}><Icon.plus /> Внести цифри</button>
      </div>

      <div className="grid4">
        <Stat label={cfg.m.followers} value={fmt(last?.followers)} sub={deltaSub('followers')} tone={delta('followers') < 0 ? 'red' : delta('followers') > 0 ? 'green' : ''} />
        <Stat label={cfg.m.views} value={fmt(last?.views)} sub={deltaSub('views')} />
        <Stat label={cfg.m.profile_views} value={fmt(last?.profile_views)} sub={deltaSub('profile_views')} />
        <Stat label={`Заявки з ${cfg.title}`} value={monthLeads} unit="цього місяця" sub={`${leads.length} усього // ${paid} оплатили`} />
      </div>

      <div className="grid2" style={{ gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)' }}>
        <section className="card">
          <h2 className="card-title" style={{ marginBottom: 14 }}>Ріст: {cfg.m.followers.toLowerCase()}</h2>
          {chart.length > 1 ? (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${chart.length}, minmax(0, 1fr))`, gap: 6, alignItems: 'end', height: 150 }} role="img" aria-label="Ріст підписників по знімках">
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

        <section className="card handles" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 className="card-title">Висновки</h2>
          <Insight label="Середня залученість" value={withViews.length ? `${avgEr}%` : '—'} hint={`(${cfg.item.likes.toLowerCase()} + ${cfg.item.comments.toLowerCase()} + ${cfg.item.saves.toLowerCase()}) / ${cfg.item.views.toLowerCase()}`} />
          <Insight label="Найкращий формат" value={byKind[0] ? byKind[0].k : '—'} hint={byKind[0] ? `${fmt(byKind[0].avg)} ${cfg.item.views.toLowerCase()} в середньому` : 'Внеси цифри в опубліковані роботи'} />
          <Insight label="Найкраща робота" value={top[0] ? top[0].title : '—'} hint={top[0] ? `${fmt(top[0].views)} ${cfg.item.views.toLowerCase()} // ${er(top[0])}% залученість` : ''} />
          <Insight label="Публікацій за місяць" value={published.filter((x) => (x.planned || '').slice(0, 7) === t0.slice(0, 7)).length} hint={`в роботі ${inWork}, наступна ${next ? dm(next.planned) : '—'}`} />
          <Insight label="Упаковка профілю" value={`${checksDone}/${checks.rows.length}`} hint={checks.rows.length && checksDone < checks.rows.length ? `далі: ${checks.rows.find((c) => !c.done)?.title}` : 'все готово'} />
        </section>
      </div>

      <div className="grid2" style={{ gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)' }}>
        <section className="card">
          <h2 className="card-title" style={{ marginBottom: 6 }}>Що заходить</h2>
          {top.map((x) => (
            <button key={x.id} type="button" onClick={() => setEditing(toForm(x, EMPTY))} className="list-row" style={{ gridTemplateColumns: 'minmax(0, 1fr) auto auto', width: '100%', background: 'none', border: 0, borderTop: '1px solid var(--line)', color: 'var(--white)', textAlign: 'left', padding: 0 }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                <span style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.title}</span>
                <span className="muted" style={{ fontSize: 10.5 }}>{x.kind} // {fmt(x.likes)} {cfg.item.likes.toLowerCase()} // {fmt(x.comments)} {cfg.item.comments.toLowerCase()}{x.leads ? ` // ${x.leads} заявк.` : ''}</span>
              </span>
              <span className="mono-label">{fmt(x.views)} {cfg.item.views.toLowerCase()}</span>
              <span className="tag">{er(x)}%</span>
            </button>
          ))}
          {items.loaded && !top.length ? <div className="empty">Відкрий опубліковану роботу в плані нижче і внеси її цифри — тут з’являться найкращі</div> : null}
        </section>

        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="card-title">Формати // сер. {cfg.item.views.toLowerCase()}</h2>
          {byKind.map((g) => (
            <div key={g.k} style={{ display: 'grid', gridTemplateColumns: '90px 1fr 64px', gap: 12, alignItems: 'center', fontFamily: 'var(--sans)', fontSize: 12, letterSpacing: '-0.04em' }}>
              <span>{g.k}</span>
              <div className="bar" style={{ height: 10 }}><span style={{ width: `${g.w}%` }} /></div>
              <span style={{ textAlign: 'right' }}>{fmt(g.avg)}</span>
            </div>
          ))}
          {!byKind.length ? <div className="empty">З’явиться, коли будуть роботи з цифрами</div> : null}
        </section>
      </div>

      {platform === 'behance' && toCase.length ? (
        <section className="card">
          <h2 className="card-title" style={{ marginBottom: 6 }}>Можна оформити в кейс</h2>
          <span className="mono-label">[ Здані проєкти з «Клієнтів», де кейс ще не зроблено ]</span>
          {toCase.map((p) => (
            <div key={p.id} className="list-row" style={{ gridTemplateColumns: 'minmax(0, 1fr) auto' }}>
              <span style={{ fontSize: 13 }}>{p.name}</span>
              <button type="button" className="btn ghost" onClick={() => items.add({ platform, title: p.name, kind: 'Кейс', status: 'idea' })}><Icon.plus /> В план кейсів</button>
            </div>
          ))}
        </section>
      ) : null}

      <section className="card" style={{ paddingTop: 16 }}>
        <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <h2 className="card-title" style={{ marginRight: 8 }}>{cfg.plan}</h2>
            <Pills label="Фільтр" value={filter} onChange={setFilter} items={[['open', 'В плані'], ['published', 'Опубліковано'], ['all', 'Усі']]} />
          </div>
          <button type="button" className="btn" onClick={() => setEditing({ ...EMPTY, kind: cfg.kinds[0] })}><Icon.plus /> Додати</button>
        </div>
        {shown.map((x) => {
          const d = deadline(x.planned);
          const late = x.status !== 'published' && d.tone === 'late';
          return (
            <div key={x.id} className="list-row" style={{ gridTemplateColumns: 'minmax(0, 1fr) auto auto 112px auto 26px', minHeight: 56 }}>
              <button type="button" className="title-btn" onClick={() => setEditing(toForm(x, EMPTY))}>
                <span style={{ fontSize: 13 }}>{x.title}</span>
                <span className="muted" style={{ fontSize: 10.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 460 }}>
                  {x.status === 'published' ? (x.views != null ? `${fmt(x.views)} ${cfg.item.views.toLowerCase()} // ${fmt(x.likes)} ${cfg.item.likes.toLowerCase()}` : 'Внеси цифри →') : x.note || ''}
                </span>
              </button>
              <span className="tag">{x.kind}</span>
              <select className="status-select" style={{ textTransform: 'none' }} value={x.status} onChange={(e) => items.patch(x.id, { status: e.target.value })} aria-label={`Статус: ${x.title}`}>
                {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <input type="date" className={`date${late ? ' late' : ''}`} value={x.planned || ''} onChange={(e) => items.patch(x.id, { planned: e.target.value || null })} aria-label={`Дата: ${x.title}`} />
              {x.url ? <a href={x.url} target="_blank" rel="noreferrer" className="btn link">Відкрити</a> : <span />}
              <button type="button" className="icon-btn" aria-label={`Видалити: ${x.title}`} onClick={() => items.remove(x.id)}><Icon.close /></button>
            </div>
          );
        })}
        {items.loaded && !shown.length ? <div className="empty">Тут поки порожньо</div> : null}
      </section>

      <div className="grid2">
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="between">
            <h2 className="card-title">Упаковка профілю</h2>
            <span className="mono-label">{checksDone}/{checks.rows.length}</span>
          </div>
          <Progress pct={checks.rows.length ? (checksDone / checks.rows.length) * 100 : 0} />
          <div>
            {checks.rows.map((c) => (
              <div key={c.id} className="list-row" style={{ gridTemplateColumns: '30px minmax(0, 1fr) 26px', minHeight: 40 }}>
                <Check on={c.done} onClick={() => checks.patch(c.id, { done: !c.done })} label={c.title} />
                <span style={{ fontSize: 12, textDecoration: c.done ? 'line-through' : 'none', color: c.done ? 'var(--gray)' : 'var(--white)' }}>{c.title}</span>
                <button type="button" className="icon-btn" aria-label={`Прибрати: ${c.title}`} onClick={() => checks.remove(c.id, null)}><Icon.close /></button>
              </div>
            ))}
          </div>
          <form onSubmit={async (e) => { e.preventDefault(); if (!newCheck.trim()) return; await checks.add({ platform, title: newCheck.trim() }); setNewCheck(''); }}>
            <input className="inline-input" style={{ fontSize: 12, color: 'var(--text-2)', padding: '8px 0' }} placeholder="+ свій пункт" value={newCheck} onChange={(e) => setNewCheck(e.target.value)} aria-label="Новий пункт чекліста" />
          </form>
        </section>

        <section className="card">
          <div className="between" style={{ marginBottom: 6 }}>
            <h2 className="card-title">Заявки з {cfg.title}</h2>
            <Link href="/lidgen" className="btn link">Лідген →</Link>
          </div>
          {leads.slice(0, 8).map((l) => (
            <div key={l.id} className="list-row" style={{ gridTemplateColumns: '50px minmax(0, 1fr) auto' }}>
              <span className="mono-label">{dm(l.contact_date)}</span>
              <span style={{ fontSize: 13 }}>{l.client}{l.niche ? <span className="muted"> // {l.niche}</span> : null}</span>
              <span className="tag">{l.status}</span>
            </div>
          ))}
          {!leads.length ? <div className="empty">Ліди з каналом «{cfg.channel}» у «Лідгені» з’являться тут</div> : null}
        </section>
      </div>

      {editing ? (
        <Modal title={editing.id ? editing.title : 'Новий пункт'} onClose={() => setEditing(null)}>
          <ItemForm item={editing} cfg={cfg} onSave={save} onDelete={editing.id ? async () => { if (await items.remove(editing.id)) setEditing(null); } : null} />
        </Modal>
      ) : null}
      {snapEdit ? (
        <Modal title={snapEdit.id ? `Знімок ${dm(snapEdit.day)}` : `Цифри ${cfg.title}`} onClose={() => setSnapEdit(null)}>
          <SnapForm s={snapEdit} cfg={cfg} onSave={saveSnap} onDelete={snapEdit.id ? async () => { if (await snaps.remove(snapEdit.id)) setSnapEdit(null); } : null} />
        </Modal>
      ) : null}
    </Shell>
  );
}

function Insight({ label, value, hint }) {
  return (
    <div style={{ borderTop: '1px solid var(--line)', paddingTop: 8, display: 'grid', gridTemplateColumns: '150px minmax(0, 1fr)', gap: 10, alignItems: 'baseline' }}>
      <span className="mono-label">{label}</span>
      <span style={{ minWidth: 0 }}>
        <span className="num-cell" style={{ fontSize: 14 }}>{value}</span>
        {hint ? <span className="muted" style={{ fontSize: 10.5, display: 'block' }}>{hint}</span> : null}
      </span>
    </div>
  );
}

function ItemForm({ item, cfg, onSave, onDelete }) {
  const [f, setF] = useState(item);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
      <label className="full">Назва<input className="field" required value={f.title} onChange={set('title')} /></label>
      <label>Тип<select className="field" value={f.kind} onChange={set('kind')}>{cfg.kinds.map((k) => <option key={k}>{k}</option>)}</select></label>
      <label>Статус<select className="field" value={f.status} onChange={set('status')}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label>Дата публікації<input className="field" type="date" value={f.planned} onChange={set('planned')} /></label>
      <label>Посилання<input className="field" type="url" placeholder="https://" value={f.url} onChange={set('url')} /></label>
      {f.status === 'published' ? (
        <>
          <span className="full mono-label" style={{ marginTop: 4 }}>[ Результати ]</span>
          {Object.entries(cfg.item).map(([k, l]) => <label key={k}>{l}<input className="field" type="number" min="0" value={f[k] ?? ''} onChange={set(k)} /></label>)}
          <label>Заявки з цієї роботи<input className="field" type="number" min="0" value={f.leads ?? ''} onChange={set('leads')} /></label>
        </>
      ) : null}
      <label className="full">Що показати / нотатки<textarea className="field" rows={4} value={f.note} onChange={set('note')} /></label>
      <div className="full between">
        {onDelete ? <button type="button" className="btn link" onClick={onDelete}>Видалити</button> : <span />}
        <button className="btn" style={{ height: 32 }}>Зберегти</button>
      </div>
    </form>
  );
}

function SnapForm({ s, cfg, onSave, onDelete }) {
  const [f, setF] = useState(s);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
      <label>Дата<input className="field" type="date" value={f.day} onChange={set('day')} /></label>
      {Object.entries(cfg.m).map(([k, l]) => <label key={k}>{l}<input className="field" type="number" min="0" value={f[k] ?? ''} onChange={set(k)} /></label>)}
      <label>Звернення за період<input className="field" type="number" min="0" value={f.leads ?? ''} onChange={set('leads')} /></label>
      <label className="full">Нотатка<input className="field" placeholder="Напр. кейс потрапив у добірку" value={f.note} onChange={set('note')} /></label>
      <div className="full between">
        {onDelete ? <button type="button" className="btn link" onClick={onDelete}>Видалити</button> : <span />}
        <button className="btn" style={{ height: 32 }}>Зберегти</button>
      </div>
    </form>
  );
}
