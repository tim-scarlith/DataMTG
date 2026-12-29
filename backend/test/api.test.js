import assert from 'node:assert/strict';
import { test } from 'node:test';

// Run with `npm run test:emulator` so real data is never touched
const skip = !process.env.FIRESTORE_EMULATOR_HOST && 'needs the Firebase emulators';

const match = {
  id: '91e17330-fc7f', playedAt: '2026-01-01T00:00:00.000Z', format: 'Modern', me: 'A', opponent: 'B',
  result: 'win', durationMs: 1, deckId: null,
  games: [{
    number: 1, result: 'win', onPlay: true, turns: 5, endReason: 'normal', myMulligans: 0, oppMulligans: 0, deckSize: 60,
    mine: [{ name: 'Solitude', land: false, drawn: true, played: true }], theirs: [],
  }],
};

async function signUp(email) {
  const url = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x`;
  const body = JSON.stringify({ email, password: 'secret1', returnSecureToken: true });
  return (await (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })).json()).idToken;
}

test('API through the Netlify handler', { skip }, async () => {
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
  assert.equal((await call(ana, 'POST', 'matches', { ...match, result: 'x' })).status, 400);
  assert.equal((await call(ana, 'POST', 'matches', match)).status, 201);
  assert.equal((await call(ana, 'POST', 'matches', match)).status, 409);
  assert.equal((await call(ana, 'PATCH', `matches/${match.id}`, { deckId: 'deck-12345' })).status, 204);
  assert.deepEqual((await call(ana, 'GET', 'matches')).data, [{ ...match, deckId: 'deck-12345' }]);

  // Users never see or delete each other's data
  assert.deepEqual((await call(bob, 'GET', 'matches')).data, []);
  await call(bob, 'DELETE', `matches/${match.id}`);
  assert.equal((await call(ana, 'GET', 'matches')).data.length, 1);

  assert.equal((await call(ana, 'DELETE', `matches/${match.id}`)).status, 204);
  assert.deepEqual((await call(ana, 'GET', 'matches')).data, []);
  assert.equal((await call(ana, 'PATCH', `matches/${match.id}`, { deckId: null })).status, 404);
  const deck = { id: 'deck-12345', name: 'Blink', main: [{ name: 'Solitude', count: 4 }], side: [] };
  assert.equal((await call(ana, 'POST', 'decks', deck)).status, 201);
  assert.deepEqual((await call(ana, 'GET', 'decks')).data, [deck]);
});
