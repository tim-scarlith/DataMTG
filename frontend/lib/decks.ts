import { cardKey } from './stats.ts';
import type { Deck, DeckCard, DeckVersion, Match } from './types.ts';

// Same list as backend/src/legality.js
export const FORMATS = ['Standard', 'Pioneer', 'Modern', 'Legacy', 'Vintage', 'Pauper', 'Commander'];

export const MAX_DECK_MATCHES = 500;

// Matches to delete so the deck fits the limit: oldest first, and the ones just uploaded last
export function excessMatches(matches: Match[], deckId: string, uploaded: Set<string>, max = MAX_DECK_MATCHES): Match[] {
  const own = matches.filter((match) => match.deckId === deckId);
  const isNew = (match: Match) => Number(uploaded.has(match.id));
  return own
    .sort((x, y) => isNew(x) - isNew(y) || x.playedAt.localeCompare(y.playedAt))
    .slice(0, Math.max(0, own.length - max));
}

// Matches played on a day (YYYY-MM-DD, local time) or later
export const playedFrom = (matches: Match[], day: string) => {
  const start = new Date(`${day}T00:00`);
  return matches.filter((match) => new Date(match.playedAt) >= start);
};

// Both days included; an empty day is no limit
export function playedBetween(matches: Match[], from: string, to: string): Match[] {
  const start = new Date(`${from}T00:00`);
  const end = new Date(`${to}T23:59:59.999`);
  return matches.filter(({ playedAt }) => (!from || new Date(playedAt) >= start) && (!to || new Date(playedAt) <= end));
}

export const total = (cards: DeckCard[]) => cards.reduce((sum, card) => sum + card.count, 0);

export const currentVersion = (deck: Deck) => deck.versions[deck.versions.length - 1];

// Version in use when a match was played
export const versionAt = (deck: Deck, playedAt: string) =>
  deck.versions.findLast((version) => version.savedAt <= playedAt) ?? deck.versions[0];

// Signed card changes between two lists
export function diffCards(before: DeckCard[], after: DeckCard[]): DeckCard[] {
  const changes = new Map<string, DeckCard>();
  for (const [list, sign] of [[before, -1], [after, 1]] as const) {
    for (const { name, count } of list) {
      const change = changes.get(cardKey(name)) ?? { name, count: 0 };
      change.count += sign * count;
      changes.set(cardKey(name), change);
    }
  }
  return [...changes.values()].filter((change) => change.count).sort((a, b) => b.count - a.count);
}

export const toText = ({ main, side }: Pick<DeckVersion, 'main' | 'side'>) => {
  const lines = (cards: DeckCard[]) => cards.map((card) => `${card.count} ${card.name}`).join('\n');
  return side.length ? `${lines(main)}\n\nSideboard\n${lines(side)}` : lines(main);
};
