import { Card, Suit } from './card';

export interface RooftopCard {
  instanceId: string;
  card: Card;
}

export type RooftopPhase = 'player_turn' | 'marked_pick' | 'police_turn' | 'won' | 'lost';

export interface RooftopState {
  phase: RooftopPhase;
  deck: RooftopCard[];
  discard: RooftopCard[];
  activeSuit: Suit;
  playerHand: RooftopCard[];
  policeHand: RooftopCard[];
  playerPosition: number;
  policePosition: number;
  alertLevel: number;
  alertMoves: number;
  cardsPlayed: number;
  cardsDrawn: number;
  eightsPlayed: number;
  turnsPlayed: number;
  // Steps the police were behind just before the winning move
  escapeGap: number | null;
  lastPoliceAction: string | null;
  // A perk that just fired, until the next play or draw
  spiderActive: boolean;
  // Spider's Grappling Line, unused this run: the first suit match moves two roofs
  grappleReady: boolean;
  // Fingers' Marked Deck: each draw offers two cards to keep one
  markedDeckActive: boolean;
  markedChoice: RooftopCard[] | null;
  fingersActive: boolean;
  fireEscapeActive: boolean;
  // Fire Escape hasn't fired yet
  fireEscapeReady: boolean;
  wildCardActive: boolean;
  // The last draw was made with no play in hand; if there's still none, the next draw is a sure play
  stuckDraw: boolean;
}

export interface RooftopActions {
  initGame: (selectedPerkIds?: string[]) => void;
  playCard: (instanceId: string, chosenSuit?: Suit) => void;
  drawCard: () => void;
  keepMarkedCard: (instanceId: string) => void;
  runPoliceTurn: () => void;
}
