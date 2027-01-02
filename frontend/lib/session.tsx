'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase.ts';
import type { Deck, DeckCard, Match } from './types.ts';

export interface PickedCard {
  name: string;
  copies: number; // 1 to 4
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

  const isAccount = status === 'account';

  const setMatches = (change: (matches: Match[]) => Match[]) =>
    setData((prev) => ({ ...prev, matches: change(prev.matches) }));

  async function addMatch(match: Match) {
    if (isAccount) await api('matches', 'POST', match);
    setMatches((matches) => [...matches, match]);
  }

  async function updateMatch(id: string, patch: Partial<Match>) {
    if (isAccount) await api(`matches/${id}`, 'PATCH', patch);
    setMatches((matches) => matches.map((match) => (match.id === id ? { ...match, ...patch } : match)));
  }

  async function removeMatch(id: string) {
    if (isAccount) await api(`matches/${id}`, 'DELETE');
    setMatches((matches) => matches.filter((match) => match.id !== id));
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
    addMatch, updateMatch, removeMatch, saveDeck, removeDeck, enterAsGuest, exit, reload: load,
  };
}

const Context = createContext<ReturnType<typeof useSessionState> | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  return <Context value={useSessionState()}>{children}</Context>;
}

export const useSession = () => useContext(Context)!;
