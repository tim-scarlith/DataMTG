import express from 'express';
import { auth, db } from './firebase.js';
import { deckSchema, idSchema, matchPatchSchema, matchSchema } from './schemas.js';

const ALREADY_EXISTS = 6;
const NOT_FOUND = 5;

async function requireUser(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  try {
    req.uid = (await auth.verifyIdToken(token)).uid;
  } catch {
    return res.status(401).json({ error: 'unauthorized' });
  }
  next();
}

// CRUD routes for a collection owned by the signed-in user
function userCollection(name, schema, patchSchema) {
  const router = express.Router();
  const collection = (req) => db.collection('users').doc(req.uid).collection(name);

  router.get('/', async (req, res) => {
    const snapshot = await collection(req).get();
    res.json(snapshot.docs.map((doc) => doc.data()));
  });

  router.post('/', async (req, res) => {
    const item = schema.parse(req.body);
    await collection(req).doc(item.id).create(item);
    res.status(201).json(item);
  });

  if (patchSchema) {
    router.patch('/:id', async (req, res) => {
      await collection(req).doc(idSchema.parse(req.params.id)).update(patchSchema.parse(req.body));
      res.status(204).end();
    });
  }

  router.delete('/:id', async (req, res) => {
    await collection(req).doc(idSchema.parse(req.params.id)).delete();
    res.status(204).end();
  });

  return router;
}

const app = express();
app.disable('x-powered-by');
app.use('/api', requireUser, express.json({ limit: '900kb' }));
app.use('/api/matches', userCollection('matches', matchSchema, matchPatchSchema));
app.use('/api/decks', userCollection('decks', deckSchema));

app.use((req, res) => res.status(404).json({ error: 'not_found' }));

app.use((err, req, res, next) => {
  if (err.name === 'ZodError') return res.status(400).json({ error: 'invalid_data' });
  if (err.code === ALREADY_EXISTS) return res.status(409).json({ error: 'already_exists' });
  if (err.code === NOT_FOUND) return res.status(404).json({ error: 'not_found' });
  if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: 'bad_request' });
  console.error(err);
  res.status(500).json({ error: 'server_error' });
});

export default app;
