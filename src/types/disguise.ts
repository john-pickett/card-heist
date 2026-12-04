import { Card } from './card';
import { PokerHand } from './jewelCases';

export interface DisguiseCard {
  instanceId: string;
  card: Card;
}

export type DisguisePhase = 'idle' | 'playing' | 'done' | 'timeout';

export interface DisguiseLine {
  kind: 'row' | 'column';
  index: number;
  hand: PokerHand;
  points: number;
}

export interface DisguiseState {
  phase: DisguisePhase;
  // Row-major, DISGUISE_GRID_SIZE² cells
  grid: (DisguiseCard | null)[];
  deck: DisguiseCard[];
  current: DisguiseCard | null;
  startTime: number | null;
  endTime: number | null;
  lines: DisguiseLine[];
  score: number;
}

export interface DisguiseActions {
  initGame: () => void;
  placeCard: (cell: number) => void;
  timeoutGame: () => void;
}
