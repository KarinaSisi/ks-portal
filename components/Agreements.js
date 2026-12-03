'use client';

import { useEffect, useRef, useState } from 'react';

// Editable bullet list: type straight into the block.
// Enter = new point, Backspace on an empty point = remove it. Saves when you leave a field.
export default function Agreements({ value, onSave }) {
  const toLines = (v) => (v || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const [lines, setLines] = useState(() => toLines(value));
  const refs = useRef([]);
  const focusNext = useRef(null);
  const box = useRef(null);

  // Take outside changes only while you're not typing in the list.
  useEffect(() => {
    if (!box.current || !box.current.contains(document.activeElement)) setLines(toLines(value));
  }, [value]);

  useEffect(() => {
    if (focusNext.current != null) {
      const el = refs.current[focusNext.current];
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
      focusNext.current = null;
    }
  });

  function commit(next) {
    const clean = next.map((s) => s.trim()).filter(Boolean);
    if (clean.join('\n') !== toLines(value).join('\n')) onSave(clean.join('\n'));
  }

  function setLine(i, v) {
    setLines((ls) => ls.map((l, j) => (j === i ? v : l)));
  }

  function onKey(e, i) {
    if (e.key === 'Enter') {
      e.preventDefault();
      const next = [...lines.slice(0, i + 1), '', ...lines.slice(i + 1)];
      setLines(next);
      focusNext.current = i + 1;
    } else if (e.key === 'Backspace' && lines[i] === '' && lines.length > 0) {
      e.preventDefault();
      const next = lines.filter((_, j) => j !== i);
      setLines(next);
      focusNext.current = Math.max(0, i - 1);
      commit(next);
    }
  }

  function add() {
    setLines((ls) => [...ls, '']);
    focusNext.current = lines.length;
  }

  return (
    <div className="agreements" ref={box}>
      <span className="mono-label">[ Домовленості ]</span>
      <ul>
        {lines.map((l, i) => (
          <li key={i}>
            <input
              ref={(el) => { refs.current[i] = el; }}
              value={l}
              placeholder="Нова домовленість"
              aria-label={`Домовленість ${i + 1}`}
              onChange={(e) => setLine(i, e.target.value)}
              onKeyDown={(e) => onKey(e, i)}
              onBlur={() => commit(lines)}
            />
          </li>
        ))}
      </ul>
      <button type="button" className="agreements-add" onClick={add}>+ Додати домовленість</button>
    </div>
  );
}
