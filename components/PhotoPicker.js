'use client';

import { useRef, useState } from 'react';
import { uploadCover } from '@/lib/upload';

// Pick a photo from the computer (or drop it in); shows a preview and returns the uploaded URL.
export default function PhotoPicker({ value, onChange, label = 'Обкладинка' }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [over, setOver] = useState(false);

  async function take(file) {
    if (!file) return;
    setBusy(true); setErr('');
    try { onChange(await uploadCover(file)); } catch (e) { setErr(e.message); }
    setBusy(false);
  }

  return (
    <div className="full" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span className="lbl">{label}</span>
      <div
        role="button" tabIndex={0} aria-label="Завантажити фото"
        onClick={() => input.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click(); } }}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); }}
        style={{
          aspectRatio: '2.4 / 1', borderRadius: 2, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          border: `1px dashed ${over ? 'var(--white)' : 'var(--line)'}`,
          background: value ? `center / cover url(${value})` : 'var(--field)', color: 'var(--gray)', fontSize: 11
        }}>
        {busy ? <span className="tag">Завантажую…</span> : value ? null : <span>+ Перетягни фото сюди або натисни, щоб вибрати</span>}
      </div>
      <div className="row" style={{ gap: 12 }}>
        <button type="button" className="btn ghost" disabled={busy} onClick={() => input.current?.click()}>{value ? 'Замінити фото' : 'Вибрати фото'}</button>
        {value ? <button type="button" className="btn link" onClick={() => onChange('')}>Прибрати</button> : null}
        {err ? <span className="red" style={{ fontSize: 11 }}>{err}</span> : null}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}
