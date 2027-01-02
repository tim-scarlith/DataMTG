import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { identifyDeck } from '../lib/archetypes.ts';
import { parseDecklist } from '../lib/decklist.ts';
import { diffCards, excessMatches, playedBetween, playedFrom, versionAt } from '../lib/decks.ts';
import { applyPatch, parseReplay } from '../lib/replay.ts';
import { closestDeck, decksWith, readReference } from '../lib/reference.ts';
import { drawChance, impact, matchups, wasPlayed, worstCards } from '../lib/stats.ts';
import type { Deck, Game, Match } from '../lib/types.ts';

const card = (id: number, name: string, ownerId: string, extra = {}) => ({ id, name, ownerId, types: ['Creature'], color: 'W', ...extra });
const player = (id: string, zones = {}) => ({
  id, librarySize: 53, handSize: 7, hand: [], battlefield: [], graveyard: [], exile: [], ...zones,
});
const file = (lines: unknown[]) => new Blob([gzipSync(lines.map((line) => JSON.stringify(line)).join('\n'))]);
const header = {
  format: 'endstep-replay', formatVersion: 1, recordedAt: '2026-01-01T00:00:00.000Z', seat: 1,
  players: [{ name: 'Rival', seat: 0 }, { name: 'Me', seat: 1 }], formatId: 'Modern', result: 'win',
};
const replay = [
  header,
  { t: 0, k: 'key', state: { gameId: 'game-12345', turnNumber: '0', players: [player('0'), player('1')], stack: [] } },
  { t: 1, k: 'chapter', game: 1, edge: 'start' },
  { t: 1, k: 'event', event: { type: 'GAME_STARTED', playerIndex: '1' } },
  // Hand that gets mulliganed must not count
  { t: 2, k: 'diff', patch: { o: { players: { a: [{ id: '0' }, { id: '1', p: { o: { hand: { s: [card(1, 'Mulliganed', '1')] } } } }] } } } },
  { t: 3, k: 'event', event: { type: 'HAND_SETTLED', playerIndex: '1', mulligans: 1 } },
  {
    t: 4, k: 'diff',
    patch: { o: { turnNumber: { s: '1' }, players: { a: [
      { id: '0', p: { o: { battlefield: { s: [card(9, 'Front', '0', { color: 'B', manaCost: '{B/P}' }), card(8, 'Token', '0', { isToken: true })] } } } },
      { id: '1', p: { o: { hand: { s: [card(2, 'Solitude', '1'), card(3, 'Persist', '1')] } } } },
    ] } } },
  },
  { t: 5, k: 'event', event: { type: 'SPELL_CAST', playerIndex: '1', cardId: 2 } },
  // Same id with another name: transformed card
  { t: 6, k: 'diff', patch: { o: { players: { a: [{ id: '0', p: { o: { battlefield: { a: [{ id: 9, p: { o: { name: { s: 'Back' } } } }] } } } }, { id: '1' }] } } } },
  { t: 7, k: 'event', event: { type: 'GAME_OUTCOME', turnNumber: 6, endReason: 'normal' } },
  { t: 8, k: 'chapter', game: 1, edge: 'end', outcome: 'win' },
];

test('parses a replay from the recording seat', async () => {
  const match = await parseReplay(file(replay));
  const [game] = match.games;
  assert.equal(match.id, 'game-12345');
  assert.deepEqual([match.me, match.opponent, match.durationMs], ['Me', 'Rival', 8]);
  assert.deepEqual([game.onPlay, game.myMulligans, game.turns, game.deckSize], [true, 1, 6, 60]);
  assert.deepEqual(game.mine, [
    { name: 'Solitude', colors: 'W', land: false, drawn: true, played: true },
    { name: 'Persist', colors: 'W', land: false, drawn: true, played: false },
  ]);
  // Phyrexian mana gives no color
  assert.deepEqual(game.theirs.map((c) => [c.name, c.colors]), [['Front', '']]);
});

test('rejects bad replays', async () => {
  await assert.rejects(parseReplay(new Blob(['nope'])), { message: 'invalid' });
  await assert.rejects(parseReplay(file([{ ...header, formatVersion: 2 }])), { message: 'version' });
  await assert.rejects(parseReplay(file(replay.slice(0, -1))), { message: 'incomplete' });
});

test('applies patches', () => {
  const value = { a: 1, b: 2, list: [{ id: 1, n: 1 }, { id: 2, n: 2 }] };
  const patch = { o: { a: { s: 5 }, list: { a: [{ id: 2, p: { o: { n: { s: 9 } } } }, { id: 3, v: { id: 3, n: 3 } }] } }, d: ['b'] };
  assert.deepEqual(applyPatch(value, patch), { a: 5, list: [{ id: 2, n: 9 }, { id: 3, n: 3 }] });
});

const game = (result: Game['result'], mine: string[], theirs: string[]) => ({
  result,
  mine: mine.map((name) => ({ name, land: false, drawn: true, played: true })),
  theirs: theirs.map((name) => ({ name, land: name === 'Plains', drawn: false, played: true })),
}) as Game;

test('compares win rates and ranks worst cards', () => {
  const games = [game('win', ['A'], ['X']), game('loss', ['A'], ['X', 'Y', 'Plains']), game('loss', [], ['Y', 'Plains'])];
  assert.deepEqual(impact(games, (g) => wasPlayed(g, 'a')), { with: { games: 2, wins: 1 }, without: { games: 1, wins: 0 } });
  const list = [{ id: 'Burn', games: games.slice(0, 2) }, { id: 'Tron', games: games.slice(2) }] as Match[];
  const worst = worstCards(list, false, (match) => match.id);
  assert.deepEqual(worst.map((c) => [c.name, c.losses, c.games]), [['Y', 2, 2], ['X', 1, 2]]);
  // X was seen in two games of the same match: one match
  assert.deepEqual(worst.map((c) => [...c.decks]), [[['Burn', 1], ['Tron', 1]], [['Burn', 1]]]);
  assert.equal(worstCards(list, true, () => null).length, 3);
});

test('computes draw odds', () => {
  assert.equal(drawChance(60, 4, 7).toFixed(2), '39.95');
  assert.equal(drawChance(60, 1, 60), 100);
});

test('reads decklists', () => {
  assert.deepEqual(parseDecklist('Deck\n4 Solitude (MH2) 32\n2x Fire // Ice\n\n3 Persist\nSB: 1 Persist'), {
    main: [{ name: 'Solitude', count: 4 }, { name: 'Fire // Ice', count: 2 }],
    side: [{ name: 'Persist', count: 4 }],
    errors: [],
  });
  // With a header, blank lines do not split the deck
  const deck = parseDecklist('1 A\n\n1 B\n\nSideboard\n1 C\nbad line');
  assert.deepEqual([deck.main.length, deck.side.length, deck.errors], [2, 1, ['bad line']]);
});

test('identifies decks from the cards seen', () => {
  const seen = (...cards: string[][]) => cards.map(([name, colors]) => ({ name, colors, land: false, drawn: false, played: true }));
  assert.equal(identifyDeck('Modern', seen(['Ajani, Nacatl Pariah', 'W'], ['Galvanic Discharge', 'R'])), 'Boros Energy');
  assert.equal(identifyDeck('Modern', seen(['Grizzly Bears', 'G'])), null);
  assert.equal(identifyDeck('Draft', seen(['Ajani, Nacatl Pariah', 'W'])), null);
});

test('names deck colors and falls back to generic decks', () => {
  const seen = (colors: Record<string, string>) =>
    Object.entries(colors).map(([name, colors]) => ({ name, colors, land: false, drawn: false, played: true }));
  const ponza = { 'Stone Rain': 'R', 'Molten Rain': 'R', 'Pillage': 'R', 'Boil': 'R', 'Erode': 'W', 'Path to Exile': 'W' };
  // One black card does not make the deck Mardu
  assert.equal(identifyDeck('Modern', seen({ ...ponza, 'Surgical Extraction': 'B' })), 'Boros Ponza');
  assert.equal(identifyDeck('Modern', seen({ Nethergoyf: 'B', Thoughtseize: 'B', 'Unholy Heat': 'R' })), 'Rakdos Midrange');
});

test('finds the closest tournament deck', () => {
  const list = (id: number, main: number[][], side: number[][] = []) =>
    ({ id, eventId: 1, player: 'P', event: 'E', place: '1', date: '2026-12-30', main, side });
  const info = { played: 1, recent: 1, top: [], colors: '', art: null, artist: null };
  const reference = readReference({
    updated: '2026-12-30',
    total: 2,
    totalRecent: 2,
    cards: ['A', 'B', 'C', 'D', 'Lórien', 'Fire / Ice'],
    decks: [
      { ...info, name: 'One', lists: [list(2, [[0, 4], [1, 4], [2, 4], [3, 4]]), list(1, [[0, 4], [1, 4], [2, 4]], [[3, 2]])] },
      { ...info, name: 'Two', lists: [list(3, [[0, 4], [3, 1], [4, 4]], [[5, 2]])] },
    ],
  });
  const closest = (...names: string[]) => closestDeck(reference, names.map((name) => ({ name })));
  assert.equal(closest('A', 'B', 'C', 'D', 'Plains'), 'One');
  assert.equal(closest('A', 'D', 'Lorien', 'Fire // Ice'), 'Two');
  assert.equal(closest('A', 'B', 'C'), null);
  assert.equal(closest('A', 'B', 'X', 'Y', 'Z'), null);
  assert.deepEqual(reference.decks[0].lists[1].side, [{ name: 'D', count: 2 }]);
  // Only main decks count
  const uses = (card: string) => decksWith(reference, card).map(({ deck, lists }) => [deck.name, lists, deck.lists.length]);
  assert.deepEqual(uses('D'), [['Two', 1, 1], ['One', 1, 2]]);
  assert.deepEqual([uses('Fire // Ice'), uses('X')], [[], []]);
});

test('groups matches by opponent deck', () => {
  const list = [['win', 'Burn'], ['loss', 'burn'], ['win', null]].map(([result, deck]) => ({ result: result!, deck }));
  assert.deepEqual(matchups(list, (match) => match.deck), [{ name: 'Burn', games: 2, wins: 1 }]);
});

test('compares deck versions', () => {
  const changes = diffCards([{ name: 'A', count: 4 }, { name: 'B', count: 1 }], [{ name: 'A', count: 2 }, { name: 'B', count: 1 }, { name: 'C', count: 2 }]);
  assert.deepEqual(changes, [{ name: 'C', count: 2 }, { name: 'A', count: -2 }]);
  const deck = { versions: [{ number: 1, savedAt: '2026-01-10' }, { number: 2, savedAt: '2026-02-10' }] } as Deck;
  assert.deepEqual(['2026-01-01', '2026-01-20', '2026-03-01'].map((date) => versionAt(deck, date).number), [1, 1, 2]);
});

test('finds matches from a day on', () => {
  const list = [new Date(2026, 0, 1, 23, 59), new Date(2026, 0, 2), new Date(2026, 0, 5)]
    .map((date, id) => ({ id: String(id), playedAt: date.toISOString() })) as Match[];
  assert.deepEqual(playedFrom(list, '2026-01-02').map((match) => match.id), ['1', '2']);
  assert.deepEqual(playedFrom(list, ''), []);
  const between = (from: string, to: string) => playedBetween(list, from, to).map((match) => match.id).join('');
  assert.deepEqual([between('', ''), between('2026-01-01', '2026-01-02'), between('', '2026-01-01'), between('2026-01-03', '')], ['012', '01', '0', '2']);
});

test('limits the matches of a deck', () => {
  const list = [['a', '2026-01-03', 'd'], ['b', '2026-01-01', 'd'], ['c', '2026-01-02', 'd'], ['x', '2025-01-01', 'other']]
    .map(([id, playedAt, deckId]) => ({ id, playedAt, deckId })) as Match[];
  const excess = (uploaded: string[], max: number) => excessMatches(list, 'd', new Set(uploaded), max).map((match) => match.id);
  assert.deepEqual(excess([], 3), []);
  assert.deepEqual(excess([], 1), ['b', 'c']);
  // Uploaded matches stay even when they are the oldest
  assert.deepEqual(excess(['b'], 2), ['c']);
  assert.deepEqual(excess(['b', 'c'], 2), ['a']);
  // A batch over the limit keeps its most recent matches
  assert.deepEqual(excess(['a', 'b', 'c'], 2), ['b']);
});
