import { Card } from './card';

export interface EscapeCard {
  card: Card;
  instanceId: string; // monotonic "ec-N" — player+police share one deck
}

export type EscapePhase =
  | 'player_turn'
  | 'police_thinking'      // 900ms: animating police advance
  | 'awaiting_continue'    // player must tap Continue to proceed
  | 'marked_return'        // Fingers' Marked Deck: one card goes back before the police move
  | 'won'
  | 'lost';

export type MeldType = 'set' | 'run';

export interface MeldResult { valid: true; type: MeldType; }
export interface MeldError  { valid: false; reason: string; }
export type MeldValidation = MeldResult | MeldError;

export interface TurnLogEntry {
  turn: number;
  playerAction: string;   // e.g. "Laid a match (set, 1 step)"
  policeAction: string;   // e.g. "Police closed in — now at step 4"
  policeEvents?: string[]; // separate police log events within the same turn
  playerPos: number;
  policePos: number;
}

export interface EscapeState {
  phase: EscapePhase;
  deck: EscapeCard[];
  playerHand: EscapeCard[];   // always 8 during play
  policeHand: EscapeCard[];   // always empty, kept for history compatibility
  playerPosition: number;     // 1–6, starts 4
  policePosition: number;     // 1–6, starts 6
  selectedIds: string[];      // instanceIds of selected player cards
  errorMessage: string | null;  // auto-clears after 2 s
  policeMessage: string | null; // shown during police turn
  outOfPlay: EscapeCard[];    // all cards no longer in deck
  infoMessage: string | null; // reshuffle notice, auto-clears after 3 s
  lastMeldType: MeldType | null;
  playerMelds: number;
  playerSets: number;
  playerRuns: number;
  playerCardsDrawn: number;
  playerDiscardCount: number;
  policeAlertLevel: number;
  alertMoves: number;         // police moves forced by a maxed alert meter
  policeMelds: number;
  policeCardsDrawn: number;
  turnsPlayed: number;
  // Steps the police were behind just before the winning move
  escapeGap: number | null;
  turnLog: TurnLogEntry[];
  lastPlayerAction: string | null;
  pendingPoliceAlertAction: string | null;
  // Steps from the police's start to the exit; False Trail adds one
  pathLength: number;
  exMachinaActive: boolean;
  falseTrailActive: boolean;
  fingersActive: boolean;
  // Fingers' Marked Deck: each refill draws one extra card and one goes back
  markedDeckActive: boolean;
}

export interface EscapeActions {
  initGame: (selectedPerkIds?: string[]) => void;
  toggleSelect: (instanceId: string) => void;
  layMeld: () => void;
  discard: () => void;
  runPoliceTurn: () => void;   // called by screen useEffect after 900 ms
  endPoliceTurn: () => void;   // called on Continue button press
  returnMarkedCard: (instanceId: string) => void;
  clearError: () => void;
  clearInfo: () => void;
}
