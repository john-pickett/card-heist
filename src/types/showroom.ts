import { Card } from './card';

export interface ShowroomCard {
  instanceId: string;
  card: Card;
  matched: boolean;
  // Shown face up from the start (Knuckles); still needs matching
  known: boolean;
}

export type ShowroomPhase = 'idle' | 'playing' | 'done' | 'timeout' | 'tripped';

export interface ShowroomState {
  phase: ShowroomPhase;
  cards: ShowroomCard[];
  flipped: string[];
  mismatch: boolean;
  mismatches: number;
  alarm: number;
  softGlovesLeft: number;
  totalFlips: number;
  startTime: number | null;
  endTime: number | null;
  timeBonusMs: number;
  freezeUntilMs: number | null;
  revealUntilMs: number | null;
  bonusCutActive: boolean;
  magpieActive: boolean;
  // Magpie's Pocket Mirror, unused this round
  mirrorReady: boolean;
}

export interface ShowroomActions {
  initGame: (activeCrewIds?: string[], selectedPerkIds?: string[]) => void;
  // The Planning Room's Inside Contact: a fresh deal before the first move, keeping perks, crew and heat
  redeal: () => boolean;
  flipCard: (instanceId: string) => void;
  clearMismatch: () => void;
  timeoutGame: () => void;
  activateFalseAlarm: () => boolean;
  activateTimeFreeze: () => boolean;
  endTimeFreeze: () => void;
  activatePenlight: () => boolean;
  activatePocketMirror: () => boolean;
}
