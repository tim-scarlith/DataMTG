import { z } from 'zod';
import { FORMATS } from './legality.js';

export const idSchema = z.string().regex(/^[\w-]{8,64}$/);

export const idsSchema = z.object({ ids: z.array(idSchema).min(1).max(1000) });

export const formatSchema = z.enum(Object.keys(FORMATS));

const name = z.string().min(1).max(200);
const result = z.enum(['win', 'loss', 'draw']);
const count = z.number().int().min(0).max(100000);

const seenCard = z.object({
  name,
  colors: z.string().max(10),
  land: z.boolean(),
  drawn: z.boolean(),
  played: z.boolean(),
});

const game = z.object({
  number: count,
  result,
  onPlay: z.boolean(),
  turns: count,
  endReason: z.string().max(50),
  myMulligans: count,
  oppMulligans: count,
  deckSize: count,
  mine: z.array(seenCard).max(300),
  theirs: z.array(seenCard).max(300),
});

export const matchSchema = z.object({
  id: idSchema,
  playedAt: z.iso.datetime(),
  format: name,
  me: name,
  opponent: name,
  result,
  durationMs: z.number().int().min(0),
  deckId: idSchema.nullable(),
  deckVersion: count.nullable(),
  opponentDeck: z.string().min(1).max(100).nullable(),
  games: z.array(game).min(1).max(10),
});

export const matchPatchSchema = matchSchema.pick({ deckId: true, deckVersion: true, opponentDeck: true }).partial();

const deckCards = z.array(z.object({ name, count: z.number().int().min(1).max(250) })).max(250);

export const deckInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  format: formatSchema,
  main: deckCards.min(1),
  side: deckCards,
});
