'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import AppShell from '@/components/AppShell';
import DeckForm from '@/components/DeckForm';
import DeckHistory from '@/components/DeckHistory';
import DeleteFromDate from '@/components/DeleteFromDate';
import MatchPanel from '@/components/MatchPanel';
import StatsPanel from '@/components/StatsPanel';
import Tabs from '@/components/Tabs';
import { MAX_DECK_MATCHES } from '@/lib/decks';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { percent, winRate } from '@/lib/stats';
import type { Deck } from '@/lib/types';

export default function DecksPage() {
  return <Suspense><Decks /></Suspense>;
}

// /decks lists every deck; /decks?id=... shows one profile
function Decks() {
  const id = useSearchParams().get('id');
  const { status, decks } = useSession();
  const router = useRouter();
  const deck = decks.find((item) => item.id === id);

  // Decks are saved data: accounts only
  useEffect(() => {
    if (status === 'guest') router.replace('/dashboard');
  }, [status, router]);
  if (status === 'guest') return null;

  return (
    <AppShell back={deck ? '/decks' : undefined} deck={deck} noUpload={!deck}>
      {deck ? <DeckProfile key={deck.id} deck={deck} /> : <DeckList />}
    </AppShell>
  );
}

function DeckList() {
  const { t } = useI18n();
  const { decks, matches } = useSession();
  const router = useRouter();
  const [name, setName] = useState('');
  const [format, setFormat] = useState('');
  const shown = decks
    .filter((deck) => (!format || deck.format === format) && deck.name.toLowerCase().includes(name.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="grid-2">
      <section className="card stack">
        <h1>{t('decks')}</h1>
        {decks.length > 0 && (
          <div className="row">
            <input
              className="grow"
              type="search"
              value={name}
              placeholder={t('searchDeck')}
              aria-label={t('searchDeck')}
              onChange={(event) => setName(event.target.value)}
            />
            <select aria-label={t('format')} value={format} onChange={(event) => setFormat(event.target.value)}>
              <option value="">{t('allFormats')}</option>
              {[...new Set(decks.map((deck) => deck.format))].sort().map((item) => <option key={item}>{item}</option>)}
            </select>
          </div>
        )}
        {!shown.length && <p className="muted">{t(decks.length ? 'noDecksFound' : 'noDecks')}</p>}
        <ul className="matches">
          {shown.map((deck) => {
            const rate = winRate(matches.filter((match) => match.deckId === deck.id));
            return (
              <li key={deck.id}>
                <Link className="deck-link" href={`/decks?id=${deck.id}`}>
                  <b className="grow">{deck.name}</b>
                  <span className="muted small">
                    {deck.format} · {rate.games ? `${Math.round(percent(rate)!)}% (${rate.wins}/${rate.games})` : t('noMatchesYet')}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="card stack">
        <h2>{t('newDeck')}</h2>
        <DeckForm onSaved={(id) => router.push(`/decks?id=${id}`)} />
      </section>
    </div>
  );
}

function DeckProfile({ deck }: { deck: Deck }) {
  const { t } = useI18n();
  const { matches, removeDeck } = useSession();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [version, setVersion] = useState(0); // 0 = all
  const [error, setError] = useState(false);
  const own = matches.filter((match) => match.deckId === deck.id);
  const shown = own.filter((match) => !version || match.deckVersion === version);

  async function remove() {
    if (!confirm(t('confirmDeleteDeck'))) return;
    try {
      await removeDeck(deck.id);
      router.replace('/decks');
    } catch {
      setError(true);
    }
  }

  return (
    <>
      <section className="card stack">
        <div className="row between">
          <div>
            <h1>{deck.name}</h1>
            <p className="muted">{deck.format}</p>
            <p className="muted small">{t('storedMatches', { count: own.length, max: MAX_DECK_MATCHES })}</p>
          </div>
          <div className="row">
            <button onClick={() => setEditing(!editing)}>{t(editing ? 'cancel' : 'edit')}</button>
            <button className="danger" onClick={remove}>{t('delete')}</button>
          </div>
        </div>
        {error && <p role="alert" className="error">{t('errorGeneric')}</p>}
        {editing && <DeckForm deck={deck} onSaved={() => setEditing(false)} />}
        {own.length > 0 && <DeleteFromDate matches={own} />}
        {deck.versions.length > 1 && (
          <label className="inline">
            {t('versionLabel')}
            <select value={version} onChange={(event) => setVersion(Number(event.target.value))}>
              <option value={0}>{t('allVersions')}</option>
              {deck.versions.map(({ number }) => <option key={number} value={number}>{number}</option>)}
            </select>
          </label>
        )}
      </section>
      <Tabs
        tabs={[
          {
            label: t('stats'),
            content: shown.length
              ? <StatsPanel matches={shown} scope={deck.id} deck={deck} />
              : <section className="card"><p>{t('deckNoMatches')}</p></section>,
          },
          { label: `${t('matches')} (${shown.length})`, content: <MatchPanel matches={shown} hideDeck /> },
          { label: `${t('history')} (${deck.versions.length})`, content: <DeckHistory deck={deck} /> },
        ]}
      />
    </>
  );
}
