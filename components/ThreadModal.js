'use client';

import { useState } from 'react';
import Modal from '@/components/Modal';
import { MetricsFields, metricsRow } from '@/components/PostModal';

export const STAGES = [['idea', 'Чернетка'], ['planned', 'Заплановано'], ['published', 'Опубліковано']];
export const RUBRICS = ['Особистий', 'Експертність', 'Кейси', 'Нові клієнти', 'Карина-доєба', 'Лайфстайл', 'Питання до аудиторії'];
export const T_METRICS = [['views', 'Перегляди'], ['likes', 'Лайки'], ['comments', 'Відповіді'], ['shares', 'Репости'], ['new_followers', 'Нові підписники']];
export const EMPTY = { title: '', script: '', rubric: 'Особистий', stage: 'idea', publish_date: '', publish_time: '', views: '', likes: '', comments: '', shares: '', new_followers: '', hit: false };

export const firstLine = (s) => (s || '').trim().split('\n')[0].slice(0, 90) || 'Без тексту';

// Row to save for a Threads post from the modal form.
export const threadRow = (f) => ({
  platform: 'threads', format: 'Пост', title: firstLine(f.script) || f.title, script: f.script || '', rubric: f.rubric || null, stage: f.stage,
  publish_date: f.publish_date || null, publish_time: f.publish_time || null, done: f.stage === 'published',
  ...(f.stage === 'published' ? metricsRow(f) : {})
});

export function ThreadModal({ post, onSave, onClose, onDelete }) {
  const [f, setF] = useState({ ...post, script: post.script || post.title });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const [copied, setCopied] = useState(false);
  return (
    <Modal title="Пост у Threads" onClose={onClose}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
        <label className="full">Текст<textarea className="field" rows={6} maxLength={500} required value={f.script} onChange={set('script')} /></label>
        <div className="full"><button type="button" className="btn ghost" onClick={async () => { try { await navigator.clipboard.writeText(f.script); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} }}>{copied ? 'Скопійовано' : 'Скопіювати текст'}</button></div>
        <label>Етап<select className="field" value={f.stage} onChange={set('stage')}>{STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Рубрика<select className="field" value={f.rubric || ''} onChange={set('rubric')}>{RUBRICS.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Дата<input className="field" type="date" value={f.publish_date} onChange={set('publish_date')} /></label>
        <label>Час<input className="field" type="time" value={f.publish_time} onChange={set('publish_time')} /></label>
        {f.stage === 'published' ? <MetricsFields f={f} setF={setF} keys={T_METRICS} /> : null}
        <div className="full between">
          {post.id ? <button type="button" className="btn link" onClick={onDelete}>Видалити</button> : <span />}
          <button className="btn" style={{ height: 32 }}>Зберегти</button>
        </div>
      </form>
    </Modal>
  );
}
