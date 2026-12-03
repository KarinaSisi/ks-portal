const base = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true
};

export const Icon = {
  mail: () => (
    <svg {...base}><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M4 7l8 6 8-6" /></svg>
  ),
  users: () => (
    <svg {...base}><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 19c0-3 3-5 6-5s6 2 6 5M15 14.5c3 0 6 1.5 6 4.5" /></svg>
  ),
  userPlus: () => (
    <svg {...base}><circle cx="10" cy="8" r="3.5" /><path d="M3 20c0-3.5 3-6 7-6M18 13v6M15 16h6" /></svg>
  ),
  mic: () => (
    <svg {...base}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M6 11a6 6 0 0 0 12 0M12 17v4" /></svg>
  ),
  monitor: () => (
    <svg {...base}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M9 20h6M12 16v4" /></svg>
  ),
  doc: () => (
    <svg {...base}><rect x="5" y="3" width="14" height="18" rx="3" /><path d="M9 9h6M9 13h4" /></svg>
  ),
  target: () => (
    <svg {...base}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="0.5" /></svg>
  ),
  sun: () => (
    <svg {...base}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" /></svg>
  ),
  at: () => (
    <svg {...base}><circle cx="12" cy="12" r="4" /><path d="M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-4 7.5" /></svg>
  ),
  wallet: () => (
    <svg {...base}><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M16 12.5h2M3 9h14a2 2 0 0 0-2-3" /></svg>
  ),
  dribbble: () => (
    <svg {...base}><circle cx="12" cy="12" r="9" /><path d="M5 6c4 3 9 4 15 3M3.5 13c5-2 10-1 13 6M8.5 3.7c3 4 5 9 6 16" /></svg>
  ),
  pinterest: () => (
    <svg {...base}><circle cx="12" cy="12" r="9" /><path d="M11 9.5c-1 4-2 8-2.5 10.5M10.5 14c3 1 6-1 6-4.5 0-2.5-2-4.5-4.5-4.5-3 0-5 2-5 4.5 0 1 .3 1.8.9 2.3" /></svg>
  ),
  behance: () => <span className="glyph">Bē</span>,
  linkedin: () => <span className="glyph">in</span>,
  search: () => (
    <svg {...base}><circle cx="11" cy="11" r="6" /><path d="M20 20l-4-4" /></svg>
  ),
  filter: () => (
    <svg {...base} width="14" height="14"><path d="M4 5h16l-6 7v6l-4 2v-8z" /></svg>
  ),
  plus: () => (
    <svg {...base} width="14" height="14"><path d="M12 5v14M5 12h14" /></svg>
  ),
  close: () => (
    <svg {...base} width="14" height="14"><path d="M6 6l12 12M18 6L6 18" /></svg>
  ),
  arrow: () => (
    <svg {...base} width="14" height="14"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
  ),
  chevronL: () => (
    <svg {...base} width="14" height="14"><path d="M15 6l-6 6 6 6" /></svg>
  ),
  chevronR: () => (
    <svg {...base} width="14" height="14"><path d="M9 6l6 6-6 6" /></svg>
  ),
  chevronD: () => (
    <svg {...base} width="12" height="12"><path d="M6 9l6 6 6-6" /></svg>
  ),
  trash: () => (
    <svg {...base} width="16" height="16"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>
  ),
  archive: () => (
    <svg {...base}><rect x="3" y="4" width="18" height="5" rx="1" /><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4" /></svg>
  ),
  play: () => (
    <svg {...base} width="14" height="14"><circle cx="12" cy="12" r="9" /><path d="M10 8.5l5 3.5-5 3.5z" /></svg>
  ),
  link: () => (
    <svg {...base} width="14" height="14"><path d="M7 17L17 7M9 7h8v8" /></svg>
  ),
  logout: () => (
    <svg {...base} width="16" height="16"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" /></svg>
  )
};
