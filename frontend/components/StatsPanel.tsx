'use client';

import CardPicker from './CardPicker';
import ImpactChart, { type ImpactRow } from './ImpactChart';
import MatchList from './MatchList';
import Matchups from './Matchups';
import MetaDecks from './MetaDecks';
import ProbabilityChart from './ProbabilityChart';
import WorstCards from './WorstCards';
import { currentVersion, total } from '@/lib/decks';
import { useI18n } from '@/lib/i18n';
import { useSession } from '@/lib/session';
import { impact, percent, wasFaced, wasPlayed, winRate, type Rate } from '@/lib/stats';
import type { Deck, Game, Match, SeenCard } from '@/lib/types';

interface Props {
  matches: Match[];
  scope: string; // key that keeps the chosen cards of each page apart
  deck?: Deck;
}

const unique = (cards: SeenCard[]) => [...new Set(cards.map((card) => card.name))].sort();

// All the analysis for a group of matches: every match or one deck
export default function StatsPanel({ matches, scope, deck }: Props) {
  const { t, locale } = useI18n();
  const { isAccount, picks, setPicks } = useSession();
  const { mine, theirs: theirCards } = picks[scope] ?? { mine: [], theirs: [] };
  const setCards = (next: (typeof picks)[string]) => setPicks((prev) => ({ ...prev, [scope]: next }));

  const games = matches.flatMap((match) => match.games);
  const deckCards = deck && currentVersion(deck).main;
  // With an account, copies always follow the current decklist
  const myCards = !isAccount ? mine : mine.flatMap(({ name }) => {
    const card = deckCards?.find((item) => item.name === name);
    return card ? [{ name, copies: card.count }] : [];
  });
  const onlyModern = matches.every((match) => match.format === 'Modern');
  const deckSize = deckCards ? total(deckCards) : onlyModern ? 60 : undefined;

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
      <div className="grid-2">
        {tile(t('matchWinRate'), winRate(matches))}
        {tile(t('gameWinRate'), winRate(games))}
        <CardPicker
          title={t('myCards')}
          cards={myCards}
          onChange={(mine) => setCards({ mine, theirs: theirCards })}
          suggestions={unique(games.flatMap((game) => game.mine))}
          deckCards={deckCards}
          askCopies={!isAccount}
          deckOnly={isAccount}
        />
        <CardPicker
          title={t('theirCards')}
          cards={theirCards}
          onChange={(theirs) => setCards({ mine: myCards, theirs })}
          suggestions={unique(games.flatMap((game) => game.theirs))}
          details={(name) => <MetaDecks card={name} formats={[...new Set(matches.map((match) => match.format))]} />}
        />
      </div>
      <Matchups matches={matches} />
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
          fixedDeckSize={deckSize}
        />
        <WorstCards matches={matches} />
      </div>
      <section className="card stack">
        <h2>{t('lostMatches')}</h2>
        <MatchList matches={matches.filter((match) => match.result === 'loss')} />
      </section>
    </>
  );
}
