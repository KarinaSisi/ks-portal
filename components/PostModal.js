'use client';

import { useState } from 'react';
import Modal from './Modal';

export const STAGES = [
  ['idea', 'Ідея'],
  ['shoot', 'Зняти'],
  ['edit', 'Змонтувати'],
  ['planned', 'Запланувати'],
  ['published', 'Опубліковано']
];
export const FORMATS = ['Рілс', 'Рілс без слів', 'Япінг', 'Карусель', 'Сторіс', 'Пост'];
// Формати, які показуються тегами в «Банку ідей».
export const IDEA_FORMATS = ['Рілс', 'Рілс без слів', 'Япінг', 'Карусель'];
export const RUBRICS = ['Особистий', 'Нові клієнти', 'Кейси', 'Експертність', 'Навчання', 'Карина-доєба', 'Лайфстайл', 'Естетика'];

export const EMPTY_POST = { title: '', script: '', format: 'Рілс', rubric: 'Особистий', stage: 'idea', is_trial: false, publish_date: '', publish_time: '', minutes: 0, views: '', likes: '', comments: '', saves: '', shares: '', new_followers: '', hit: false, ref_url: '' };

export const METRICS = [['views', 'Перегляди'], ['likes', 'Лайки'], ['comments', 'Коментарі'], ['saves', 'Збереження'], ['shares', 'Репости'], ['new_followers', 'Нові підписники']];

// Results of a published post: numbers + «зайшло» mark. Used by Instagram and Threads.
export function MetricsFields({ f, setF, keys = METRICS }) {
  return (
    <>
      <span className="full mono-label" style={{ marginTop: 4 }}>[ Результати ]</span>
      {keys.map(([k, l]) => (
        <label key={k}>{l}<input className="field" type="number" min="0" value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
      ))}
      <label className="full" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <input type="checkbox" checked={!!f.hit} onChange={(e) => setF({ ...f, hit: e.target.checked })} /> Зайшло — потрапить у «Що заходить»
      </label>
    </>
  );
}

export const metricsRow = (f) => Object.fromEntries([...METRICS.map(([k]) => [k, f[k] === '' || f[k] == null ? null : Number(f[k])]), ['hit', !!f.hit]]);

export default function PostModal({ post, onSave, onDelete, onClose }) {
  const [f, setF] = useState({ ...EMPTY_POST, ...Object.fromEntries(Object.entries(post).map(([k, v]) => [k, v ?? ''])) });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  return (
    <Modal title={post.id ? 'Пост' : 'Новий пост'} onClose={onClose}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
        <label className="full">Назва<input className="field" required value={f.title} onChange={set('title')} /></label>
        <label>Формат<select className="field" value={f.format} onChange={set('format')}>{FORMATS.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Рубрика<select className="field" value={f.rubric} onChange={set('rubric')}>{RUBRICS.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Етап<select className="field" value={f.stage} onChange={set('stage')}>{STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Час роботи, хв<input className="field" type="number" min="0" value={f.minutes} onChange={set('minutes')} /></label>
        <label>Дата публікації<input className="field" type="date" value={f.publish_date} onChange={set('publish_date')} /></label>
        <label>Час публікації<input className="field" type="time" value={f.publish_time} onChange={set('publish_time')} /></label>
        <label className="full" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <input type="checkbox" checked={!!f.is_trial} onChange={set('is_trial')} /> Пробний рілс
        </label>
        {f.stage === 'published' ? <MetricsFields f={f} setF={setF} /> : null}
        <label className="full">Референс (посилання)<input className="field" type="url" placeholder="https://www.instagram.com/reel/…" value={f.ref_url} onChange={set('ref_url')} /></label>
        <label className="full">Сценарій, тези, референси
          <textarea className="field" rows={6} maxLength={5000} value={f.script} onChange={set('script')} />
        </label>
        <div className="full between">
          {post.id && onDelete ? <button type="button" className="btn link" onClick={() => onDelete(post.id)}>Видалити</button> : <span />}
          <button className="btn" style={{ height: 32 }}>Зберегти</button>
        </div>
      </form>
    </Modal>
  );
}

export function cleanPost(f) {
  const row = {
    title: f.title.trim(), script: f.script || '', format: f.format, rubric: f.rubric || null, stage: f.stage,
    is_trial: !!f.is_trial, publish_date: f.publish_date || null, publish_time: f.publish_time || null, minutes: Number(f.minutes) || 0,
    ref_url: (f.ref_url || '').trim() || null,
    ...(f.stage === 'published' ? metricsRow(f) : {})
  };
  return row;
}
