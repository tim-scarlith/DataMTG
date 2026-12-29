'use client';

import { useState } from 'react';
import AppShell from '@/components/AppShell';
import MatchList from '@/components/MatchList';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';

export default function MatchesPage() {
  return <AppShell><Matches /></AppShell>;
}

function Matches() {
  const { t } = useI18n();
  const { matches } = useSession();
  const [result, setResult] = useState('');

  return (
    <section className="card stack">
      <div className="row between">
        <h1>{t('matches')}</h1>
        <select aria-label={t('result')} value={result} onChange={(event) => setResult(event.target.value)}>
          <option value="">{t('allMatches')}</option>
          {(['win', 'loss', 'draw'] as const).map((key) => <option key={key} value={key}>{t(key)}</option>)}
        </select>
      </div>
      <MatchList matches={matches.filter((match) => !result || match.result === result)} />
    </section>
  );
}
