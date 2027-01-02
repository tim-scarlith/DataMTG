'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { loadReference, META_FORMATS } from './archetypes.ts';
import { excessMatches } from './decks.ts';
import { auth } from './firebase.ts';
import type { Deck, DeckCard, Match } from './types.ts';

export interface PickedCard {
  name: string;
  copies: number;
}

interface Data {
  matches: Match[];
  decks: Deck[];
}

interface Picks {
  mine: PickedCard[];
  theirs: PickedCard[];
}

export interface DeckInput {
  name: string;
  format: string;
  main: DeckCard[];
  side: DeckCard[];
}

export interface DeckProblem {
  code: string;
  card?: string;
  count?: number;
  min?: number;
  max?: number;
}

export class ApiError extends Error {
  constructor(public status: number, public body: { problems?: DeckProblem[]; legalFormats?: string[] }) {
    super(`API ${status}`);
  }
}

type Status = 'loading' | 'signedOut' | 'guest' | 'account' | 'error';

const GUEST_KEY = 'guest-data';
const emptyData: Data = { matches: [], decks: [] };

async function api(path: string, method = 'GET', body?: unknown) {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${await auth?.currentUser?.getIdToken()}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => ({})));
  return response.status === 204 ? null : response.json();
}

function useSessionState() {
  const [status, setStatus] = useState<Status>('loading');
  const [data, setData] = useState<Data>(emptyData);
  // Cards chosen in the filters of each page: 'all' or a deck id
  const [picks, setPicks] = useState<Record<string, Picks>>({});

  const load = useCallback(async () => {
    const uid = auth?.currentUser?.uid;
    setStatus('loading');
    try {
      const [matches, decks] = await Promise.all([api('matches'), api('decks')]);
      // Ignore the answer if the user changed meanwhile
      if (auth?.currentUser?.uid !== uid) return;
      setData({ matches, decks });
      setStatus('account');
    } catch {
      if (auth?.currentUser?.uid === uid) setStatus('error');
    }
  }, []);

  const reset = useCallback(() => {
    setData(emptyData);
    setPicks({});
  }, []);

  useEffect(() => {
    const saved = sessionStorage.getItem(GUEST_KEY);
    if (saved) {
      setData(JSON.parse(saved));
      setStatus('guest');
    } else if (!auth) setStatus('signedOut');
    if (!auth) return;
    return onAuthStateChanged(auth, (user) => {
      if (user) {
        sessionStorage.removeItem(GUEST_KEY);
        reset();
        load();
      } else if (!sessionStorage.getItem(GUEST_KEY)) {
        reset();
        setStatus('signedOut');
      }
    });
  }, [load, reset]);

  // Guest data lives only in this tab
  useEffect(() => {
    if (status !== 'guest') return;
    try {
      sessionStorage.setItem(GUEST_KEY, JSON.stringify(data));
    } catch {
      // Storage full: data stays in memory until the tab is reloaded
    }
  }, [status, data]);

  // Renders again when the tournament decks of a format arrive
  const [, setLoaded] = useState(0);
  const formats = [...new Set(data.matches.map((match) => match.format))].sort().join();
  useEffect(() => {
    for (const format of formats.split(',').filter((name) => META_FORMATS.includes(name))) {
      loadReference(format).then((found) => found && setLoaded((count) => count + 1));
    }
  }, [formats]);

  const isAccount = status === 'account';

  // Always the latest list, also between uploads of the same batch
  const latest = useRef(data.matches);
  useEffect(() => {
    latest.current = data.matches;
  }, [data.matches]);

  function setMatches(change: (matches: Match[]) => Match[]) {
    const matches = change(latest.current);
    latest.current = matches;
    setData((prev) => ({ ...prev, matches }));
  }

  // Deletes the oldest matches over the deck limit and returns how many
  async function trimDeck(deckId: string | null | undefined, uploaded: Set<string>) {
    if (!deckId) return 0;
    let removed = 0;
    try {
      for (const match of excessMatches(latest.current, deckId, uploaded)) {
        await removeMatch(match.id);
        removed++;
      }
    } catch {
      // The new match is already saved; the next upload trims the rest
    }
    return removed;
  }

  // `uploaded` holds the ids of the current batch
  async function addMatch(match: Match, uploaded: Set<string>) {
    if (isAccount) await api('matches', 'POST', match);
    setMatches((matches) => [...matches, match]);
    return trimDeck(match.deckId, uploaded);
  }

  async function updateMatch(id: string, patch: Partial<Match>, uploaded = new Set([id])) {
    if (isAccount) await api(`matches/${id}`, 'PATCH', patch);
    setMatches((matches) => matches.map((match) => (match.id === id ? { ...match, ...patch } : match)));
    return trimDeck(patch.deckId, uploaded);
  }

  async function removeMatch(id: string) {
    if (isAccount) await api(`matches/${id}`, 'DELETE');
    setMatches((matches) => matches.filter((match) => match.id !== id));
  }

  async function removeMatches(ids: string[]) {
    if (isAccount) await api('matches/delete', 'POST', { ids });
    setMatches((matches) => matches.filter((match) => !ids.includes(match.id)));
  }

  // Decks exist only for accounts
  async function saveDeck(id: string, input: DeckInput) {
    const deck: Deck = await api(`decks/${id}`, 'PUT', input);
    setData((prev) => ({ ...prev, decks: [...prev.decks.filter((item) => item.id !== id), deck] }));
  }

  async function removeDeck(id: string) {
    await api(`decks/${id}`, 'DELETE');
    setData((prev) => ({ ...prev, decks: prev.decks.filter((deck) => deck.id !== id) }));
  }

  function enterAsGuest() {
    sessionStorage.setItem(GUEST_KEY, JSON.stringify(emptyData));
    reset();
    setStatus('guest');
  }

  async function exit() {
    sessionStorage.removeItem(GUEST_KEY);
    if (auth?.currentUser) await signOut(auth);
    reset();
    setStatus('signedOut');
  }

  return {
    status, isAccount, ...data, picks, setPicks,
    addMatch, updateMatch, removeMatch, removeMatches, saveDeck, removeDeck, enterAsGuest, exit, reload: load,
  };
}

const Context = createContext<ReturnType<typeof useSessionState> | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  return <Context value={useSessionState()}>{children}</Context>;
}

export const useSession = () => useContext(Context)!;
