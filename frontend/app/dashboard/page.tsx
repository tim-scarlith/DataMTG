'use client';

import { useState } from 'react';
import AppShell from '@/components/AppShell';
import CardPicker from '@/components/CardPicker';
import ImpactChart, { type ImpactRow } from '@/components/ImpactChart';
import MatchList from '@/components/MatchList';
import ProbabilityChart from '@/components/ProbabilityChart';
import WorstCards from '@/components/WorstCards';
import { useI18n } from '@/lib/i18n';
import { useSession, type PickedCard } from '@/lib/session';
import { impact, percent, wasFaced, wasPlayed, winRate, type Rate } from '@/lib/stats';
import type { Game, SeenCard } from '@/lib/types';

const unique = (cards: SeenCard[]) => [...new Set(cards.map((card) => card.name))].sort();

export default function DashboardPage() {
  return <AppShell><Dashboard /></AppShell>;
}

function Dashboard() {
  const { t } = useI18n();
  const { matches, decks, myCards, setMyCards, theirCards, setTheirCards } = useSession();
  const [format, setFormat] = useState('');
  const [deckId, setDeckId] = useState('');

  if (!matches.length) {
    return <section className="card"><p>{t('empty')}</p><p className="muted">{t('whereReplays')}</p></section>;
  }

  const shown = matches.filter((m) => (!format || m.format === format) && (!deckId || m.deckId === deckId));
  const games = shown.flatMap((match) => match.games);
  const facedAll = (game: Game) => theirCards.every((card) => wasFaced(game, card.name));

  function rows(
    source: Game[],
    cards: PickedCard[],
    test: (game: Game, name: string) => boolean,
    allLabel = t('allTogether'),
  ): ImpactRow[] {
    const list = cards.map(({ name }) => ({ name, ...impact(source, (game) => test(game, name)) }));
    if (cards.length > 1) {
      const all = impact(source, (game) => cards.every((card) => test(game, card.name)));
      list.push({ name: allLabel, ...all });
    }
    return list;
  }

  // My cards, limited to games where the opponent showed theirs
  function matchupRows(): ImpactRow[] {
    const against = (label: string, source: Game[]) =>
      rows(source, myCards, wasPlayed, t('allMine')).map((row) => ({ ...row, name: `${row.name} vs ${label}` }));
    const list = theirCards.flatMap(({ name }) => against(name, games.filter((game) => wasFaced(game, name))));
    return theirCards.length > 1 ? [...list, ...against(t('allTheirs'), games.filter(facedAll))] : list;
  }

  const tile = (label: string, rate: Rate) => (
    <div className="card tile">
      <span className="muted">{label}</span>
      <strong>{rate.games ? `${Math.round(percent(rate)!)}%` : '—'}</strong>
      <span className="muted small">{rate.wins}/{rate.games} {t('won')}</span>
    </div>
  );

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
      <div className="grid-2">
        {tile(t('matchWinRate'), winRate(shown))}
        {tile(t('gameWinRate'), winRate(games))}
        <CardPicker
          title={t('myCards')}
          cards={myCards}
          onChange={setMyCards}
          suggestions={unique(games.flatMap((game) => game.mine))}
          deck={decks.find((deck) => deck.id === deckId)}
          askCopies
        />
        <CardPicker
          title={t('theirCards')}
          cards={theirCards}
          onChange={setTheirCards}
          suggestions={unique(games.flatMap((game) => game.theirs))}
        />
      </div>
      <ImpactChart
        title={t('matchup')}
        hint={t('matchupHint')}
        withLabel={t('played')}
        withoutLabel={t('notPlayed')}
        moreText={t('morePlayed')}
        lessText={t('lessPlayed')}
        emptyText={t('matchupEmpty')}
        rows={matchupRows()}
      />
      <div className="grid-2">
        <ImpactChart
          title={t('impactMine')}
          hint={t('impactMineHint')}
          withLabel={t('played')}
          withoutLabel={t('notPlayed')}
          moreText={t('morePlayed')}
          lessText={t('lessPlayed')}
          rows={rows(games, myCards, wasPlayed)}
        />
        <ImpactChart
          title={t('impactTheirs')}
          hint={t('impactTheirsHint')}
          withLabel={t('faced')}
          withoutLabel={t('notFaced')}
          moreText={t('moreFaced')}
          lessText={t('lessFaced')}
          rows={rows(games, theirCards, wasFaced)}
        />
        <ProbabilityChart cards={myCards} games={games} />
        <WorstCards games={games} />
      </div>
      <section className="card stack">
        <h2>{t('lostMatches')}</h2>
        <MatchList matches={shown.filter((match) => match.result === 'loss')} />
      </section>
    </>
  );
}
