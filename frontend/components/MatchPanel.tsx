'use client';

import { useState } from 'react';
import MatchList from './MatchList';
import { playedBetween } from '@/lib/decks';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import type { Match } from '@/lib/types';

const noFilters = { result: '', format: '', deck: '', from: '', to: '' };
const NO_DECK = 'none';

interface Props {
  matches: Match[];
  allFilters?: boolean; // also by format and my deck
  hideDeck?: boolean;
}

// Every match in one list, filtered by result, date, format and my deck
export default function MatchPanel({ matches, allFilters, hideDeck }: Props) {
  const { t } = useI18n();
  const { decks } = useSession();
  const [filters, setFilters] = useState(noFilters);
  const { result, format, deck, from, to } = filters;
  const deckOf = (match: Match) => decks.find((item) => item.id === match.deckId)?.id ?? NO_DECK;
  const shown = playedBetween(matches, from, to).filter((match) =>
    (!result || match.result === result) && (!format || match.format === format) && (!deck || deckOf(match) === deck));

  return (
    <section className="card stack">
      <h2>{t('matches')} ({shown.length})</h2>
      <div className="row">
        {allFilters && (
          <label className="inline">
            {t('format')}
            <select value={format} onChange={(event) => setFilters({ ...filters, format: event.target.value })}>
              <option value="">{t('allFormats')}</option>
              {[...new Set(matches.map((match) => match.format))].sort().map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
        )}
        {allFilters && decks.length > 0 && (
          <label className="inline">
            {t('myDeck')}
            <select value={deck} onChange={(event) => setFilters({ ...filters, deck: event.target.value })}>
              <option value="">{t('allDecks')}</option>
              {decks.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              <option value={NO_DECK}>{t('noDeck')}</option>
            </select>
          </label>
        )}
        <label className="inline">
          {t('result')}
          <select value={result} onChange={(event) => setFilters({ ...filters, result: event.target.value })}>
            <option value="">{t('allMatches')}</option>
            {(['win', 'loss', 'draw'] as const).map((key) => <option key={key} value={key}>{t(key)}</option>)}
          </select>
        </label>
        {(['from', 'to'] as const).map((key) => (
          <label key={key} className="inline">
            {t(key)}
            <input
              type="date"
              max="9999-12-31"
              value={filters[key]}
              onChange={(event) => setFilters({ ...filters, [key]: event.target.value })}
            />
          </label>
        ))}
        {Object.values(filters).some(Boolean) && <button onClick={() => setFilters(noFilters)}>{t('clearFilters')}</button>}
      </div>
      <MatchList matches={shown} hideDeck={hideDeck} />
    </section>
  );
}
