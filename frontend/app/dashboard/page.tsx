'use client';

import { useState } from 'react';
import AppShell from '@/components/AppShell';
import CardPicker from '@/components/CardPicker';
import ImpactChart, { type ImpactRow } from '@/components/ImpactChart';
import MatchList from '@/components/MatchList';
import ProbabilityChart from '@/components/ProbabilityChart';
import WorstCards from '@/components/WorstCards';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { impact, percent, wasFaced, wasPlayed, winRate, type Rate } from '@/lib/stats';
import type { Game, SeenCard } from '@/lib/types';

const unique = (cards: SeenCard[]) => [...new Set(cards.map((card) => card.name))].sort();

export default function DashboardPage() {
  return <AppShell><Dashboard /></AppShell>;
}

function Dashboard() {
  const { t, locale } = useI18n();
  const { matches, decks, myCards, setMyCards, theirCards, setTheirCards } = useSession();
  const [format, setFormat] = useState('');
  const [deckId, setDeckId] = useState('');

  if (!matches.length) {
    return <section className="card"><p>{t('empty')}</p><p className="muted">{t('whereReplays')}</p></section>;
  }

  const shown = matches.filter((m) => (!format || m.format === format) && (!deckId || m.deckId === deckId));
  const games = shown.flatMap((match) => match.games);

  const join = (names: string[]) => new Intl.ListFormat(locale).format(names);

  function sentence(rate: Rate, condition: string, rivals: string[]) {
    const result = t(rate.games === 0 ? 'noGames' : rate.games === 1 ? 'wonOfOne' : 'wonOf', { ...rate });
    const text = `${rivals.length ? t('against', { card: join(rivals) }) : ''}${result} ${condition}.`;
    return text[0].toUpperCase() + text.slice(1);
  }

  // One row per card, plus one for all of them together
  function rows(source: Game[], side: 'mine' | 'theirs', allLabel: string, rivals: string[] = []): ImpactRow[] {
    const mine = side === 'mine';
    const test = mine ? wasPlayed : wasFaced;
    const names = (mine ? myCards : theirCards).map((card) => card.name);

    function row(label: string, cards: string[]): ImpactRow {
      const result = impact(source, (game) => cards.every((name) => test(game, name)));
      const card = join(cards);
      const yes = t(mine ? 'whenPlayed' : 'whenFaced', { card });
      const no = cards.length > 1
        ? t(mine ? 'whenNotPlayedAll' : 'whenNotFacedAll', { card })
        : t(mine ? 'whenNotPlayed' : 'whenNotFaced', { card });
      return {
        name: label,
        sides: [
          { label: t(mine ? 'played' : 'faced'), rate: result.with, text: sentence(result.with, yes, rivals) },
          { label: t(mine ? 'notPlayed' : 'notFaced'), rate: result.without, text: sentence(result.without, no, rivals) },
        ],
      };
    }

    const list = names.map((name) => row(name, [name]));
    return names.length > 1 ? [...list, row(allLabel, names)] : list;
  }

  // My cards, limited to games where the opponent showed theirs
  function matchupRows(): ImpactRow[] {
    const against = (label: string, rivals: string[]) =>
      rows(games.filter((game) => rivals.every((name) => wasFaced(game, name))), 'mine', t('allMine'), rivals)
        .map((row) => ({ ...row, name: `${row.name} vs ${label}` }));
    const names = theirCards.map((card) => card.name);
    const list = names.flatMap((name) => against(name, [name]));
    return names.length > 1 ? [...list, ...against(t('allTheirs'), names)] : list;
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
        emptyText={t('matchupEmpty')}
        rows={matchupRows()}
      />
      <div className="grid-2">
        <ImpactChart
          title={t('impactMine')}
          hint={t('impactMineHint')}
          rows={rows(games, 'mine', t('allTogether'))}
        />
        <ImpactChart
          title={t('impactTheirs')}
          hint={t('impactTheirsHint')}
          rows={rows(games, 'theirs', t('allTogether'))}
        />
        <ProbabilityChart
          cards={myCards}
          games={games}
          fixedDeckSize={shown.every((match) => match.format === 'Modern') ? 60 : undefined}
        />
        <WorstCards games={games} />
      </div>
      <section className="card stack">
        <h2>{t('lostMatches')}</h2>
        <MatchList matches={shown.filter((match) => match.result === 'loss')} />
      </section>
    </>
  );
}
