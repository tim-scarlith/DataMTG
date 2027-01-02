import type { DeckCard, SeenCard } from './types.ts';

interface ListInfo {
  id: number;
  eventId: number;
  player: string;
  event: string;
  place: string;
  date: string; // YYYY-MM-DD
}

interface DeckInfo {
  name: string;
  played: number; // lists in the period, also the ones not stored
  top: string[]; // cards that tell the deck apart
  colors: string;
  art: string | null;
  artist: string | null;
}

// As stored by backend/scripts/update-reference-decks.js; cards are [card index, copies]
export interface ReferenceData {
  cards: string[];
  total: number; // lists in the period
  decks: (DeckInfo & { lists: (ListInfo & { main: number[][]; side: number[][] })[] })[]; // most played first
}

export interface MetaList extends ListInfo {
  main: DeckCard[];
  side: DeckCard[];
}

export interface MetaDeck extends DeckInfo {
  lists: MetaList[]; // newest first
  cards: Map<string, number>; // card key -> lists with it
  mainCards: Map<string, number>;
}

export interface Reference {
  total: number;
  decks: MetaDeck[];
  size: number; // lists of all decks
  usage: Map<string, number>; // card key -> lists with it
}

const MIN_CARDS = 4;
const MIN_COVERAGE = 0.7;
const SMOOTHING = 1;

// Sites write accents and split cards in different ways
const key = (name: string) =>
  name.split('/')[0].trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const BASICS = new Set(['plains', 'island', 'swamp', 'mountain', 'forest', 'wastes']);

function count(lists: DeckCard[][]): Map<string, number> {
  const result = new Map<string, number>();
  for (const list of lists) {
    for (const card of new Set(list.map(({ name }) => key(name)))) result.set(card, (result.get(card) ?? 0) + 1);
  }
  return result;
}

export function readReference({ cards, total, decks }: ReferenceData): Reference {
  const read = (list: number[][]) => list.map(([id, copies]) => ({ name: cards[id], count: copies }));
  const result = decks.map(({ lists, ...rest }) => {
    // Data saved by an older script lacks these
    const info = { ...rest, played: rest.played ?? lists.length, top: rest.top ?? [], colors: rest.colors ?? '' };
    const full = lists.map((list) => ({ ...list, main: read(list.main), side: read(list.side) }));
    return {
      ...info, lists: full, cards: count(full.map(({ main, side }) => [...main, ...side])), mainCards: count(full.map(({ main }) => main)),
    };
  });
  result.sort((a, b) => b.played - a.played || a.name.localeCompare(b.name));
  const all = result.flatMap((deck) => deck.lists);
  return { total: total ?? all.length, decks: result, size: all.length, usage: count(all.map(({ main, side }) => [...main, ...side])) };
}

// Tournament decks that play a card in the main deck, most used first
export function decksWith({ decks }: Reference, card: string): { deck: MetaDeck; lists: number }[] {
  return decks
    .map((deck) => ({ deck, lists: deck.mainCards.get(key(card)) ?? 0 }))
    .filter(({ lists }) => lists)
    .sort((a, b) => b.lists - a.lists || a.deck.lists.length - b.deck.lists.length || a.deck.name.localeCompare(b.deck.name));
}

// Name of the tournament deck most like the cards seen, or null when none is close enough
export function closestDeck({ decks, size, usage }: Reference, seenCards: Pick<SeenCard, 'name'>[]): string | null {
  const seen = new Set(seenCards.map((card) => key(card.name)).filter((name) => !BASICS.has(name)));
  if (seen.size < MIN_CARDS) return null;

  let best = { name: '', score: -Infinity, coverage: 0 };
  for (const deck of decks) {
    // Cards typical of a deck count more than cards every deck plays; popular decks are likelier
    let score = Math.log(deck.played);
    let common = 0;
    for (const card of seen) {
      if (!usage.has(card)) continue;
      const usual = usage.get(card)! / size;
      const lists = deck.cards.get(card) ?? 0;
      score += Math.log((lists + SMOOTHING * usual) / (deck.lists.length + SMOOTHING) / usual);
      if (lists) common++;
    }
    if (score > best.score) best = { name: deck.name, score, coverage: common / seen.size };
  }
  return best.coverage >= MIN_COVERAGE ? best.name : null;
}
