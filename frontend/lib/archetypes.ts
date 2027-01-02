import data from './archetypes.json' with { type: 'json' };
import { cardKey } from './stats.ts';
import type { Match, SeenCard } from './types.ts';

interface Rule {
  name: string;
  color: boolean;
  conditions: { type: string; cards: string[] }[];
  variants?: Rule[];
}

const rules = data as Record<string, Rule[]>;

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

export function identifyDeck(format: string, cards: SeenCard[]): string | null {
  const seen = new Set(cards.map((card) => cardKey(card.name)));
  const archetype = bestRule(rules[format] ?? [], seen);
  if (!archetype) return null;
  const rule = bestRule(archetype.variants ?? [], seen) ?? archetype;
  const name = rule.name.replace(/([a-z])([A-Z])/g, '$1 $2');
  const found = cards.map((card) => card.colors ?? '').join('');
  const colors = [...'WUBRG'].filter((color) => found.includes(color)).join('');
  if (!rule.color || !colors) return name;
  return `${COLOR_NAMES[colors] ?? '4c'} ${name}`;
}

// The user's correction wins over the automatic name
export const opponentDeck = (match: Match) =>
  match.opponentDeck ?? identifyDeck(match.format, match.games.flatMap((game) => game.theirs));

export const archetypeNames = (format: string) =>
  [...new Set((rules[format] ?? []).map((rule) => rule.name.replace(/([a-z])([A-Z])/g, '$1 $2')))].sort();
