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
  // Nitro: a trick won with trump counts twice
  nitroActive: boolean;
  fingersActive: boolean;
  wheelsActive: boolean;
  // Wheels' Scanner Radio, unused this Chase
  radioReady: boolean;
  // Tricks the route has been held back by the Scanner Radio
  routeDelay: number;
  // Police cards shown by the Scanner
  scannedIds: string[];
  // Smoke Bomb: the next trick the police win doesn't count
  smokeBombArmed: boolean;
  // The last trick the police won but Smoke Bomb wiped out
  lastTrickSmoked: boolean;
  // Fake Plates: the card that lost the trick can't be played again in the replay
  replayBannedId: string | null;
}

export interface ChaseActions {
  initGame: (activeCrewIds?: string[], selectedPerkIds?: string[]) => void;
  playCard: (instanceId: string) => void;
  runPoliceTurn: () => void;
  collectTrick: () => void;
  activateScanner: () => boolean;
  activateShortcut: (suit: Suit) => boolean;
  activateFakePlates: () => boolean;
  activateFalseTrail: () => boolean;
  activateSmokeBomb: () => boolean;
  activateExMachina: () => boolean;
  activateScannerRadio: () => boolean;
}
