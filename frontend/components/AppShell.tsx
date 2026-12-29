'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import LanguageSwitch from './LanguageSwitch';
import UploadButton from './UploadButton';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';

const pages = ['dashboard', 'matches', 'decks'] as const;

export default function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { status, exit, reload } = useSession();
  const path = usePathname().replace(/\/$/, '');
  const router = useRouter();

  useEffect(() => {
    if (status === 'signedOut') router.replace('/');
  }, [status, router]);

  if (status === 'loading' || status === 'signedOut') return <p className="center">{t('loading')}</p>;

  return (
    <>
      <header>
        <div className="bar">
          {path !== '/dashboard' && <Link className="button" href="/dashboard">← {t('back')}</Link>}
          <strong className="brand">DataMTG</strong>
          <nav>
            {pages.map((page) => (
              <Link key={page} href={`/${page}`} aria-current={path === `/${page}` ? 'page' : undefined}>
                {t(page)}
              </Link>
            ))}
          </nav>
          <LanguageSwitch />
          <button onClick={exit}>{t('exit')}</button>
        </div>
      </header>
      <main className="page">
        {status === 'error' ? (
          <div className="card stack" role="alert">
            <p>{t('loadError')}</p>
            <button onClick={reload}>{t('retry')}</button>
          </div>
        ) : (
          <>
            {status === 'guest' && <p className="notice">{t('guestBanner')}</p>}
            <UploadButton />
            {children}
          </>
        )}
      </main>
    </>
  );
}
