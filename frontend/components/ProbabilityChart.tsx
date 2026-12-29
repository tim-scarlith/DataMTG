'use client';

import { useState, type PointerEvent } from 'react';
import { useI18n } from '@/lib/i18n';
import type { PickedCard } from '@/lib/session';
import { drawAllChance, drawChance, percent, wasDrawn } from '@/lib/stats';
import type { Game } from '@/lib/types';

const TURNS = 10;
const OPENING_HAND = 7;
const W = 480;
const H = 240;
const PAD = { top: 12, right: 36, bottom: 28, left: 52 };

const x = (turn: number) => PAD.left + ((turn - 1) / (TURNS - 1)) * (W - PAD.left - PAD.right);
const y = (value: number) => PAD.top + (1 - value / 100) * (H - PAD.top - PAD.bottom);

export default function ProbabilityChart({ cards, games }: { cards: PickedCard[]; games: Game[] }) {
  const { t } = useI18n();
  const [deckSize, setDeckSize] = useState(60);
  const [turn, setTurn] = useState(5);

  // Odds depend only on the number of copies: one line per count
  const lines = [1, 2, 3, 4].filter((n) => cards.some((card) => card.copies === n));
  // Going first there is no draw on turn 1
  const chance = (copies: number, atTurn: number) => drawChance(deckSize, copies, OPENING_HAND + atTurn - 1);

  function row(key: string, label: string, odds: (turn: number) => number, test: (game: Game) => boolean) {
    const drawn = { games: games.length, wins: games.filter(test).length };
    const observed = percent(drawn);
    return (
      <tr key={key}>
        <td>{label}</td>
        <td>{Math.round(odds(1))}%</td>
        <td>{Math.round(odds(5))}%</td>
        <td>{observed === null ? '—' : `${Math.round(observed)}% (${drawn.wins}/${drawn.games})`}</td>
      </tr>
    );
  }

  function move(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - box.left) / box.width) * W;
    const step = (W - PAD.left - PAD.right) / (TURNS - 1);
    setTurn(Math.min(TURNS, Math.max(1, Math.round((position - PAD.left) / step) + 1)));
  }

  return (
    <section className="card stack">
      <div>
        <h2>{t('probability')}</h2>
        <p className="muted">{t('probabilityHint')}</p>
      </div>
      {!lines.length ? (
        <p className="muted">{t('addCardsHint')}</p>
      ) : (
        <>
          <label className="inline">
            {t('deckOf')}
            <select value={deckSize} onChange={(event) => setDeckSize(Number(event.target.value))}>
              {[40, 60, 80, 100].map((size) => <option key={size}>{size}</option>)}
            </select>
          </label>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('probability')} onPointerMove={move} onPointerDown={move}>
            {[0, 25, 50, 75, 100].map((tick) => (
              <g key={tick}>
                <line className={tick ? 'grid' : 'axis'} x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} />
                <text x={PAD.left - 6} y={y(tick) + 4} textAnchor="end">{tick}%</text>
              </g>
            ))}
            {Array.from({ length: TURNS }, (_, i) => (
              <text key={i} x={x(i + 1)} y={H - 8} textAnchor="middle">{i + 1}</text>
            ))}
            <line className="axis" x1={x(turn)} x2={x(turn)} y1={PAD.top} y2={H - PAD.bottom} />
            {lines.map((copies) => (
              <g key={copies} className={`line-${copies}`}>
                <polyline
                  points={Array.from({ length: TURNS }, (_, i) => `${x(i + 1)},${y(chance(copies, i + 1))}`).join(' ')}
                />
                <circle cx={x(turn)} cy={y(chance(copies, turn))} r={5} />
                <text x={W - PAD.right + 8} y={y(chance(copies, TURNS)) + 4}>{copies}×</text>
              </g>
            ))}
          </svg>
          <ul className="legend" aria-live="polite">
            <li><b>{t('turn')} {turn}</b></li>
            {lines.map((copies) => (
              <li key={copies}>
                <i className={`series-${copies}`} />
                {copies}× {cards.filter((c) => c.copies === copies).map((c) => c.name).join(', ')}:{' '}
                <b>{Math.round(chance(copies, turn))}%</b>
              </li>
            ))}
          </ul>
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
                {cards.map((card) =>
                  row(card.name, `${card.copies}× ${card.name}`, (at) => chance(card.copies, at), (g) => wasDrawn(g, card.name)),
                )}
                {cards.length > 1 &&
                  row(
                    'all',
                    t('allTogether'),
                    (at) => drawAllChance(deckSize, cards.map((card) => card.copies), OPENING_HAND + at - 1),
                    (g) => cards.every((card) => wasDrawn(g, card.name)),
                  )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
