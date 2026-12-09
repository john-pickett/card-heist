import { Card } from './card';

export interface JewelCard {
  instanceId: string;
  card: Card;
}

export type PokerHand =
  | 'nothing'
  | 'pair'
  | 'two-pair'
  | 'three-kind'
  | 'straight'
  | 'flush'
  | 'full-house'
  | 'four-kind'
  | 'straight-flush'
  | 'five-kind'
  | 'royal-flush';

export interface JewelCase {
  hand: JewelCard[];
  held: boolean[];
  drawsLeft: number;
  result: PokerHand | null;
  // Deadlock: a hand one card short of a straight or flush pays as two pair
  nearMissPaid: boolean;
  gold: number;
}

// revealed: a case's final hand is showing until the player moves on
export type JewelCasesPhase = 'holding' | 'revealed' | 'done';

export interface JewelCasesState {
  phase: JewelCasesPhase;
  deck: JewelCard[];
  cases: JewelCase[];
  caseIndex: number;
  // Loupe: the next cards off the deck, in draw order
  peekCards: JewelCard[] | null;
  pasteSwapActive: boolean;
  secondDrawActive: boolean;
  deadlockActive: boolean;
  // The Appraiser (job modifier): Two Pair pays like a Pair
  appraiserActive: boolean;
  // Morrow's Velvet Tray, unused this heist: a drawn case can be drawn again
  trayReady: boolean;
}

export interface JewelCasesActions {
  initGame: (selectedPerkIds?: string[]) => void;
  toggleHold: (cardIndex: number) => void;
  draw: () => void;
  nextCase: () => void;
  activateLoupe: () => boolean;
  activateVelvetTray: () => boolean;
}
