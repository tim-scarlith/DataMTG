'use client';

import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import type { Match, SeenCard } from '@/lib/types';

const names = (cards: SeenCard[]) =>
  [...cards].sort((a, b) => Number(a.land) - Number(b.land)).map((card) => card.name).join(', ');

export default function MatchList({ matches }: { matches: Match[] }) {
  const { t, locale } = useI18n();
  const { decks, remove, setMatchDeck } = useSession();
  const [error, setError] = useState(false);
  const sorted = [...matches].sort((a, b) => b.playedAt.localeCompare(a.playedAt));

  const run = (action: Promise<void>) => {
    setError(false);
    action.catch(() => setError(true));
  };

  if (!sorted.length) return <p className="muted">{t('noMatches')}</p>;

  return (
    <>
      {error && <p role="alert" className="error">{t('errorGeneric')}</p>}
      <ul className="matches">
        {sorted.map((match) => {
          const score = (result: string) => match.games.filter((game) => game.result === result).length;
          return (
            <li key={match.id}>
              <details>
                <summary>
                  <span className={`badge ${match.result}`}>{t(match.result)} {score('win')}–{score('loss')}</span>
                  <span className="grow">vs <b>{match.opponent}</b></span>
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
                  <div className="row between">
                    <label className="inline">
                      {t('deck')}
                      <select
                        value={decks.some((deck) => deck.id === match.deckId) ? match.deckId! : ''}
                        onChange={(event) => run(setMatchDeck(match.id, event.target.value || null))}
                      >
                        <option value="">{t('noDeck')}</option>
                        {decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.name}</option>)}
                      </select>
                    </label>
                    <button
                      className="danger"
                      onClick={() => confirm(t('confirmDelete')) && run(remove('matches', match.id))}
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
