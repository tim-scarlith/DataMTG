'use client';

import { useState } from 'react';
import AppShell from '@/components/AppShell';
import MatchPanel from '@/components/MatchPanel';
import StatsPanel from '@/components/StatsPanel';
import Tabs from '@/components/Tabs';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';

export default function DashboardPage() {
  // With an account, matches are uploaded in their deck or in the match list
  const { isAccount } = useSession();
  return <AppShell noUpload={isAccount}><Dashboard /></AppShell>;
}

function Dashboard() {
  const { t } = useI18n();
  const { isAccount, matches, decks } = useSession();
  const [format, setFormat] = useState('');
  const [deckId, setDeckId] = useState('');

  if (!matches.length) {
    return <section className="card"><p>{t(isAccount ? 'emptyAccount' : 'empty')}</p><p className="muted">{t('whereReplays')}</p></section>;
  }

  const shown = matches.filter((m) => (!format || m.format === format) && (!deckId || m.deckId === deckId));

  return (
    <>
      <div className="row">
        <label className="inline">
          {t('format')}
          <select value={format} onChange={(event) => setFormat(event.target.value)}>
            <option value="">{t('allFormats')}</option>
            {[...new Set(matches.map((m) => m.format))].sort().map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        {decks.length > 0 && (
          <label className="inline">
            {t('deck')}
            <select value={deckId} onChange={(event) => setDeckId(event.target.value)}>
              <option value="">{t('allDecks')}</option>
              {decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name}</option>)}
            </select>
          </label>
        )}
      </div>
      <Tabs
        tabs={[
          {
            label: t('stats'),
            content: <StatsPanel matches={shown} scope={deckId || 'all'} deck={decks.find((deck) => deck.id === deckId)} />,
          },
          { label: `${t('matches')} (${shown.length})`, content: <MatchPanel matches={shown} /> },
        ]}
      />
    </>
  );
}
