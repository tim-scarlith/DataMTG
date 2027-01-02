import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findProblems, legalFormats, normalize } from '../src/legality.js';

const card = (name, modern, extra = {}) => ({
  name, type_line: 'Creature', legalities: { modern, vintage: modern === 'banned' ? 'restricted' : 'legal' }, ...extra,
});
const cards = new Map([
  ['solitude', card('Solitude', 'legal')],
  ['plains', card('Plains', 'legal', { type_line: 'Basic Land — Plains' })],
  ['relentless rats', card('Relentless Rats', 'legal', { oracle_text: 'A deck can have any number of cards named Relentless Rats.' })],
  ['mox', card('Mox', 'banned')],
]);
const codes = (format, main, side = []) => findProblems(format, main, side, cards).map((p) => [p.code, p.card ?? p.count]);

test('accepts a legal deck', () => {
  assert.deepEqual(codes('Modern', [{ name: 'Solitude', count: 4 }, { name: 'Plains', count: 46 }, { name: 'Relentless Rats', count: 10 }]), []);
});

test('reports every problem', () => {
  const main = [{ name: 'Solitude', count: 3 }, { name: 'Mox', count: 2 }, { name: 'Nope', count: 1 }];
  assert.deepEqual(codes('Modern', main, [{ name: 'solitude', count: 2 }, { name: 'Plains', count: 14 }]), [
    ['copies', 'Solitude'], ['banned', 'Mox'], ['unknown', 'Nope'], ['tooSmall', 6], ['sideTooBig', 16],
  ]);
  // Restricted cards allow one copy
  assert.deepEqual(codes('Vintage', [{ name: 'Mox', count: 2 }, { name: 'Plains', count: 58 }]), [['copies', 'Mox']]);
});

test('lists formats and merges names', () => {
  assert.deepEqual(legalFormats([{ name: 'Mox', count: 1 }, { name: 'Plains', count: 59 }], [], cards), ['Vintage']);
  assert.deepEqual(normalize([{ name: 'SOLITUDE', count: 1 }, { name: 'Solitude', count: 2 }], cards), [{ name: 'Solitude', count: 3 }]);
});
