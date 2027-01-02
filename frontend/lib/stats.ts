import type { Game, Match, SeenCard } from './types.ts';

export interface Rate {
  games: number;
  wins: number;
}

export interface WorstCard {
  name: string;
  land: boolean;
  games: number;
  losses: number;
  decks: Map<string | null, number>; // matches per opponent deck, null = unidentified
}

// Front face, case-insensitive
export const cardKey = (name: string) => name.split('//')[0].trim().toLowerCase();

export const percent = (rate: Rate) => (rate.games ? (rate.wins / rate.games) * 100 : null);

const find = (cards: SeenCard[], name: string) => cards.find((card) => cardKey(card.name) === cardKey(name));

export const wasPlayed = (game: Game, name: string) => !!find(game.mine, name)?.played;
export const wasDrawn = (game: Game, name: string) => !!find(game.mine, name)?.drawn;
export const wasFaced = (game: Game, name: string) => !!find(game.theirs, name);

export function winRate(items: { result: string }[]): Rate {
  return { games: items.length, wins: items.filter((item) => item.result === 'win').length };
}

// Win rate in games that match a condition against the rest
export function impact(games: Game[], test: (game: Game) => boolean) {
  return {
    with: winRate(games.filter(test)),
    without: winRate(games.filter((game) => !test(game))),
  };
}

// Hypergeometric chance of drawing at least one copy
export function drawChance(deckSize: number, copies: number, cardsSeen: number): number {
  let miss = 1;
  for (let i = 0; i < cardsSeen; i++) miss *= Math.max(0, deckSize - copies - i) / (deckSize - i);
  return (1 - miss) * 100;
}

// Opponent cards sorted by games lost against them, with the decks that showed them
export function worstCards(matches: Match[], includeLands: boolean, deckOf: (match: Match) => string | null): WorstCard[] {
  const cards = new Map<string, WorstCard>();
  for (const match of matches) {
    const deck = deckOf(match);
    const inMatch = new Set<string>();
    for (const game of match.games) {
      for (const { name, land } of game.theirs) {
        if (land && !includeLands) continue;
        const key = cardKey(name);
        const card = cards.get(key) ?? { name, land, games: 0, losses: 0, decks: new Map() };
        card.games++;
        if (game.result === 'loss') card.losses++;
        // Decks are counted once per match
        if (!inMatch.has(key)) card.decks.set(deck, (card.decks.get(deck) ?? 0) + 1);
        inMatch.add(key);
        cards.set(key, card);
      }
    }
  }
  return [...cards.values()]
    .filter((card) => card.losses)
    .sort((a, b) => b.losses - a.losses || b.losses / b.games - a.losses / a.games || a.name.localeCompare(b.name));
}

export interface Matchup extends Rate {
  name: string;
}

// Match results grouped by opponent deck
export function matchups<T extends { result: string }>(matches: T[], deckOf: (match: T) => string | null): Matchup[] {
  const groups = new Map<string, Matchup>();
  for (const match of matches) {
    const name = deckOf(match);
    if (!name) continue;
    const group = groups.get(name.toLowerCase()) ?? { name, games: 0, wins: 0 };
    group.games++;
    if (match.result === 'win') group.wins++;
    groups.set(name.toLowerCase(), group);
  }
  return [...groups.values()];
}
