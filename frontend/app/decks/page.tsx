'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import AppShell from '@/components/AppShell';
import DeckForm from '@/components/DeckForm';
import DeckHistory from '@/components/DeckHistory';
import MatchList from '@/components/MatchList';
import StatsPanel from '@/components/StatsPanel';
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
    <AppShell back={deck ? '/decks' : undefined} deck={deck}>
      {deck ? <DeckProfile key={deck.id} deck={deck} /> : <DeckList />}
    </AppShell>
  );
}

function DeckList() {
  const { t } = useI18n();
  const { decks, matches } = useSession();
  const router = useRouter();

  return (
    <div className="grid-2">
      <section className="card stack">
        <h1>{t('decks')}</h1>
        {!decks.length && <p className="muted">{t('noDecks')}</p>}
        <ul className="matches">
          {[...decks].sort((a, b) => a.name.localeCompare(b.name)).map((deck) => {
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
          </div>
          <div className="row">
            <button onClick={() => setEditing(!editing)}>{t(editing ? 'cancel' : 'edit')}</button>
            <button className="danger" onClick={remove}>{t('delete')}</button>
          </div>
        </div>
        {error && <p role="alert" className="error">{t('errorGeneric')}</p>}
        {editing && <DeckForm deck={deck} onSaved={() => setEditing(false)} />}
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
      {shown.length ? (
        <>
          <StatsPanel matches={shown} scope={deck.id} deck={deck} />
          <section className="card stack">
            <h2>{t('matches')}</h2>
            <MatchList matches={shown} />
          </section>
        </>
      ) : (
        <section className="card"><p>{t('deckNoMatches')}</p></section>
      )}
      <DeckHistory deck={deck} />
    </>
  );
}
