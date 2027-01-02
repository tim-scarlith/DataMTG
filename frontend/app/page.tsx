'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  createUserWithEmailAndPassword, GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup,
} from 'firebase/auth';
import LanguageSwitch from '@/components/LanguageSwitch';
import ThemeToggle from '@/components/ThemeToggle';
import { auth } from '@/lib/firebase';
import { isTextKey, useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';

export default function LoginPage() {
  const { t } = useI18n();
  const { status, enterAsGuest } = useSession();
  const router = useRouter();
  const [isSignup, setIsSignup] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (['guest', 'account', 'error'].includes(status)) router.replace('/dashboard');
  }, [status, router]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const action = isSignup ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
    run(action(auth!, String(form.get('email')), String(form.get('password'))));
  }

  async function run(action: Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await action;
    } catch (e) {
      const code = (e as { code?: string }).code ?? 'unknown';
      // The user closed the Google window
      if (/popup-closed|cancelled-popup/.test(code)) return setBusy(false);
      // Same message for both, so it does not reveal which emails exist
      setError(/wrong-password|user-not-found/.test(code) ? 'auth/invalid-credential' : code);
    }
    setBusy(false);
  }

  if (status !== 'signedOut') return <p className="center">{t('loading')}</p>;

  return (
    <main className="login">
      <div className="row login-options">
        <LanguageSwitch />
        <ThemeToggle />
      </div>
      <div className="card stack">
        <div className="login-title">
          <img src="/logo.png" alt="" width={112} height={112} />
          <h1>Goblin Bomb Data</h1>
          <p className="muted">{t('tagline')}</p>
        </div>
        {auth ? (
          <form className="stack" onSubmit={submit}>
            <label>
              {t('email')}
              <input name="email" type="email" autoComplete="email" required />
            </label>
            <label>
              {t('password')}
              <input
                name="password"
                type="password"
                minLength={6}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                required
              />
            </label>
            {error && <p role="alert" className="error">{t(isTextKey(error) ? error : 'errorGeneric')}</p>}
            <button className="primary" disabled={busy}>{t(isSignup ? 'signup' : 'login')}</button>
            <button type="button" onClick={() => run(signInWithPopup(auth!, new GoogleAuthProvider()))}>
              {t('google')}
            </button>
            <p className="muted">
              {t(isSignup ? 'haveAccount' : 'noAccount')}{' '}
              <button type="button" className="link" onClick={() => { setIsSignup(!isSignup); setError(''); }}>
                {t(isSignup ? 'login' : 'signup')}
              </button>
            </p>
          </form>
        ) : (
          <p className="notice">{t('authUnavailable')}</p>
        )}
        <hr />
        <button onClick={enterAsGuest}>{t('guest')}</button>
        <p className="muted small">{t('guestHint')}</p>
      </div>
    </main>
  );
}
