import { cardKey } from './stats.ts';
import type { Deck, DeckCard, DeckVersion } from './types.ts';

// Same list as backend/src/legality.js
export const FORMATS = ['Standard', 'Pioneer', 'Modern', 'Legacy', 'Vintage', 'Pauper', 'Commander'];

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
