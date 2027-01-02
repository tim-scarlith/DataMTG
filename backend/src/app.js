import express from 'express';
import { auth, db } from './firebase.js';
import decks from './decks.js';
import { idSchema, matchPatchSchema, matchSchema } from './schemas.js';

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

const matches = express.Router();
const userMatches = (req) => db.collection('users').doc(req.uid).collection('matches');
const matchRef = (req) => userMatches(req).doc(idSchema.parse(req.params.id));

matches.get('/', async (req, res) => {
  const snapshot = await userMatches(req).get();
  res.json(snapshot.docs.map((doc) => doc.data()));
});

matches.post('/', async (req, res) => {
  const match = matchSchema.parse(req.body);
  await userMatches(req).doc(match.id).create(match);
  res.status(201).json(match);
});

matches.patch('/:id', async (req, res) => {
  await matchRef(req).update(matchPatchSchema.parse(req.body));
  res.status(204).end();
});

matches.delete('/:id', async (req, res) => {
  await matchRef(req).delete();
  res.status(204).end();
});

const app = express();
app.disable('x-powered-by');
app.use('/api', requireUser, express.json({ limit: '900kb' }));
app.use('/api/matches', matches);
app.use('/api/decks', decks);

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
