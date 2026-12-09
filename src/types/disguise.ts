import { Card } from './card';
import { PokerHand } from './jewelCases';

export interface DisguiseCard {
  instanceId: string;
  card: Card;
}

export type DisguisePhase = 'idle' | 'playing' | 'done' | 'timeout';

export interface DisguiseLineRef {
  kind: 'row' | 'column';
  index: number;
}

export interface DisguiseLine extends DisguiseLineRef {
  hand: PokerHand;
  points: number;
  // The VIP Lanyard's line, already counted double in points
  doubled?: boolean;
}

export interface DisguiseState {
  phase: DisguisePhase;
  // Row-major, DISGUISE_GRID_SIZE² cells
  grid: (DisguiseCard | null)[];
  // The rest of the shoe; the deal ends when the grid is full
  deck: DisguiseCard[];
  current: DisguiseCard | null;
  startTime: number | null;
  endTime: number | null;
  timeBonusMs: number;
  freezeUntilMs: number | null;
  lines: DisguiseLine[];
  score: number;
  // The score needed to pass; Sharp Eyes raises it
  passScore: number;
  bonusCutActive: boolean;
  // VIP Lanyard: true until the player picks the line that scores double
  lanyardPending: boolean;
  lanyard: DisguiseLineRef | null;
  // Rehearsal: how many of the upcoming cards are still on show
  rehearsalLeft: number;
  knucklesActive: boolean;
  // How many opening cards Knuckles shows (0 without him)
  knucklesPreview: number;
  velvetActive: boolean;
  // Velvet's Sleight Glove, unused this round
  gloveReady: boolean;
}

export interface DisguiseActions {
  initGame: (activeCrewIds?: string[], selectedPerkIds?: string[]) => void;
  // The Planning Room's Inside Contact: a fresh deal before the first move, keeping perks, crew and heat
  redeal: () => boolean;
  chooseLanyardLine: (line: DisguiseLineRef) => void;
  placeCard: (cell: number) => void;
  timeoutGame: () => void;
  activateFalseAlarm: () => boolean;
  activateTimeFreeze: () => boolean;
  endTimeFreeze: () => void;
  activateSecondLook: () => boolean;
  activateSleightGlove: () => boolean;
  activateRehearsal: () => boolean;
  swapCells: (a: number, b: number) => boolean;
}
