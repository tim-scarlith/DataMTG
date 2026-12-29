import type { Game, SeenCard } from './types.ts';

export interface Rate {
  games: number;
  wins: number;
}

export interface WorstCard {
  name: string;
  land: boolean;
  games: number;
  losses: number;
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

// Chance of drawing at least one copy of every card (inclusion-exclusion)
export function drawAllChance(deckSize: number, copies: number[], cardsSeen: number): number {
  let terms = new Map([[0, 1]]); // total copies missed -> signed count
  for (const count of copies) {
    const next = new Map(terms);
    for (const [missed, sign] of terms) next.set(missed + count, (next.get(missed + count) ?? 0) - sign);
    terms = next;
  }
  let chance = 0;
  for (const [missed, sign] of terms) chance += sign * (100 - drawChance(deckSize, missed, cardsSeen));
  return Math.max(0, chance);
}

// Opponent cards sorted by games lost against them
export function worstCards(games: Game[], includeLands: boolean): WorstCard[] {
  const cards = new Map<string, WorstCard>();
  for (const game of games) {
    for (const { name, land } of game.theirs) {
      if (land && !includeLands) continue;
      const card = cards.get(cardKey(name)) ?? { name, land, games: 0, losses: 0 };
      card.games++;
      if (game.result === 'loss') card.losses++;
      cards.set(cardKey(name), card);
    }
  }
  return [...cards.values()]
    .filter((card) => card.losses)
    .sort((a, b) => b.losses - a.losses || b.losses / b.games - a.losses / a.games || a.name.localeCompare(b.name));
}
