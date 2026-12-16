import { Card } from './card';

export type VaultTarget = 13 | 18 | 21 | 26 | 36 | 42;
export type AceValue = 1 | 11;

export interface VaultCard {
  card: Card;
  instanceId: string;
  aceValue?: AceValue;
}

export interface Vault {
  id: 0 | 1 | 2 | 3;
  target: VaultTarget;
  cards: VaultCard[];
  sum: number;
  isStood: boolean;
  isBusted: boolean;
  targetRevealed: boolean;
  // Deadlock's Tension Wrench pulled this vault back to its target by this much
  wrench?: number;
}

export type ReckoningPhase = 'idle' | 'dealing' | 'assigning' | 'ace' | 'done';

export interface PendingAce {
  card: Card;
  instanceId: string;
  targetVaultId: 0 | 1 | 2 | 3;
}

export interface ReckoningState {
  phase: ReckoningPhase;
  deck: Card[];
  currentCard: Card | null;
  currentInstanceId: string | null;
  vaults: Vault[];
  pendingAce: PendingAce | null;
  finalScore: number | null;
  exactHits: number;
  busts: number;
  aceOnes: number;
  aceElevens: number;
  firstExactVaultId: 0 | 1 | 2 | 3 | null;
  fuzzyMathActive: boolean;
  deadlockActive: boolean;
  // Deadlock's Tension Wrench, unused this heist
  wrenchReady: boolean;
  allInActive: boolean;
  // Which flips are lucky, rolled with the deal so the act still follows from its seed
  luckyFlips: boolean[];
  flips: number;
}

export interface ReckoningActions {
  initGame: (selectedPerkIds?: string[]) => void;
  initGameStacked: () => void;
  flipCard: () => void;
  assignCard: (vaultId: 0 | 1 | 2 | 3) => void;
  chooseAceValue: (value: AceValue) => void;
  standVault: (vaultId: 0 | 1 | 2 | 3) => void;
}
