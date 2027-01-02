import { cardKey } from './stats.ts';
import type { Deck, DeckCard, DeckVersion, Match } from './types.ts';

// Same list as backend/src/legality.js
export const FORMATS = ['Standard', 'Pioneer', 'Modern', 'Legacy', 'Vintage', 'Pauper', 'Commander'];

export const MAX_DECK_MATCHES = 500;

// Oldest matches of a deck that go over the limit; the one just added stays
export function excessMatches(matches: Match[], deckId: string, keepId?: string, max = MAX_DECK_MATCHES): Match[] {
  const own = matches.filter((match) => match.deckId === deckId);
  return own
    .filter((match) => match.id !== keepId)
    .sort((a, b) => a.playedAt.localeCompare(b.playedAt))
    .slice(0, Math.max(0, own.length - max));
}

// A full deck does not take matches older than the ones it has
export function isTooOld(matches: Match[], deckId: string, playedAt: string, max = MAX_DECK_MATCHES): boolean {
  const own = matches.filter((match) => match.deckId === deckId);
  return own.length >= max && own.every((match) => match.playedAt > playedAt);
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
