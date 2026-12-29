'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase.ts';
import type { Deck, Match } from './types.ts';

export interface PickedCard {
  name: string;
  copies: number | null; // null until the user answers
}

interface Data {
  matches: Match[];
  decks: Deck[];
}

type Status = 'loading' | 'signedOut' | 'guest' | 'account' | 'error';
type Kind = keyof Data;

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
  if (!response.ok) throw new Error(`API ${response.status}`);
  return response.status === 204 ? null : response.json();
}

function useSessionState() {
  const [status, setStatus] = useState<Status>('loading');
  const [data, setData] = useState<Data>(emptyData);
  const [myCards, setMyCards] = useState<PickedCard[]>([]);
  const [theirCards, setTheirCards] = useState<PickedCard[]>([]);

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
    setMyCards([]);
    setTheirCards([]);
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

  async function add<K extends Kind>(kind: K, item: Data[K][number]) {
    if (isAccount) await api(kind, 'POST', item);
    setData((prev) => ({ ...prev, [kind]: [...prev[kind], item] }));
  }

  async function remove(kind: Kind, id: string) {
    if (isAccount) await api(`${kind}/${id}`, 'DELETE');
    setData((prev) => ({ ...prev, [kind]: prev[kind].filter((item) => item.id !== id) }));
  }

  async function setMatchDeck(id: string, deckId: string | null) {
    if (isAccount) await api(`matches/${id}`, 'PATCH', { deckId });
    setData((prev) => ({
      ...prev,
      matches: prev.matches.map((match) => (match.id === id ? { ...match, deckId } : match)),
    }));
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
    status, ...data, myCards, setMyCards, theirCards, setTheirCards,
    add, remove, setMatchDeck, enterAsGuest, exit, reload: load,
  };
}

const Context = createContext<ReturnType<typeof useSessionState> | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  return <Context value={useSessionState()}>{children}</Context>;
}

export const useSession = () => useContext(Context)!;
