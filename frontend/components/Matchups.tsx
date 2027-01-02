'use client';

import { useState } from 'react';
import { opponentDeck } from '@/lib/archetypes';
import { useI18n } from '@/lib/i18n';
import { matchups, percent, type Matchup } from '@/lib/stats';
import type { Match } from '@/lib/types';

const MIN_SAMPLE = 5;

// Best and worst opponent decks by match win rate
export default function Matchups({ matches }: { matches: Match[] }) {
  const { t } = useI18n();
  const [limit, setLimit] = useState(5);
  const all = matchups(matches, opponentDeck);
  const unknown = matches.length - all.reduce((sum, item) => sum + item.games, 0);
  const rate = (item: Matchup) => percent(item)!;
  // Each deck appears in one list only
  const worst = all.filter((item) => rate(item) < 50).sort((a, b) => rate(a) - rate(b) || b.games - a.games).slice(0, limit);
  const best = all.filter((item) => rate(item) >= 50).sort((a, b) => rate(b) - rate(a) || b.games - a.games).slice(0, limit);

  const list = (title: string, items: Matchup[], emptyText: string) => (
    <div className="stack">
      <h3>{title}</h3>
      {!items.length && <p className="muted">{emptyText}</p>}
      {items.map((item) => (
        <div key={item.name}>
          <b>{item.name}</b>
          <div className="bar-line">
            <div className="track"><div className="fill series-1" style={{ width: `${rate(item)}%` }} /></div>
            <span className="value">{Math.round(rate(item))}%</span>
          </div>
          <p className="muted small">{t(item.games === 1 ? 'wonMatch' : 'wonMatches', { ...item })}</p>
        </div>
      ))}
    </div>
  );

  return (
    <section className="card stack">
      <div>
        <h2>{t('matchups')}</h2>
        <p className="muted">{t('matchupsHint')}</p>
      </div>
      <label className="inline">
        {t('show')}
        <select value={limit} onChange={(event) => setLimit(Number(event.target.value))}>
          {[5, 10, 15].map((n) => <option key={n} value={n}>Top {n}</option>)}
        </select>
      </label>
      <div className="grid-2">
        {list(t('worstMatchups'), worst, t('noWorst'))}
        {list(t('bestMatchups'), best, t('noBest'))}
      </div>
      {unknown > 0 && <p className="muted small">{t('unknownCount', { count: unknown })}</p>}
      {[...worst, ...best].some((item) => item.games < MIN_SAMPLE) && <p className="notice small">{t('fewMatches')}</p>}
    </section>
  );
}
