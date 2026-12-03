'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import Banner from '@/components/Banner';
import Modal from '@/components/Modal';
import { Icon } from '@/components/Icons';
import { SetupNotice, Stat, Pills } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useRows, toForm } from '@/lib/rows';
import { today, deadline, dm } from '@/lib/dates';

const PLATFORMS = {
  behance: { title: 'Behance', serif: 'кейси', kinds: ['Кейс', 'Концепт', 'Редизайн'], plan: 'План кейсів' },
  linkedin: { title: 'LinkedIn', serif: 'пости', kinds: ['Пост', 'Кейс', 'Карусель', 'Статті'], plan: 'План публікацій' },
  dribbble: { title: 'Dribbble', serif: 'shots', kinds: ['Shot', 'Анімація', 'Кейс'], plan: 'План шотів' },
  pinterest: { title: 'Pinterest', serif: 'піни', kinds: ['Пін', 'Дошка'], plan: 'План пінів' }
};
const STATUSES = [['idea', 'Ідея'], ['work', 'В роботі'], ['ready', 'Готово'], ['published', 'Опубліковано']];
const EMPTY = { title: '', kind: '', status: 'idea', planned: '', url: '', note: '' };

export default function PortfolioPage() {
  const { platform } = useParams();
  const cfg = PLATFORMS[platform] || PLATFORMS.behance;
  const items = useRows('portfolio_items', (q) => q.eq('platform', platform).order('planned', { nullsFirst: false }).order('created_at'), [platform]);
  const [filter, setFilter] = useState('open');
  const [editing, setEditing] = useState(null);
  const [archived, setArchived] = useState([]);

  // Finished client projects without a case yet — ready material for Behance.
  useEffect(() => {
    if (platform !== 'behance') return;
    supabase.from('projects').select('id,name,case_done').eq('archived', true).eq('case_done', false).then(({ data }) => setArchived(data || []));
  }, [platform]);

  const t0 = today();
  const month = t0.slice(0, 7);
  const published = items.rows.filter((x) => x.status === 'published');
  const monthPub = published.filter((x) => (x.planned || '').slice(0, 7) === month).length;
  const inWork = items.rows.filter((x) => x.status === 'work').length;
  const next = items.rows.filter((x) => x.status !== 'published' && x.planned).sort((a, b) => (a.planned < b.planned ? -1 : 1))[0];
  const shown = items.rows.filter((x) => filter === 'all' || (filter === 'open' ? x.status !== 'published' : x.status === filter));

  async function save(f) {
    const ok = await items.save({ ...f, platform, kind: f.kind || cfg.kinds[0] });
    if (ok) setEditing(null);
  }

  async function fromProject(p) {
    await items.add({ platform, title: p.name, kind: 'Кейс', status: 'idea' });
  }

  return (
    <Shell>
      <Banner crumb={`Робота // ${cfg.title}`} title={cfg.title} serif={cfg.serif} />
      <SetupNotice show={items.needsSetup} />

      <div className="grid4">
        <Stat label="Опубліковано" value={published.length} unit="усього" sub={`${monthPub} цього місяця`} />
        <Stat label="В роботі" value={inWork} />
        <Stat label="В плані" value={items.rows.filter((x) => ['idea', 'ready'].includes(x.status)).length} sub={`${items.rows.filter((x) => x.status === 'ready').length} готові до публікації`} />
        <Stat label="Наступна публікація" value={next ? dm(next.planned) : '—'} sub={next ? next.title : 'Постав дату в плані'} tone={next && deadline(next.planned).tone === 'late' ? 'red' : ''} />
      </div>

      {platform === 'behance' && archived.length ? (
        <section className="card">
          <h2 className="card-title" style={{ marginBottom: 6 }}>Можна оформити в кейс</h2>
          <span className="mono-label">[ Здані проєкти з «Клієнтів», де кейс ще не зроблено ]</span>
          {archived.filter((p) => !items.rows.some((x) => x.title === p.name)).map((p) => (
            <div key={p.id} className="list-row" style={{ gridTemplateColumns: 'minmax(0, 1fr) auto' }}>
              <span style={{ fontSize: 13 }}>{p.name}</span>
              <button type="button" className="btn ghost" onClick={() => fromProject(p)}><Icon.plus /> В план кейсів</button>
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
                {x.note ? <span className="muted" style={{ fontSize: 10.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 420 }}>{x.note}</span> : null}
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

      {editing ? (
        <Modal title={editing.id ? editing.title : 'Новий пункт'} onClose={() => setEditing(null)}>
          <ItemForm item={editing} kinds={cfg.kinds} onSave={save} onDelete={editing.id ? async () => { if (await items.remove(editing.id)) setEditing(null); } : null} />
        </Modal>
      ) : null}
    </Shell>
  );
}

function ItemForm({ item, kinds, onSave, onDelete }) {
  const [f, setF] = useState(item);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
      <label className="full">Назва<input className="field" required value={f.title} onChange={set('title')} /></label>
      <label>Тип<select className="field" value={f.kind} onChange={set('kind')}>{kinds.map((k) => <option key={k}>{k}</option>)}</select></label>
      <label>Статус<select className="field" value={f.status} onChange={set('status')}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label>Дата публікації<input className="field" type="date" value={f.planned} onChange={set('planned')} /></label>
      <label>Посилання<input className="field" type="url" placeholder="https://" value={f.url} onChange={set('url')} /></label>
      <label className="full">Що показати / нотатки<textarea className="field" rows={4} value={f.note} onChange={set('note')} /></label>
      <div className="full between">
        {onDelete ? <button type="button" className="btn link" onClick={onDelete}>Видалити</button> : <span />}
        <button className="btn" style={{ height: 32 }}>Зберегти</button>
      </div>
    </form>
  );
}
