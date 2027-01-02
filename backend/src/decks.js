import express from 'express';
import { db } from './firebase.js';
import { fetchCards, findProblems, legalFormats, normalize } from './legality.js';
import { deckInputSchema, idSchema } from './schemas.js';

const MAX_VERSIONS = 100;

const router = express.Router();
const deckRef = (req) =>
  db.collection('users').doc(req.uid).collection('decks').doc(idSchema.parse(req.params.id));

// Order does not count as a change
const sameCards = (a, b) => {
  const text = (list) => JSON.stringify(list.map((card) => `${card.name}|${card.count}`).sort());
  return text(a.main) === text(b.main) && text(a.side) === text(b.side);
};

router.get('/', async (req, res) => {
  const snapshot = await db.collection('users').doc(req.uid).collection('decks').get();
  res.json(snapshot.docs.map((doc) => doc.data()));
});

// Creates a deck or edits it; a new version is stored when its cards change
router.put('/:id', async (req, res) => {
  const ref = deckRef(req);
  const { name, format, ...input } = deckInputSchema.parse(req.body);

  let cards;
  try {
    cards = await fetchCards([...input.main, ...input.side].map((card) => card.name));
  } catch (error) {
    console.error(error);
    return res.status(503).json({ error: 'legality_unavailable' });
  }
  const problems = findProblems(format, input.main, input.side, cards);
  if (problems.length) {
    const formats = legalFormats(input.main, input.side, cards);
    return res.status(422).json({ error: 'illegal_deck', problems, legalFormats: formats });
  }

  const list = { main: normalize(input.main, cards), side: normalize(input.side, cards) };
  const deck = await db.runTransaction(async (transaction) => {
    const versions = (await transaction.get(ref)).data()?.versions ?? [];
    const last = versions.at(-1);
    if (!last || !sameCards(last, list)) {
      versions.push({ number: (last?.number ?? 0) + 1, savedAt: new Date().toISOString(), ...list });
    }
    const next = { id: ref.id, name, format, versions: versions.slice(-MAX_VERSIONS) };
    transaction.set(ref, next);
    return next;
  });
  res.json(deck);
});

router.delete('/:id', async (req, res) => {
  await deckRef(req).delete();
  res.status(204).end();
});

export default router;
