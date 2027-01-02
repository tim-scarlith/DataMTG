import type { Game, Match, Result, SeenCard } from './types.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any;

const MAX_BYTES = 100 * 1024 * 1024;
const ZONES = ['hand', 'battlefield', 'graveyard', 'exile'];
const RESULTS = ['win', 'loss', 'draw'];

export class ReplayError extends Error {}

// Patch format: see docs/REPLAY_FORMAT.md
export function applyPatch(value: Json, patch: Json): Json {
  if ('s' in patch) return patch.s;
  if (patch.a) {
    const byId = new Map((value ?? []).map((item: Json) => [item.id, item]));
    return patch.a.map((item: Json) => {
      if ('v' in item) return item.v;
      const current = byId.get(item.id);
      return item.p ? applyPatch(current, item.p) : current;
    });
  }
  const next = { ...value };
  for (const [key, child] of Object.entries(patch.o ?? {})) next[key] = applyPatch(next[key], child);
  for (const key of patch.d ?? []) delete next[key];
  return next;
}

async function gunzip(file: Blob): Promise<string> {
  const reader = file.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.length;
    if (size > MAX_BYTES) throw new ReplayError('too_large');
    text += decoder.decode(value, { stream: true });
  }
}

export async function parseReplay(file: Blob): Promise<Match> {
  let lines: Json[];
  try {
    lines = (await gunzip(file)).trim().split('\n').map((line) => JSON.parse(line));
  } catch (error) {
    throw error instanceof ReplayError ? error : new ReplayError('invalid');
  }
  const header = lines[0];
  if (header?.format !== 'endstep-replay') throw new ReplayError('invalid');
  if (header.formatVersion !== 1) throw new ReplayError('version');
  try {
    return readMatch(header, lines.slice(1));
  } catch (error) {
    throw error instanceof ReplayError ? error : new ReplayError('invalid');
  }
}

function readMatch(header: Json, lines: Json[]): Match {
  const me = String(header.seat);
  const games: Game[] = [];
  let state: Json = null;
  let matchId = '';
  let game: Game | null = null;
  let names = new Map<number, string>();
  let cards = { mine: new Map<string, SeenCard>(), theirs: new Map<string, SeenCard>() };

  function mark(card: Json, flags: { drawn?: boolean; played?: boolean }) {
    if (!card?.name || card.isToken || card.isCopyOfRealCard || card.faceDown || card.name === 'Hidden card') return;
    // Keep the first name so transformed cards count once
    if (!names.has(card.id)) names.set(card.id, card.name);
    const name = names.get(card.id)!;
    const side = String(card.ownerId) === me ? cards.mine : cards.theirs;
    // Phyrexian mana can be paid with life, so it says nothing about the deck's colors
    const colors = /^[WUBRG]+$/.test(card.color) && !/\/P\}/.test(card.manaCost ?? '') ? card.color : '';
    const seen = side.get(name) ?? { name, colors, land: false, drawn: false, played: false };
    seen.land ||= !!card.types?.includes('Land');
    seen.drawn ||= !!flags.drawn;
    seen.played ||= !!flags.played;
    side.set(name, seen);
  }

  function scanState() {
    if (!game || !state) return;
    if (Number(state.turnNumber) < 1) {
      // Before turn 1 hands can still be mulliganed: only read the deck size
      const player = state.players.find((p: Json) => p.id === me);
      game.deckSize = Math.max(game.deckSize, player.librarySize + player.handSize);
      return;
    }
    for (const player of state.players) {
      for (const zone of ZONES) {
        for (const card of player[zone] ?? []) {
          mark(card, { drawn: zone === 'hand', played: zone === 'battlefield' });
        }
      }
    }
    for (const item of state.stack ?? []) mark(item.sourceCard, {});
  }

  function readEvent(event: Json) {
    if (!game) return;
    const mine = String(event.playerIndex) === me;
    if (event.type === 'GAME_STARTED') game.onPlay = mine;
    if (event.type === 'HAND_SETTLED') game[mine ? 'myMulligans' : 'oppMulligans'] = event.mulligans ?? 0;
    if (event.type === 'GAME_OUTCOME') {
      game.turns = event.turnNumber ?? 0;
      game.endReason = event.endReason ?? '';
    }
    if (event.type === 'SPELL_CAST' || event.type === 'LAND_PLAYED') {
      const name = names.get(event.cardId);
      const seen = name && (cards.mine.get(name) ?? cards.theirs.get(name));
      const side = mine ? cards.mine : cards.theirs;
      if (seen && side.has(name)) side.get(name)!.played = true;
      else pendingPlays.add(event.cardId);
    }
  }

  // Cards cast before their name was visible in the state
  let pendingPlays = new Set<number>();
  function settlePending() {
    for (const id of pendingPlays) {
      const name = names.get(id);
      if (!name) continue;
      const seen = cards.theirs.get(name) ?? cards.mine.get(name);
      if (seen) seen.played = true;
      pendingPlays.delete(id);
    }
  }

  for (const line of lines) {
    if (line.k === 'key') {
      state = line.state;
      matchId ||= state.gameId;
      scanState();
    } else if (line.k === 'diff') {
      state = applyPatch(state, line.patch);
      scanState();
      settlePending();
    } else if (line.k === 'event') {
      readEvent(line.event);
    } else if (line.k === 'chapter' && line.edge === 'start') {
      names = new Map();
      cards = { mine: new Map(), theirs: new Map() };
      pendingPlays = new Set();
      game = {
        number: line.game, result: 'draw', onPlay: false, turns: 0, endReason: '',
        myMulligans: 0, oppMulligans: 0, deckSize: 0, mine: [], theirs: [],
      };
    } else if (line.k === 'chapter' && line.edge === 'end' && game) {
      if (RESULTS.includes(line.outcome)) {
        games.push({
          ...game,
          result: line.outcome as Result,
          mine: [...cards.mine.values()],
          theirs: [...cards.theirs.values()],
        });
      }
      game = null;
    }
  }

  if (!matchId || !games.length) throw new ReplayError('incomplete');
  const player = (mine: boolean) => header.players.find((p: Json) => (String(p.seat) === me) === mine)?.name;
  return {
    id: matchId,
    playedAt: header.recordedAt,
    format: header.formatId || 'Unknown',
    me: player(true) || 'Player',
    opponent: player(false) || 'Opponent',
    result: RESULTS.includes(header.result) ? header.result : matchResult(games),
    durationMs: lines.at(-1).t,
    deckId: null,
    deckVersion: null,
    opponentDeck: null,
    games,
  };
}

function matchResult(games: Game[]): Result {
  const score = games.reduce((sum, g) => sum + (g.result === 'win' ? 1 : g.result === 'loss' ? -1 : 0), 0);
  return score > 0 ? 'win' : score < 0 ? 'loss' : 'draw';
}
