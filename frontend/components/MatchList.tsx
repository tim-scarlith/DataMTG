'use client';

import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { archetypeNames, opponentDeck } from '@/lib/archetypes';
import { versionAt } from '@/lib/decks';
import { useSession } from '@/lib/session';
import type { Match, SeenCard } from '@/lib/types';

const names = (cards: SeenCard[]) =>
  [...cards].sort((a, b) => Number(a.land) - Number(b.land)).map((card) => card.name).join(', ');

export default function MatchList({ matches }: { matches: Match[] }) {
  const { t, locale } = useI18n();
  const { decks, removeMatch, updateMatch } = useSession();
  const [error, setError] = useState(false);
  const sorted = [...matches].sort((a, b) => b.playedAt.localeCompare(a.playedAt));

  const run = (action: Promise<unknown>) => {
    setError(false);
    action.catch(() => setError(true));
  };

  if (!sorted.length) return <p className="muted">{t('noMatches')}</p>;

  return (
    <>
      {error && <p role="alert" className="error">{t('errorGeneric')}</p>}
      <ul className="matches">
        {sorted.map((match) => {
          const deck = decks.find((item) => item.id === match.deckId);
          const rival = opponentDeck(match);
          const score = (result: string) => match.games.filter((game) => game.result === result).length;
          return (
            <li key={match.id}>
              <details>
                <summary>
                  <span className={`badge ${match.result}`}>{t(match.result)} {score('win')}–{score('loss')}</span>
                  <span className="grow">vs <b>{match.opponent}</b> · {rival ?? t('unknownDeck')}</span>
                  <span className="muted small">
                    {match.format} · {new Date(match.playedAt).toLocaleDateString(locale)} ·{' '}
                    {Math.round(match.durationMs / 60000)} min
                  </span>
                </summary>
                <div className="stack detail">
                  {match.games.map((game) => (
                    <div key={game.number}>
                      <h3>{t('game')} {game.number}: {t(game.result)}</h3>
                      <p>
                        {t(game.onPlay ? 'onPlay' : 'onDraw')} · {game.turns} {t('turns')} · {t('mulligans')}:{' '}
                        {t('me')} {game.myMulligans}, {t('rival')} {game.oppMulligans}
                        {game.endReason === 'concede' && ` · ${t('concede')}`}
                      </p>
                      <p><b>{t('cardsMine')}:</b> {names(game.mine)}</p>
                      <p><b>{t('cardsTheirs')}:</b> {names(game.theirs)}</p>
                    </div>
                  ))}
                  <form
                    className="row"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const value = String(new FormData(event.currentTarget).get('rival')).trim();
                      run(updateMatch(match.id, { opponentDeck: value || null }));
                    }}
                  >
                    <label className="inline">
                      {t('opponentDeck')}
                      <input key={rival} name="rival" defaultValue={rival ?? ''} maxLength={100} list={`rivals-${match.id}`} />
                    </label>
                    <datalist id={`rivals-${match.id}`}>
                      {archetypeNames(match.format).map((name) => <option key={name} value={name} />)}
                    </datalist>
                    <button>{t('correct')}</button>
                  </form>
                  <div className="row between">
                    {decks.length > 0 && <div className="row"><label className="inline">
                      {t('deck')}
                      <select
                        value={deck?.id ?? ''}
                        onChange={(event) => {
                          const next = decks.find((item) => item.id === event.target.value);
                          run(updateMatch(match.id, {
                            deckId: next?.id ?? null,
                            deckVersion: next ? versionAt(next, match.playedAt).number : null,
                          }));
                        }}
                      >
                        <option value="">{t('noDeck')}</option>
                        {decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name}</option>)}
                      </select>
                    </label>
                    {deck && deck.versions.length > 1 && (
                      <label className="inline">
                        {t('versionLabel')}
                        <select
                          value={match.deckVersion ?? ''}
                          onChange={(event) => run(updateMatch(match.id, { deckVersion: Number(event.target.value) }))}
                        >
                          {deck.versions.map(({ number }) => <option key={number} value={number}>{number}</option>)}
                        </select>
                      </label>
                    )}</div>}
                    <button
                      className="danger"
                      onClick={() => confirm(t('confirmDelete')) && run(removeMatch(match.id))}
                    >
                      {t('delete')}
                    </button>
                  </div>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </>
  );
}
