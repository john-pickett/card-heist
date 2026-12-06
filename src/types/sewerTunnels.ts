import { Card, Suit } from './card';

export interface SewerCard {
  instanceId: string;
  card: Card;
}

export interface SewerBoard {
  // Each column lists cards bottom to top; the last card is the one you can move
  columns: SewerCard[][];
  cells: (SewerCard | null)[];
  // The highest rank home for each suit (0 = none)
  foundations: Record<Suit, number>;
}

export type SewerSource = { kind: 'column'; index: number } | { kind: 'cell'; index: number };
export type SewerTarget = SewerSource | { kind: 'foundation' };

export interface SewerMove {
  from: SewerSource;
  to: SewerTarget;
  count: number;
}

export type SewerPhase = 'playing' | 'won' | 'lost';

export interface SewerSnapshot {
  board: SewerBoard;
  policeSteps: number;
  smokeMovesLeft: number;
  movesMade: number;
}

export interface SewerTunnelsState {
  phase: SewerPhase;
  board: SewerBoard;
  // Moves the police have counted; every move except sending a card home counts
  policeSteps: number;
  // Moves it takes the police to cover one section (Rat King slows them)
  movesPerSection: number;
  // Sections cleared without sending cards home (Ex Machina)
  bonusSections: number;
  movesMade: number;
  // The fewest sections the police have been behind you this run
  closestGap: number;
  // Smoke Bomb: this many more moves don't count for the police
  smokeMovesLeft: number;
  // Flashlight: the board before each of the last few moves
  history: SewerSnapshot[];
  stormDrainActive: boolean;
  ratKingActive: boolean;
  fingersActive: boolean;
}

export interface SewerTunnelsActions {
  initGame: (activeCrewIds?: string[], selectedPerkIds?: string[]) => void;
  makeMove: (move: SewerMove) => boolean;
  activateFlashlight: () => boolean;
  activateRatBait: () => boolean;
  activateCrowbar: (instanceId: string) => boolean;
  activateFalseTrail: () => boolean;
  activateSmokeBomb: () => boolean;
  activateExMachina: () => boolean;
}
