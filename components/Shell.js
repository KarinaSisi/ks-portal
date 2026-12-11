'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isConfigured } from '@/lib/supabase';
import { Icon } from './Icons';

const WORK = [
  { href: '/lidgen', label: 'Лідген', icon: 'mail' },
  { href: '/clients', label: 'Клієнти [ сайти ]', icon: 'users' },
  { href: '/curator', label: 'Кураторство [ Даша ]', icon: 'userPlus' },
  // Тимчасово приховано: { href: '/course', label: 'Моє навчання [ план ]', icon: 'mic' },
  { href: '/portfolio/behance', label: 'Behance', icon: 'behance' },
  { href: '/portfolio/linkedin', label: 'LinkedIn', icon: 'linkedin' },
  { href: '/portfolio/dribbble', label: 'Dribbble', icon: 'dribbble' },
  { href: '/portfolio/pinterest', label: 'Pinterest', icon: 'pinterest' },
  { href: '/soon/site', label: 'Мій сайт', icon: 'monitor', disabled: true },
  { href: '/soon/consult', label: 'Консультації', icon: 'users', disabled: true },
  { href: '/soon/guide', label: 'Гайд', icon: 'doc', disabled: true }
];

const PERSONAL = [
  { href: '/today', label: 'Сьогодні', icon: 'sun' },
  { href: '/goal', label: 'Ціль: 5K', icon: 'target' },
  {
    href: '/instagram/plan', label: 'Instagram', icon: 'mic', match: ['/instagram'],
    children: [
      { href: '/instagram/plan', label: 'Контент - план' },
      { href: '/instagram/ideas', label: 'Банк ідей' },
      { href: '/instagram/stories', label: 'Сторітеллінг' },
      { href: '/instagram/stats', label: 'Статистика' }
    ]
  },
  {
    href: '/threads', label: 'Threads', icon: 'at', match: ['/threads'],
    children: [
      { href: '/threads', label: 'Пости' },
      { href: '/threads/ideas', label: 'Банк ідей' },
      { href: '/threads/stats', label: 'Статистика' }
    ]
  },
  { href: '/finance', label: 'Фінанси', icon: 'wallet' }
];

// Who is looking: the owner (Karina) or a guest who only sees «Кураторство» (Даша).
const RoleContext = createContext({ guest: false, owner: null });
export const useRole = () => useContext(RoleContext);
const GUEST_HOME = '/curator';
const OWNER_EMAIL = (process.env.NEXT_PUBLIC_OWNER_EMAIL || 'sitnikovawrk@gmail.com').toLowerCase();
// Remembered across page switches, so moving between sections doesn't show the loading screen again.
let cachedRole = null;

function inGroup(item, path) {
  return (item.match || []).some((m) => path.startsWith(m));
}

// A section with sub-pages: its sub-items show only while you're inside that section.
function NavGroup({ item, path }) {
  const inside = inGroup(item, path);
  return (
    <>
      <NavItem item={item} path={path} active={inside} />
      {inside ? item.children.map((c) => <NavItem key={c.href} item={{ ...c, sub: true }} path={path} />) : null}
    </>
  );
}

function NavItem({ item, path, active: forced }) {
  const active = forced ?? (item.sub ? path === item.href : path.startsWith(item.href));
  const cls = [item.sub ? 'sub' : '', active ? 'active' : '', item.disabled ? 'disabled' : ''].join(' ');
  const I = item.icon ? Icon[item.icon] : null;
  return (
    <Link href={item.href} className={cls} aria-current={active ? 'page' : undefined}>
      {I ? <I /> : null}
      <span>{item.label}</span>
    </Link>
  );
}

// Pages still wrap themselves in <Shell>; the real frame (sidebar + login check) lives once in the root layout,
// so switching sections never unmounts it.
export default function Shell({ children }) {
  return children;
}

const FRAMELESS = ['/login'];

export function AppFrame({ children }) {
  const path = usePathname();
  if (FRAMELESS.some((p) => path.startsWith(p))) return children;
  return <Frame path={path}>{children}</Frame>;
}

function Frame({ children, path }) {
  const router = useRouter();
  const [ready, setReady] = useState(!!cachedRole);
  const [role, setRole] = useState(cachedRole || { guest: false, owner: null });

  useEffect(() => {
    if (!isConfigured) { setReady(true); return; }
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) { cachedRole = null; router.replace('/login'); return; }
      if (cachedRole) return; // already checked on an earlier page
      // Only the owner's account sees the whole portal. Any other account is a guest who sees «Кураторство» only
      // (its data comes from the curator_members link; without a link the section just stays empty).
      const me = data.session.user;
      const isOwner = (me.email || '').toLowerCase() === OWNER_EMAIL;
      if (isOwner) cachedRole = { guest: false, owner: me.id };
      else {
        const { data: link } = await supabase.from('curator_members').select('owner').eq('member', me.id).limit(1).maybeSingle();
        cachedRole = { guest: true, owner: link?.owner || null };
      }
      setRole(cachedRole);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (!session) { cachedRole = null; router.replace('/login'); }
    });
    return () => sub.subscription.unsubscribe();
  }, [router]);

  useEffect(() => {
    try { localStorage.setItem('ks:last', path); } catch {}
  }, [path]);

  useEffect(() => {
    if (ready && role.guest && !path.startsWith(GUEST_HOME)) router.replace(GUEST_HOME);
  }, [ready, role.guest, path, router]);

  if (!isConfigured) {
    return (
      <div className="center-page">
        <div className="login">
          <p className="card-title">Портал ще не підключено до бази</p>
          <p className="muted2">Додай NEXT_PUBLIC_SUPABASE_URL і NEXT_PUBLIC_SUPABASE_ANON_KEY у налаштуваннях Vercel (Environment Variables) і перезапусти деплой.</p>
        </div>
      </div>
    );
  }

  if (!ready || (role.guest && !path.startsWith(GUEST_HOME))) return <div className="loading">Завантаження…</div>;

  // Guest (Даша): no sidebar at all — just the curator space, with a small logout in the corner
  if (role.guest) {
    return (
      <div className="shell guest">
        <main className="main"><RoleContext.Provider value={role}>{children}</RoleContext.Provider></main>
        <button type="button" className="logout guest-logout" onClick={() => supabase.auth.signOut()}>
          <Icon.logout /> Вийти
        </button>
      </div>
    );
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link href="/" className="logo"><b>KS</b><i>design</i></Link>
        <div className="nav-label">[ Робота ]</div>
        <nav className="nav" aria-label="Робота">
          {(role.guest ? WORK.filter((i) => i.href === GUEST_HOME) : WORK).map((i) => <NavItem key={i.href} item={i} path={path} />)}
        </nav>
        {role.guest ? null : <div className="nav-label">[ Особисте ]</div>}
        {role.guest ? null : <nav className="nav" aria-label="Особисте">
          {PERSONAL.map((i) => (i.children ? <NavGroup key={i.label} item={i} path={path} /> : <NavItem key={i.label} item={i} path={path} />))}
        </nav>}
        <button type="button" className="logout" onClick={() => supabase.auth.signOut()}>
          <Icon.logout /> Вийти
        </button>
      </aside>
      <main className="main"><RoleContext.Provider value={role}>{children}</RoleContext.Provider></main>
    </div>
  );
}
