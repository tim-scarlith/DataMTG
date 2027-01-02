'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import LanguageSwitch from './LanguageSwitch';
import ThemeToggle from './ThemeToggle';
import UploadButton from './UploadButton';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import type { Deck } from '@/lib/types';

const pages = ['dashboard', 'matches', 'decks', 'meta'] as const;

interface Props {
  children: ReactNode;
  back?: string;
  deck?: Deck; // uploads on this page go to this deck
  noUpload?: boolean;
}

export default function AppShell({ children, back = '/dashboard', deck, noUpload }: Props) {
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
          {path !== '/dashboard' && <Link className="button" href={back}>← {t('back')}</Link>}
          <strong className="brand">
            <img src="/logo.png" alt="Goblin Bomb Data" width={36} height={36} />
            <span>Goblin Bomb Data</span>
          </strong>
          <nav>
            {pages.filter((page) => page !== 'decks' || status !== 'guest').map((page) => (
              <Link key={page} href={`/${page}`} aria-current={path === `/${page}` ? 'page' : undefined}>
                {t(page)}
              </Link>
            ))}
          </nav>
          <LanguageSwitch />
          <ThemeToggle />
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
            {!noUpload && <UploadButton deck={deck} />}
            {children}
          </>
        )}
      </main>
    </>
  );
}
