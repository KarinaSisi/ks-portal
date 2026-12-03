'use client';

import { useEffect } from 'react';
import { Icon } from './Icons';

export default function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="between">
          <h2 className="card-title">{title}</h2>
          <button type="button" className="icon-btn" aria-label="Закрити" onClick={onClose}><Icon.close /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
