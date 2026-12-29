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
  const [onlyVs, setOnlyVs] = useState(false);

  if (!matches.length) {
    return <section className="card"><p>{t('empty')}</p><p className="muted">{t('whereReplays')}</p></section>;
  }

  const shown = matches.filter((m) => (!format || m.format === format) && (!deckId || m.deckId === deckId));
  const games = shown.flatMap((match) => match.games);
  const facedAny = (game: Game) => theirCards.some((card) => wasFaced(game, card.name));
  const myGames = onlyVs && theirCards.length ? games.filter(facedAny) : games;

  function rows(source: Game[], cards: PickedCard[], test: (game: Game, name: string) => boolean): ImpactRow[] {
    const list = cards.map(({ name }) => ({ name, ...impact(source, (game) => test(game, name)) }));
    if (cards.length > 1) {
      const all = impact(source, (game) => cards.every((card) => test(game, card.name)));
      list.push({ name: t('allTogether'), ...all });
    }
    return list;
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
      {myCards.length > 0 && theirCards.length > 0 && (
        <label className="inline">
          <input type="checkbox" checked={onlyVs} onChange={(event) => setOnlyVs(event.target.checked)} />
          {t('onlyVs')}
        </label>
      )}
      <div className="grid-2">
        <ImpactChart
          title={t('impactMine')}
          hint={t('impactMineHint')}
          withLabel={t('played')}
          withoutLabel={t('notPlayed')}
          rows={rows(myGames, myCards, wasPlayed)}
        />
        <ImpactChart
          title={t('impactTheirs')}
          hint={t('impactTheirsHint')}
          withLabel={t('faced')}
          withoutLabel={t('notFaced')}
          rows={rows(games, theirCards, wasFaced)}
        />
        <ProbabilityChart cards={myCards} games={myGames} />
        <WorstCards games={games} />
      </div>
      <section className="card stack">
        <h2>{t('lostMatches')}</h2>
        <MatchList matches={shown.filter((match) => match.result === 'loss')} />
      </section>
    </>
  );
}
