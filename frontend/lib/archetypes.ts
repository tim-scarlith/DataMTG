import data from './archetypes.json' with { type: 'json' };
import { closestDeck, decksWith, readReference, type Reference } from './reference.ts';
import { cardKey } from './stats.ts';
import type { Match, SeenCard } from './types.ts';

interface Rule {
  name: string;
  color: boolean;
  conditions: { type: string; cards: string[] }[];
  variants?: Rule[];
}

// Generic decks: used when no rule matches
interface Fallback {
  name: string;
  color: boolean;
  cards: string[];
}

const formats = data as Record<string, { rules: Rule[]; fallbacks: Fallback[] }>;
// Formats with tournament decks in the database
export const META_FORMATS = ['Modern'];

// Loaded from the API only when needed; without them, the rules are used
const reference: Record<string, Reference> = {};
const requests: Record<string, Promise<Reference | null>> = {};

async function fetchReference(format: string, cache?: RequestCache) {
  const response = await fetch(`/api/reference/${encodeURIComponent(format)}`, { cache });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

export function loadReference(format: string): Promise<Reference | null> {
  requests[format] ??= (async () => {
    try {
      let data = await fetchReference(format);
      // The browser may keep a copy from before the data changed shape
      if (!data?.updated) data = await fetchReference(format, 'reload');
      if (!data?.updated) throw new Error('no data');
      reference[format] = readReference(data);
    } catch {
      delete requests[format]; // Allows trying again
    }
    return reference[format] ?? null;
  })();
  return requests[format];
}

const COLOR_NAMES: Record<string, string> = {
  W: 'Mono White', U: 'Mono Blue', B: 'Mono Black', R: 'Mono Red', G: 'Mono Green',
  WU: 'Azorius', UB: 'Dimir', BR: 'Rakdos', RG: 'Gruul', WG: 'Selesnya',
  WB: 'Orzhov', UR: 'Izzet', BG: 'Golgari', WR: 'Boros', UG: 'Simic',
  WUB: 'Esper', UBR: 'Grixis', BRG: 'Jund', WRG: 'Naya', WUG: 'Bant',
  WBG: 'Abzan', WUR: 'Jeskai', UBG: 'Sultai', WBR: 'Mardu', URG: 'Temur',
  WUBRG: '5c',
};

// Only part of the deck is visible, so main deck and sideboard are not told apart
function matches({ type, cards }: Rule['conditions'][number], seen: Set<string>): boolean {
  const found = cards.filter((card) => seen.has(cardKey(card))).length;
  const rule = type.toLowerCase();
  if (rule.startsWith('doesnotcontain')) return found === 0;
  if (rule.startsWith('oneormore')) return found >= 1;
  if (rule.startsWith('twoormore')) return found >= 2;
  return found === cards.length;
}

const required = (rule: Rule) => rule.conditions.filter((c) => !/^doesnot/i.test(c.type)).length;

// The rule that asks for more cards wins
function bestRule(list: Rule[], seen: Set<string>): Rule | undefined {
  return list
    .filter((rule) => rule.conditions.every((condition) => matches(condition, seen)))
    .sort((a, b) => required(b) - required(a))[0];
}

const MIN_FALLBACK_CARDS = 2;

function bestFallback(list: Fallback[], seen: Set<string>): Fallback | undefined {
  const found = (fallback: Fallback) => fallback.cards.filter((card) => seen.has(cardKey(card))).length;
  return list.filter((fallback) => found(fallback) >= MIN_FALLBACK_CARDS).sort((a, b) => found(b) - found(a))[0];
}

// A color seen on a single card is ignored when another color is well represented
function deckColors(cards: SeenCard[]): string {
  const names = (color: string) => new Set(cards.filter((card) => card.colors?.includes(color)).map((card) => card.name)).size;
  const counts = [...'WUBRG'].map((color) => ({ color, count: names(color) }));
  const most = Math.max(...counts.map(({ count }) => count));
  return counts.filter(({ count }) => count > (most >= 4 ? 1 : 0)).map(({ color }) => color).join('');
}

// Order: real tournament decks, then rules, then generic decks
export function identifyDeck(format: string, cards: SeenCard[]): string | null {
  const close = reference[format] ? closestDeck(reference[format], cards) : null;
  if (close) return close;
  const seen = new Set(cards.map((card) => cardKey(card.name)));
  const { rules = [], fallbacks = [] } = formats[format] ?? {};
  const archetype = bestRule(rules, seen);
  const rule = (archetype && bestRule(archetype.variants ?? [], seen)) ?? archetype ?? bestFallback(fallbacks, seen);
  if (!rule) return null;
  const name = rule.name.replace(/([a-z])([A-Z])/g, '$1 $2');
  const colors = deckColors(cards);
  if (!rule.color || !colors) return name;
  return `${COLOR_NAMES[colors] ?? '4c'} ${name}`;
}

// The user's correction wins over the automatic name
export const opponentDeck = (match: Match) =>
  match.opponentDeck ?? identifyDeck(match.format, match.games.flatMap((game) => game.theirs));

// Null when there are no tournament lists for the format
export const metaUse = (format: string, card: string) => (reference[format] ? decksWith(reference[format], card) : null);

export const archetypeNames = (format: string) =>
  [...new Set([
    ...(reference[format]?.decks ?? []).map((deck) => deck.name),
    ...(formats[format]?.rules ?? []).map((rule) => rule.name.replace(/([a-z])([A-Z])/g, '$1 $2')),
  ])].sort();
