'use client';

import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import type { PickedCard } from '@/lib/session';
import { drawChance, percent, wasDrawn } from '@/lib/stats';
import type { Game } from '@/lib/types';

const TURNS = Array.from({ length: 10 }, (_, i) => i + 1);
const OPENING_HAND = 7;

interface Props {
  cards: PickedCard[];
  games: Game[];
  fixedDeckSize?: number;
}

export default function ProbabilityChart({ cards, games, fixedDeckSize }: Props) {
  const { t } = useI18n();
  const [chosenSize, setChosenSize] = useState(60);
  const deckSize = fixedDeckSize ?? chosenSize;

  // Going first there is no draw on turn 1
  const chance = (copies: number, turn: number) => Math.round(drawChance(deckSize, copies, OPENING_HAND + turn - 1));

  return (
    <section className="card stack">
      <div>
        <h2>{t('probability')}</h2>
        <p className="muted">{t('probabilityHint')}</p>
      </div>
      {!cards.length ? (
        <p className="muted">{t('addCardsHint')}</p>
      ) : (
        <>
          {fixedDeckSize ? (
            <p>{t('deckOf')}: <b>{fixedDeckSize}</b></p>
          ) : (
            <label className="inline">
              {t('deckOf')}
              <select value={chosenSize} onChange={(event) => setChosenSize(Number(event.target.value))}>
                {[40, 60, 80, 100].map((size) => <option key={size}>{size}</option>)}
              </select>
            </label>
          )}
          {cards.map((card) => (
            <div key={card.name} className="impact">
              <h3>{card.copies}× {card.name}</h3>
              <ol className="columns" aria-label={`${t('probability')}: ${card.name}`}>
                {TURNS.map((turn) => (
                  <li key={turn} aria-label={`${t('turn')} ${turn}: ${chance(card.copies, turn)}%`}>
                    <div className="column">
                      <span>{chance(card.copies, turn)}%</span>
                      <div className="series-1" style={{ height: `${chance(card.copies, turn)}%` }} />
                    </div>
                    <span className="muted">{turn}</span>
                  </li>
                ))}
              </ol>
              <p className="muted small axis-title">{t('turn')}</p>
            </div>
          ))}
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>{t('card')}</th>
                  <th>{t('openingHand')}</th>
                  <th>{t('byTurn5')}</th>
                  <th>{t('observed')}</th>
                </tr>
              </thead>
              <tbody>
                {cards.map((card) => {
                  const drawn = { games: games.length, wins: games.filter((game) => wasDrawn(game, card.name)).length };
                  const observed = percent(drawn);
                  return (
                    <tr key={card.name}>
                      <td>{card.copies}× {card.name}</td>
                      <td>{chance(card.copies, 1)}%</td>
                      <td>{chance(card.copies, 5)}%</td>
                      <td>{observed === null ? '—' : `${Math.round(observed)}% (${drawn.wins}/${drawn.games})`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
