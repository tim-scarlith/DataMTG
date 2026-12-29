export type Result = 'win' | 'loss' | 'draw';

export interface SeenCard {
  name: string;
  land: boolean;
  drawn: boolean; // was in hand after mulligans
  played: boolean; // cast, played as a land or put onto the battlefield
}

export interface Game {
  number: number;
  result: Result;
  onPlay: boolean;
  turns: number;
  endReason: string;
  myMulligans: number;
  oppMulligans: number;
  deckSize: number;
  mine: SeenCard[];
  theirs: SeenCard[];
}

export interface Match {
  id: string;
  playedAt: string;
  format: string;
  me: string;
  opponent: string;
  result: Result;
  durationMs: number;
  deckId: string | null;
  games: Game[];
}

export interface DeckCard {
  name: string;
  count: number;
}

export interface Deck {
  id: string;
  name: string;
  main: DeckCard[];
  side: DeckCard[];
}
