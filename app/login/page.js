'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, isConfigured } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!isConfigured) return setError('Портал ще не підключено до Supabase.');
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return setError('Невірна пошта або пароль');
    router.replace('/');
  }

  return (
    <div className="center-page">
      <form className="login" onSubmit={submit}>
        <div className="logo" style={{ border: 0, justifyContent: 'center' }}><b>KS</b><i>design</i></div>
        <label className="lbl">[ Пошта ]
          <input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="lbl">[ Пароль ]
          <input className="field" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error ? <p className="err" role="alert">{error}</p> : null}
        <button className="btn" style={{ height: 36, justifyContent: 'center' }} disabled={busy}>{busy ? 'Входжу…' : 'Увійти →'}</button>
      </form>
    </div>
  );
}
