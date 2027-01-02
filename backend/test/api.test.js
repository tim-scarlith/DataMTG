import assert from 'node:assert/strict';
import { test } from 'node:test';

// Run with `npm run test:emulator` so real data is never touched
const skip = !process.env.FIRESTORE_EMULATOR_HOST && 'needs the Firebase emulators';

const match = {
  id: '91e17330-fc7f', playedAt: '2026-01-01T00:00:00.000Z', format: 'Modern', me: 'A', opponent: 'B',
  result: 'win', durationMs: 1, deckId: null, deckVersion: null, opponentDeck: null,
  games: [{
    number: 1, result: 'win', onPlay: true, turns: 5, endReason: 'normal', myMulligans: 0, oppMulligans: 0, deckSize: 60,
    mine: [{ name: 'Solitude', colors: 'W', land: false, drawn: true, played: true }], theirs: [],
  }],
};

const legal = { modern: 'legal', vintage: 'legal' };
const CARDS = [
  { name: 'Solitude', type_line: 'Creature', legalities: legal },
  { name: 'Plains', type_line: 'Basic Land — Plains', legalities: legal },
  { name: 'Black Lotus', type_line: 'Artifact', legalities: { modern: 'not_legal', vintage: 'restricted' } },
];

async function signUp(email) {
  const url = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`;
  const body = JSON.stringify({ email, password: 'secret1', returnSecureToken: true });
  return (await (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })).json()).idToken;
}

test('API through the Netlify handler', { skip }, async (t) => {
  const { handler } = await import('../netlify/functions/api.js');
  const call = async (token, httpMethod, path, body) => {
    const response = await handler({
      httpMethod, path: `/api/${path}`, queryStringParameters: {},
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body && JSON.stringify(body), isBase64Encoded: false,
    }, {});
    return { status: response.statusCode, data: response.body && JSON.parse(response.body) };
  };
  const [ana, bob] = await Promise.all([signUp(`a${Date.now()}@test.dev`), signUp(`b${Date.now()}@test.dev`)]);

  assert.equal((await call('bad', 'GET', 'matches')).status, 401);

  // Reference decks are public
  const { db } = await import('../src/firebase.js');
  assert.equal((await call('bad', 'GET', 'reference/Pauper')).data, null);
  await db.collection('reference').doc('Modern').set({ data: '{"cards":["Solitude"]}' });
  assert.deepEqual((await call('bad', 'GET', 'reference/Modern')).data, { cards: ['Solitude'] });
  assert.equal((await call('bad', 'GET', 'reference/Other')).status, 400);

  assert.equal((await call(ana, 'POST', 'matches', { ...match, result: 'x' })).status, 400);
  assert.equal((await call(ana, 'POST', 'matches', match)).status, 201);
  assert.equal((await call(ana, 'POST', 'matches', match)).status, 409);
  assert.equal((await call(ana, 'PATCH', `matches/${match.id}`, { deckId: 'deck-12345', deckVersion: 1 })).status, 204);
  assert.equal((await call(ana, 'PATCH', `matches/${match.id}`, { opponentDeck: 'Boros Energy' })).status, 204);
  assert.deepEqual((await call(ana, 'GET', 'matches')).data, [{ ...match, deckId: 'deck-12345', deckVersion: 1, opponentDeck: 'Boros Energy' }]);

  // Users never see or delete each other's data
  assert.deepEqual((await call(bob, 'GET', 'matches')).data, []);
  await call(bob, 'DELETE', `matches/${match.id}`);
  assert.equal((await call(ana, 'GET', 'matches')).data.length, 1);

  assert.equal((await call(ana, 'DELETE', `matches/${match.id}`)).status, 204);
  assert.deepEqual((await call(ana, 'GET', 'matches')).data, []);
  assert.equal((await call(ana, 'PATCH', `matches/${match.id}`, { deckId: null })).status, 404);

  // Several at once, only from the user who asks
  for (const id of ['match-0001', 'match-0002', 'match-0003']) await call(ana, 'POST', 'matches', { ...match, id });
  const ids = ['match-0001', 'match-0002'];
  assert.equal((await call(ana, 'POST', 'matches/delete', { ids: [...ids, 'a/b'] })).status, 400);
  assert.equal((await call(bob, 'POST', 'matches/delete', { ids })).status, 204);
  assert.equal((await call(ana, 'GET', 'matches')).data.length, 3);
  assert.equal((await call(ana, 'POST', 'matches/delete', { ids })).status, 204);
  assert.deepEqual((await call(ana, 'GET', 'matches')).data.map(({ id }) => id), ['match-0003']);

  // Decks: Scryfall is replaced so the test does not depend on it
  const realFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = realFetch; });
  let scryfallUp = true;
  globalThis.fetch = async (url, options) => {
    if (!String(url).includes('api.scryfall.com')) return realFetch(url, options);
    const { identifiers } = JSON.parse(options.body);
    return Response.json({ data: CARDS.filter((c) => identifiers.some(({ name }) => c.name.toLowerCase() === name)) }, { status: scryfallUp ? 200 : 500 });
  };
  const list = (lands, extra = []) => ({
    name: 'Blink', format: 'Modern', main: [{ name: 'solitude', count: 4 }, { name: 'Plains', count: lands }, ...extra], side: [],
  });
  const put = (body, token = ana) => call(token, 'PUT', 'decks/deck-12345', body);

  const illegal = await put(list(55, [{ name: 'Black Lotus', count: 1 }]));
  assert.equal(illegal.status, 422);
  assert.deepEqual(illegal.data.problems, [{ code: 'notLegal', card: 'Black Lotus' }]);
  assert.deepEqual(illegal.data.legalFormats, ['Vintage']);
  assert.deepEqual((await call(ana, 'GET', 'decks')).data, []);

  const first = await put(list(56));
  assert.equal(first.status, 200);
  assert.deepEqual(first.data.versions[0].main[0], { name: 'Solitude', count: 4 });
  // Renaming keeps the version; changing cards adds one
  assert.equal((await put({ ...list(56), name: 'Esper' })).data.versions.length, 1);
  const edited = (await put(list(57))).data;
  assert.deepEqual(edited.versions.map((v) => v.number), [1, 2]);
  assert.deepEqual((await call(ana, 'GET', 'decks')).data, [edited]);
  assert.deepEqual((await call(bob, 'GET', 'decks')).data, []);

  scryfallUp = false;
  assert.equal((await put(list(58))).status, 503);
  assert.equal((await call(ana, 'DELETE', 'decks/deck-12345')).status, 204);
  assert.deepEqual((await call(ana, 'GET', 'decks')).data, []);
});
