import { JobModifierId } from './jobModifier';
import { PokerHand } from './jewelCases';
import { ActVariants, LocationId } from './location';
import { SecondChanceState } from './secondChance';
import { SafeStatus } from './tumblers';

export interface SneakInRecord {
  variant: 'sneak-in';
  elapsedMs: number | null; // null = timeout
  timedOut: boolean;
  baseBonus: number; // raw timing bonus before any multipliers
  timingBonus: number; // final bonus after bonus-cut and/or Tico multipliers
  bonusCutApplied: boolean;
  ticoApplied: boolean; // was Two-Tap Tico active?
  goldWatchApplied?: boolean;
  totalMoves: number;
}

export interface Act2VaultResult {
  id: number;
  target: number;
  sum: number;
  result: 'exact' | 'busted' | 'under';
  gold: number;
  bishopApplied?: boolean;
  signetApplied?: boolean;
}

export interface CrackTheVaultsRecord {
  variant: 'crack-the-vaults';
  score: number;
  exactHits: number;
  busts: number;
  aceOnes: number;
  aceElevens: number;
  allInActive: boolean;
  // Offshore Account was cut; older records may still carry it
  offshoreAccountActive?: boolean;
  fuzzyMathActive: boolean;
  deadlockActive: boolean;
  bishopApplied: boolean;
  signetApplied?: boolean;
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

export interface ShowroomRecord {
  variant: 'showroom';
  elapsedMs: number | null; // null = timeout or tripped alarm
  timedOut: boolean;
  tripped: boolean;
  baseBonus: number;
  timingBonus: number;
  bonusCutApplied: boolean;
  ticoApplied: boolean;
  goldWatchApplied?: boolean;
  mismatches: number;
  totalFlips: number;
}

export interface JewelCaseResult {
  hand: PokerHand;
  gold: number;
  nearMissPaid: boolean;
  bishopApplied: boolean;
}

export interface JewelCasesRecord {
  variant: 'jewel-cases';
  score: number;
  cases: JewelCaseResult[];
  pasteSwapActive: boolean;
  secondDrawActive?: boolean;
  deadlockActive: boolean;
  bishopApplied: boolean;
  morrowApplied: boolean;
}

export interface RooftopRecord {
  variant: 'rooftop-run';
  won: boolean;
  jinxApplied?: boolean;
  cardsPlayed: number;
  cardsDrawn: number;
  eightsPlayed: number;
  turnsPlayed: number;
  alertMoves: number;
}

export interface DisguiseRecord {
  variant: 'disguise';
  elapsedMs: number | null; // null = timeout
  timedOut: boolean;
  spotted: boolean; // finished the grid below the pass score
  score: number;
  passScore?: number; // absent on records from before job modifiers: the standard pass score
  baseBonus: number;
  timingBonus: number; // final bonus after bonus-cut and/or Tico multipliers
  bonusCutApplied: boolean;
  ticoApplied: boolean;
}

export interface TumblerSafeResult {
  name: string;
  clicks: number;
  depth: number;
  status: SafeStatus;
  gold: number;
  bishopApplied?: boolean;
}

export interface TumblersRecord {
  variant: 'tumblers';
  score: number;
  safes: TumblerSafeResult[];
  calls: number;
  rightCalls: number;
  deadlockActive: boolean;
  bishopApplied: boolean;
  featherTouchActive?: boolean;
  sparePickActive?: boolean;
}

export interface ChaseRecord {
  variant: 'the-chase';
  won: boolean;
  jinxApplied?: boolean;
  playerTricks: number;
  policeTricks: number;
  trumpWins: number;
  tricksPlayed: number;
}

export interface TripwiresRecord {
  variant: 'tripwires';
  elapsedMs: number | null; // null = timeout
  timedOut: boolean;
  spotted: boolean; // no sensor down: pays nothing
  score: number;
  sensors: number;
  cleared: number;
  remainingMs: number; // clock left at the end, 0 on a timeout
  baseBonus: number;
  timingBonus: number;
  bonusCutApplied: boolean;
  ticoApplied: boolean;
}

export interface CombinationVaultResult {
  name: string;
  cracked: boolean;
  guesses: number; // counted guesses (free ones left out)
  par: number;
  withinPar: boolean;
  gold: number;
  bishopApplied: boolean;
}

export interface CombinationRecord {
  variant: 'combination';
  score: number;
  vaults: CombinationVaultResult[];
  poolLeft: number;
  codeBookActive: boolean;
  deadlockActive: boolean;
  professorActive: boolean;
  bishopApplied: boolean;
}

export interface SewerTunnelsRecord {
  variant: 'sewer-tunnels';
  won: boolean;
  jinxApplied?: boolean;
  cardsHome: number;
  movesMade: number;
  closestGap: number; // the fewest sections the police were behind
}

// Tagged unions: add a member per new act variant
export type Act1Record = SneakInRecord | ShowroomRecord | DisguiseRecord | TripwiresRecord;
export type Act2Record = CrackTheVaultsRecord | JewelCasesRecord | TumblersRecord | CombinationRecord;
export type Act3Record = EscapeRecord | RooftopRecord | ChaseRecord | SewerTunnelsRecord;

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
  tipBonus?: number; // tip gold paid on top of the haul; absent when none was paid
  modifiers?: JobModifierId[]; // job modifiers in play; absent when there were none
  rerollGold?: number; // gold spent rerolling this Mint job; absent when it was never rerolled
  luckyCoinApplied?: boolean; // Jinx's Lucky Coin paid full base Notoriety on a lost heist
  bankroll?: number; // gold staked on a Bankrolled job; absent on a normal one
  durationMs: number;
}
