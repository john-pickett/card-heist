import { ActVariants, LocationId } from './location';
import { SecondChanceState } from './secondChance';

export interface SneakInRecord {
  variant: 'sneak-in';
  elapsedMs: number | null; // null = timeout
  timedOut: boolean;
  baseBonus: number; // raw timing bonus before any multipliers
  timingBonus: number; // final bonus after bonus-cut and/or Tico multipliers
  bonusCutApplied: boolean;
  ticoApplied: boolean; // was Two-Tap Tico active?
  totalMoves: number;
}

export interface Act2VaultResult {
  id: number;
  target: number;
  sum: number;
  result: 'exact' | 'busted' | 'under';
  gold: number;
  bishopApplied?: boolean;
}

export interface CrackTheVaultsRecord {
  variant: 'crack-the-vaults';
  score: number;
  exactHits: number;
  busts: number;
  aceOnes: number;
  aceElevens: number;
  allInActive: boolean;
  offshoreAccountActive: boolean;
  fuzzyMathActive: boolean;
  deadlockActive: boolean;
  bishopApplied: boolean;
}

export interface EscapeRecord {
  variant: 'escape';
  won: boolean;
  jinxApplied?: boolean;
  playerMelds: number;
  playerSets: number;
  playerRuns: number;
  playerCardsDrawn: number;
  policeMelds: number;
  policeCardsDrawn: number;
  turnsPlayed: number;
  alertMoves?: number; // absent on records saved before notoriety
}

// Tagged unions: add a member per new act variant
export type Act1Record = SneakInRecord;
export type Act2Record = CrackTheVaultsRecord;
export type Act3Record = EscapeRecord;

export interface HeistRecord {
  id: string;
  date: string; // ISO date string
  locationId: LocationId;
  variants: ActVariants;
  won: boolean;
  totalGold: number;
  act1: Act1Record;
  act2: Act2Record;
  act3: Act3Record | null; // null if lost before act 3
  secondChance?: SecondChanceState; // absent when no Obols were spent
  entryFee?: number; // gold paid to start; absent on free (Bank) heists
  durationMs: number;
}
