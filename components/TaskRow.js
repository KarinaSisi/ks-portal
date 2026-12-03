'use client';

import { Icon } from './Icons';
import { deadline } from '@/lib/dates';

// One task line: checkbox, title (+ deadline label), optional tag, date field, delete.
export default function TaskRow({ task, tag, showLabel = true, onToggle, onDate, onDelete }) {
  const d = deadline(task.due);
  const tone = task.done ? '' : d.tone === 'late' ? 'late' : d.tone === 'today' ? 'today' : '';
  return (
    <div className="list-row" style={{ gridTemplateColumns: `30px minmax(0, 1fr)${tag ? ' auto' : ''} 112px 26px`, minHeight: 56 }}>
      <button type="button" className="check-hit" onClick={onToggle} aria-label={task.done ? `Повернути: ${task.title}` : `Зроблено: ${task.title}`}>
        <span className={`check${task.done ? ' on' : ''}`}>{task.done ? '✓' : ''}</span>
      </button>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
        <span style={{ fontSize: 13, textDecoration: task.done ? 'line-through' : 'none', color: task.done ? 'var(--gray)' : 'var(--white)' }}>{task.title}</span>
        {showLabel && !task.done ? (
          <span style={{ fontSize: 10.5 }} className={d.tone === 'late' ? 'red' : d.tone === 'today' ? 'green' : 'muted'}>{d.label}</span>
        ) : null}
      </div>
      {tag ? <span className="tag">{tag}</span> : null}
      <input type="date" className={`date ${tone}`} value={task.due || ''} onChange={(e) => onDate(e.target.value || null)} aria-label={`Дедлайн: ${task.title}`} />
      <button type="button" className="icon-btn" onClick={onDelete} aria-label={`Видалити: ${task.title}`}><Icon.close /></button>
    </div>
  );
}
