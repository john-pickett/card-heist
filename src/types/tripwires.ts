import { Card } from './card';

export interface TripwireCard {
  instanceId: string;
  card: Card;
}

// done: every card cleared, or the draw pile ran out with nothing to clear (the alarm trips)
export type TripwiresPhase = 'idle' | 'playing' | 'done' | 'timeout';

export interface TripwiresState {
  phase: TripwiresPhase;
  // 28 slots: three peak tops, then rows of 6, 9 and the base row of 10. null once cleared
  tableau: (TripwireCard | null)[];
  faceUp: boolean[];
  // The next card to turn is first
  stock: TripwireCard[];
  // The top card is last
  discard: TripwireCard[];
  cleared: number;
  // Clears since the last draw
  chain: number;
  // Chain bonus from chains already broken
  chainPoints: number;
  // Seconds left × points, added when every card is cleared
  clearPoints: number;
  startTime: number | null;
  endTime: number | null;
  timeBonusMs: number;
  freezeUntilMs: number | null;
  // Spare Key: a discard set aside to bring back later
  heldCard: TripwireCard | null;
  bypassActive: boolean;
  bonusCutActive: boolean;
  laceyActive: boolean;
  knucklesActive: boolean;
}

export interface TripwiresActions {
  initGame: (activeCrewIds?: string[], selectedPerkIds?: string[]) => void;
  // The Planning Room's Inside Contact: a fresh deal before the first move, keeping perks, crew and heat
  redeal: () => boolean;
  clearCard: (slot: number) => boolean;
  drawCard: () => boolean;
  timeoutGame: () => void;
  activateFalseAlarm: () => boolean;
  activateTimeFreeze: () => boolean;
  endTimeFreeze: () => void;
  activateWireCutters: (slot: number) => boolean;
  activateThermalGoggles: (peak: number) => boolean;
  activateSpareKey: () => boolean;
  returnSpareKey: () => boolean;
}
