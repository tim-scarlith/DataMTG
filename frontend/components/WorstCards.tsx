'use client';

import { Fragment, useState } from 'react';
import { opponentDeck } from '@/lib/archetypes';
import { useI18n } from '@/lib/i18n';
import { worstCards } from '@/lib/stats';
import type { Match } from '@/lib/types';

export default function WorstCards({ matches }: { matches: Match[] }) {
  const { t } = useI18n();
  const [limit, setLimit] = useState(10);
  const [lands, setLands] = useState(false);
  const cards = worstCards(matches, lands, opponentDeck).slice(0, limit);
  const max = cards[0]?.losses ?? 1;

  return (
    <section className="card stack">
      <div>
        <h2>{t('worst')}</h2>
        <p className="muted">{t('worstHint')}</p>
      </div>
      <div className="row">
        <label className="inline">
          {t('show')}
          <select value={limit} onChange={(event) => setLimit(Number(event.target.value))}>
            {[5, 10, 30, 60].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <label className="inline">
          <input type="checkbox" checked={lands} onChange={(event) => setLands(event.target.checked)} />
          {t('includeLands')}
        </label>
      </div>
      {!cards.length ? (
        <p className="muted">{t('noLosses')}</p>
      ) : (
        <table className="worst">
          <thead>
            <tr><th>{t('card')}</th><th>{t('losses')}</th><th>{t('lossRate')}</th></tr>
          </thead>
          <tbody>
            {cards.map((card) => (
              <Fragment key={card.name}>
                <tr>
                  <td>{card.name}</td>
                  <td>
                    <div className="bar-line">
                      <div className="track">
                        <div className="fill series-1" style={{ width: `${(card.losses / max) * 100}%` }} />
                      </div>
                      <span className="value">{card.losses}</span>
                    </div>
                  </td>
                  <td>{Math.round((card.losses / card.games) * 100)}% <span className="muted small">({card.losses}/{card.games})</span></td>
                </tr>
                <tr className="card-decks">
                  <td colSpan={3} className="muted small">
                    {t('seenIn')}:{' '}
                    {[...card.decks]
                      .sort((a, b) => Number(a[0] === null) - Number(b[0] === null) || b[1] - a[1])
                      .map(([deck, count]) => `${deck ?? t('unknownDeck')} (${count})`)
                      .join(', ')}
                  </td>
                </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
