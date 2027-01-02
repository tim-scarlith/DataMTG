const SCRYFALL_URL = 'https://api.scryfall.com/cards/collection';
const BATCH = 75;
const MAX_SIDE = 15;

// min/max: main deck size
export const FORMATS = {
  Standard: { min: 60, copies: 4 },
  Pioneer: { min: 60, copies: 4 },
  Modern: { min: 60, copies: 4 },
  Legacy: { min: 60, copies: 4 },
  Vintage: { min: 60, copies: 4 },
  Pauper: { min: 60, copies: 4 },
  Commander: { min: 100, max: 100, copies: 1 },
};

// Ignores case and accents
export const key = (name) => name.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

// Returns a map from any face or full name to the Scryfall card
export async function fetchCards(names) {
  const unique = [...new Set(names.map(key))];
  const cards = new Map();
  for (let i = 0; i < unique.length; i += BATCH) {
    const response = await fetch(SCRYFALL_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'mtg-deck-checker/1.0' },
      // Scryfall looks up double-faced cards by their front face
      body: JSON.stringify({ identifiers: unique.slice(i, i + BATCH).map((name) => ({ name: name.split('//')[0].trim() })) }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Scryfall ${response.status}`);
    for (const card of (await response.json()).data) {
      for (const name of [card.name, ...card.name.split('//')]) cards.set(key(name), card);
    }
  }
  return cards;
}

// Uses the official names and merges repeated lines
export function normalize(list, cards) {
  const counts = new Map();
  for (const { name, count } of list) {
    const official = cards.get(key(name))?.name ?? name;
    counts.set(official, (counts.get(official) ?? 0) + count);
  }
  return [...counts].map(([name, count]) => ({ name, count }));
}

function maxCopies(card, format, legality) {
  const text = card.oracle_text ?? '';
  if (/\bBasic\b/.test(card.type_line) || /A deck can have (any number|up to)/.test(text)) return Infinity;
  return legality === 'restricted' ? 1 : FORMATS[format].copies;
}

export function findProblems(format, main, side, cards) {
  const rules = FORMATS[format];
  const total = (list) => list.reduce((sum, card) => sum + card.count, 0);
  const problems = [];

  for (const { name, count } of normalize([...main, ...side], cards)) {
    const card = cards.get(key(name));
    const legality = card?.legalities[format.toLowerCase()];
    if (!card) problems.push({ code: 'unknown', card: name });
    else if (legality === 'banned') problems.push({ code: 'banned', card: name });
    else if (!['legal', 'restricted'].includes(legality)) problems.push({ code: 'notLegal', card: name });
    else {
      const max = maxCopies(card, format, legality);
      if (count > max) problems.push({ code: 'copies', card: name, count, max });
    }
  }
  const mainCount = total(main);
  if (mainCount < rules.min) problems.push({ code: 'tooSmall', count: mainCount, min: rules.min });
  if (mainCount > (rules.max ?? Infinity)) problems.push({ code: 'tooBig', count: mainCount, max: rules.max });
  if (total(side) > MAX_SIDE) problems.push({ code: 'sideTooBig', count: total(side), max: MAX_SIDE });
  return problems;
}

export const legalFormats = (main, side, cards) =>
  Object.keys(FORMATS).filter((format) => !findProblems(format, main, side, cards).length);
