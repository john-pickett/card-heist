import { Card, Suit } from './card';

export interface ChaseCard {
  instanceId: string;
  card: Card;
}

export type ChaseSide = 'player' | 'police';

export type ChasePhase = 'player_turn' | 'police_turn' | 'trick_complete' | 'won' | 'lost';

export interface ChaseTrick {
  leader: ChaseSide;
  playerCard: ChaseCard | null;
  policeCard: ChaseCard | null;
  winner: ChaseSide | null;
}

export interface ChaseState {
  phase: ChasePhase;
  playerHand: ChaseCard[];
  policeHand: ChaseCard[];
  hidden: ChaseCard[];
  // One suit per stretch of tricks; only the current one is shown
  route: Suit[];
  trickNumber: number;
  trick: ChaseTrick;
  played: ChaseCard[];
  playerTricks: number;
  policeTricks: number;
  trumpWins: number;
  // Suits the player has failed to follow; the police remember these
  playerVoids: Suit[];
}

export interface ChaseActions {
  initGame: () => void;
  playCard: (instanceId: string) => void;
  runPoliceTurn: () => void;
  collectTrick: () => void;
}
