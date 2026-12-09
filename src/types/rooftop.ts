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
  policeSkipTurns: number;
  lastPoliceAction: string | null;
  spiderActive: boolean;
  // Spider's Grappling Line, unused this run: the first suit match moves two roofs
  grappleReady: boolean;
  // Fingers' Marked Deck: each draw offers two cards to keep one
  markedDeckActive: boolean;
  markedChoice: RooftopCard[] | null;
  fingersActive: boolean;
  parkourActive: boolean;
}

export interface RooftopActions {
  initGame: (selectedPerkIds?: string[]) => void;
  playCard: (instanceId: string, chosenSuit?: Suit) => void;
  playPair: (firstId: string, secondId: string, chosenSuit?: Suit) => void;
  drawCard: () => void;
  keepMarkedCard: (instanceId: string) => void;
  runPoliceTurn: () => void;
  activateFalseTrail: () => boolean;
  activateSmokeBomb: () => boolean;
  activateExMachina: () => boolean;
  activateWildCard: () => boolean;
  activateFireEscape: () => boolean;
  activateBananaPeel: () => boolean;
}
