'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Opens the section that was open last time.
export default function Home() {
  const router = useRouter();
  useEffect(() => {
    let last = '/lidgen';
    try { last = localStorage.getItem('ks:last') || '/lidgen'; } catch {}
    if (last === '/' || last === '/login' || last.startsWith('/course')) last = '/lidgen';
    router.replace(last);
  }, [router]);
  return <div className="loading">Завантаження…</div>;
}
