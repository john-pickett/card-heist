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

export type JewelCasesPhase = 'holding' | 'done';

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
}

export interface JewelCasesActions {
  initGame: (selectedPerkIds?: string[]) => void;
  toggleHold: (cardIndex: number) => void;
  draw: () => void;
  activateLoupe: () => boolean;
}
