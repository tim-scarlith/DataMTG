export type Result = 'win' | 'loss' | 'draw';

export interface SeenCard {
  name: string;
  colors: string; // mana colors, for example "WR"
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
  deckVersion: number | null;
  opponentDeck: string | null; // set only when the user corrects it
  games: Game[];
}

export interface DeckCard {
  name: string;
  count: number;
}

export interface DeckVersion {
  number: number;
  savedAt: string;
  main: DeckCard[];
  side: DeckCard[];
}

export interface Deck {
  id: string;
  name: string;
  format: string;
  versions: DeckVersion[]; // oldest first
}
