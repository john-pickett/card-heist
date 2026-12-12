import { Card, Rank } from './card';

export interface CombinationCard {
  instanceId: string;
  card: Card;
}

// exact 🟢 · present 🟡 (in the code, another slot) · near 🟠 (Deadlock: one rank off) · absent
export type SlotMark = 'exact' | 'present' | 'near' | 'absent';

export interface SlotClue {
  mark: SlotMark;
  // Code Book: whether this slot's code rank is higher or lower than the guess (null on an exact slot)
  direction: 'higher' | 'lower' | null;
}

export interface CombinationGuess {
  ranks: Rank[];
  clues: SlotClue[];
  // The Professor's first guess: came out of no pool and doesn't count against par
  free: boolean;
}

export interface CombinationVault {
  id: number;
  name: string;
  dial: Rank[];
  par: number;
  value: number;
  step: number;
  floor: number;
  code: CombinationCard[];
  guesses: CombinationGuess[];
  // Smudge Powder: ranks crossed off the dial because they aren't in the code
  crossedOff: Rank[];
  cracked: boolean;
}

export type CombinationPhase = 'guessing' | 'done';

export interface CombinationState {
  phase: CombinationPhase;
  vaults: CombinationVault[];
  poolLeft: number;
  // Guesses the pool started with; Short Budget cuts it
  poolSize: number;
  codeBookActive: boolean;
  deadlockActive: boolean;
  professorActive: boolean;
  smudgePowderActive: boolean;
}

export interface CombinationActions {
  initGame: (activeCrewIds?: string[], selectedPerkIds?: string[]) => void;
  submitGuess: (vaultId: number, ranks: Rank[]) => boolean;
  walkAway: () => void;
}
