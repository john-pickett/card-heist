import { DEADLOCK_PAYS_AS, JEWEL_BISHOP_MULTIPLIER, SHOWROOM_BONUS_TIERS } from '../constants/jewelryBalance';
import { DISGUISE_PASS_SCORE, TUMBLER_BISHOP_MULTIPLIER } from '../constants/casinoBalance';
import { COMBINATION_BISHOP_MULTIPLIER } from '../constants/museumBalance';
import { MINT_ACT1_SCORE_FACTOR, MINT_ACT2_SCORE_FACTOR } from '../constants/mintBalance';
import { CombinationVault } from '../types/combination';
import { combinationVaultResult } from './combinationRules';
import { passesTripwires, tripwiresBaseBonus } from './tripwiresRules';
import { BANKROLL_PAYOUT_MULTIPLIER } from '../constants/bankrollBalance';
import { getLocation } from '../data/locations';
import { JewelCase } from '../types/jewelCases';
import { LocationId, RunConfig } from '../types/location';
import { Act2VaultResult, CombinationVaultResult, JewelCaseResult, TumblerSafeResult } from '../types/history';
import { TumblerSafe } from '../types/tumblers';
import { disguiseBaseBonus, passesDisguise } from './disguiseRules';
import { safeBag } from './tumblerRules';
import { Vault } from '../types/vault';
import { handRankIndex, jewelHandGold } from './pokerHands';
import { isInExactZone, SIGNET_MULTIPLIER, vaultGold } from './vaultRules';

export const ACT1_TIME_LIMIT_MS = 120_000;
export const BONUS_CUT_MULTIPLIER = 2;
export const TICO_MULTIPLIER = 1.5;
export const LOSS_PAYOUT_RATE = 0.33;
export const JINX_LOSS_PAYOUT_RATE = 0.8;
export const MORROW_MULTIPLIER = 1.5;

type BonusTiers = { maxSec: number; bonus: number }[];

export const ACT1_BONUS_TIERS: { maxSec: number; bonus: number }[] = [
  { maxSec: 15, bonus: 500 },
  { maxSec: 30, bonus: 400 },
  { maxSec: 60, bonus: 250 },
  { maxSec: 90, bonus: 150 },
  { maxSec: 120, bonus: 100 },
];

export function getBaseAct1Bonus(elapsedMs: number | null, timedOut: boolean, tiers: BonusTiers = ACT1_BONUS_TIERS): number {
  if (timedOut || elapsedMs === null) return 0;
  const elapsedSec = Math.floor(elapsedMs / 1000);
  return tiers.find(tier => elapsedSec <= tier.maxSec)?.bonus ?? 0;
}

export interface Act1Payout {
  elapsedMs: number | null;
  baseBonus: number;
  timingBonus: number;
  bonusCutApplied: boolean;
  ticoApplied: boolean;
  // Tico's Gold Watch turned a timeout into the slowest tier
  goldWatchApplied?: boolean;
}

export function computeAct1Payout(params: {
  startTime: number | null;
  endTime: number | null;
  timedOut: boolean;
  bonusCutActive: boolean;
  ticoActive: boolean;
  goldWatchActive?: boolean;
  tiers?: BonusTiers;
}): Act1Payout {
  const { startTime, endTime, timedOut, bonusCutActive, ticoActive, goldWatchActive = false, tiers = ACT1_BONUS_TIERS } = params;
  const elapsedMs = !timedOut && startTime !== null && endTime !== null ? endTime - startTime : null;
  const timed = getBaseAct1Bonus(elapsedMs, timedOut, tiers);
  const goldWatchApplied = goldWatchActive && timed === 0;
  const baseBonus = goldWatchApplied ? tiers[tiers.length - 1].bonus : timed;
  return { elapsedMs, baseBonus, goldWatchApplied, ...applyAct1Multipliers(baseBonus, bonusCutActive, ticoActive) };
}

function applyAct1Multipliers(baseBonus: number, bonusCutActive: boolean, ticoActive: boolean) {
  let timingBonus = baseBonus;
  const bonusCutApplied = timingBonus > 0 && bonusCutActive;
  if (bonusCutApplied) timingBonus *= BONUS_CUT_MULTIPLIER;
  const ticoApplied = timingBonus > 0 && ticoActive;
  if (ticoApplied) timingBonus = Math.round(timingBonus * TICO_MULTIPLIER);
  return { timingBonus, bonusCutApplied, ticoApplied };
}

export interface Act2Payout {
  score: number;
  vaultResults: Act2VaultResult[];
  bishopApplied: boolean;
  signetApplied: boolean;
}

export function computeAct2Payout(params: {
  vaults: Vault[];
  finalScore: number | null;
  fuzzyMathActive: boolean;
  deadlockActive: boolean;
  bishopActive: boolean;
  signetActive?: boolean;
}): Act2Payout {
  const { vaults, finalScore, fuzzyMathActive, deadlockActive, bishopActive, signetActive = false } = params;
  const mods = { fuzzyMathActive, deadlockActive };
  const isExact = (v: Vault) => !v.isBusted && isInExactZone(v.sum, v.target, mods);

  const bishopVault = bishopActive
    ? vaults.filter(isExact).reduce<Vault | null>((best, v) => (!best || v.sum > best.sum ? v : best), null)
    : null;
  const bishopBonus = bishopVault ? vaultGold(bishopVault, mods, true) - vaultGold(bishopVault, mods) : 0;

  // Bishop's Signet Ring: with no exact vault, the largest standing vault pays double
  const signetVault = bishopActive && signetActive && !bishopVault
    ? vaults.filter(v => !v.isBusted && v.sum > 0).reduce<Vault | null>((best, v) => (!best || v.sum > best.sum ? v : best), null)
    : null;
  const signetBonus = signetVault ? vaultGold(signetVault, mods) * (SIGNET_MULTIPLIER - 1) : 0;

  const vaultResults: Act2VaultResult[] = vaults.map(vault => {
    const baseGold = vaultGold(vault, mods);
    const bishopApplied = vault === bishopVault;
    const signetApplied = vault === signetVault;
    return {
      id: vault.id + 1,
      target: vault.target,
      sum: vault.sum,
      result: vault.isBusted ? 'busted' : isExact(vault) ? 'exact' : 'under',
      gold: baseGold + (bishopApplied ? bishopBonus : 0) + (signetApplied ? signetBonus : 0),
      bishopApplied,
      ...(signetApplied ? { signetApplied } : {}),
    };
  });

  return {
    score: (finalScore ?? 0) + bishopBonus + signetBonus,
    vaultResults,
    bishopApplied: bishopVault !== null,
    signetApplied: signetVault !== null,
  };
}

// A tripped alarm pays like a timeout
export function computeShowroomPayout(params: {
  startTime: number | null;
  endTime: number | null;
  failed: boolean;
  bonusCutActive: boolean;
  ticoActive: boolean;
  goldWatchActive?: boolean;
}): Act1Payout {
  const { failed, ...rest } = params;
  return computeAct1Payout({ ...rest, timedOut: failed, tiers: SHOWROOM_BONUS_TIERS });
}

export interface DisguisePayout extends Act1Payout {
  spotted: boolean;
  passScore: number;
}

// The bonus comes from the disguise score, not the clock; running out of time pays nothing
export function computeDisguisePayout(params: {
  score: number;
  startTime: number | null;
  endTime: number | null;
  timedOut: boolean;
  bonusCutActive: boolean;
  ticoActive: boolean;
  passScore?: number;
}): DisguisePayout {
  const { score, startTime, endTime, timedOut, bonusCutActive, ticoActive, passScore = DISGUISE_PASS_SCORE } = params;
  const elapsedMs = !timedOut && startTime !== null && endTime !== null ? endTime - startTime : null;
  const baseBonus = disguiseBaseBonus(score, timedOut, passScore);
  return {
    elapsedMs,
    baseBonus,
    spotted: !timedOut && !passesDisguise(score, passScore),
    passScore,
    ...applyAct1Multipliers(baseBonus, bonusCutActive, ticoActive),
  };
}

export interface TripwiresPayout extends Act1Payout {
  spotted: boolean;
}

// The bonus comes from the entry score; a timeout still pays for what you cleared. No sensor down pays nothing
export function computeTripwiresPayout(params: {
  score: number;
  sensors: number;
  startTime: number | null;
  endTime: number | null;
  timedOut: boolean;
  bonusCutActive: boolean;
  ticoActive: boolean;
}): TripwiresPayout {
  const { score, sensors, startTime, endTime, timedOut, bonusCutActive, ticoActive } = params;
  const elapsedMs = !timedOut && startTime !== null && endTime !== null ? endTime - startTime : null;
  const baseBonus = tripwiresBaseBonus(score, sensors);
  return {
    elapsedMs,
    baseBonus,
    spotted: !passesTripwires(sensors),
    ...applyAct1Multipliers(baseBonus, bonusCutActive, ticoActive),
  };
}

// Bishop: the richest vault cracked within par pays 2.5x
export function computeCombinationPayout(
  vaults: CombinationVault[],
  bishopActive = false,
): { score: number; vaultResults: CombinationVaultResult[]; bishopApplied: boolean } {
  const results = vaults.map(combinationVaultResult);
  const bishopIndex = bishopActive
    ? results.reduce((best, r, i) => (r.withinPar && (best === -1 || r.gold > results[best].gold) ? i : best), -1)
    : -1;
  const vaultResults = results.map((r, i) =>
    i === bishopIndex ? { ...r, gold: Math.round(r.gold * COMBINATION_BISHOP_MULTIPLIER), bishopApplied: true } : r,
  );
  return { score: vaultResults.reduce((sum, r) => sum + r.gold, 0), vaultResults, bishopApplied: bishopIndex !== -1 };
}

// Bishop: the richest cracked safe pays 2.5x
export function computeTumblersPayout(
  safes: TumblerSafe[],
  bishopActive = false,
): { score: number; safeResults: TumblerSafeResult[]; bishopApplied: boolean } {
  const paid = (safe: TumblerSafe) => (safe.status === 'banked' || safe.status === 'cracked' ? safeBag(safe) : 0);
  const bishopSafe = bishopActive
    ? safes.filter(s => s.status === 'cracked').reduce<TumblerSafe | null>((best, s) => (!best || safeBag(s) > safeBag(best) ? s : best), null)
    : null;
  const safeResults = safes.map(safe => {
    const bishopApplied = safe === bishopSafe;
    return {
      name: safe.name,
      clicks: safe.clicks,
      depth: safe.ladder.length,
      status: safe.status,
      gold: bishopApplied ? Math.round(paid(safe) * TUMBLER_BISHOP_MULTIPLIER) : paid(safe),
      bishopApplied,
    };
  });
  return { score: safeResults.reduce((sum, s) => sum + s.gold, 0), safeResults, bishopApplied: bishopSafe !== null };
}

export interface JewelCasesPayout {
  score: number;
  caseResults: JewelCaseResult[];
  bishopApplied: boolean;
  morrowApplied: boolean;
}

// Multipliers never stack: Bishop's case pays 4x, every other pair or better pays 1.5x with Morrow
export function computeJewelCasesPayout(params: {
  cases: Pick<JewelCase, 'result' | 'nearMissPaid' | 'gold'>[];
  bishopActive: boolean;
  morrowActive: boolean;
  appraiserActive?: boolean;
}): JewelCasesPayout {
  const { cases, bishopActive, morrowActive, appraiserActive = false } = params;
  const paysAs = (c: (typeof cases)[number]) => (c.nearMissPaid ? DEADLOCK_PAYS_AS : c.result ?? 'nothing');
  const bishopIndex = bishopActive
    ? cases.reduce((best, c, i) => (best === -1 || c.gold > cases[best].gold ? i : best), -1)
    : -1;
  let morrowApplied = false;
  const caseResults: JewelCaseResult[] = cases.map((c, i) => {
    const hand = c.result ?? 'nothing';
    const bishopApplied = i === bishopIndex;
    let gold = jewelHandGold(paysAs(c), appraiserActive);
    if (bishopApplied) gold = Math.round(gold * JEWEL_BISHOP_MULTIPLIER);
    else if (morrowActive && handRankIndex(paysAs(c)) >= handRankIndex('pair')) {
      gold = Math.round(gold * MORROW_MULTIPLIER);
      morrowApplied = true;
    }
    return { hand, gold, nearMissPaid: c.nearMissPaid, bishopApplied };
  });
  return {
    score: caseResults.reduce((sum, c) => sum + c.gold, 0),
    caseResults,
    bishopApplied: bishopIndex !== -1,
    morrowApplied,
  };
}

export interface MintRates {
  act1: number;
  act2: number;
}

// At the Mint each game's score is scaled to Museum level; elsewhere scores count as they are
export function mintRates(run: RunConfig): MintRates | null {
  if (run.locationId !== 'mint') return null;
  return { act1: MINT_ACT1_SCORE_FACTOR[run.act1], act2: MINT_ACT2_SCORE_FACTOR[run.act2] };
}

export const atRate = (gold: number, rate = 1): number => Math.round(gold * rate);

// The two act scores a run pays on
export function runScore(act1Gold: number, act2Gold: number, run: RunConfig): number {
  const rates = mintRates(run);
  return atRate(act1Gold, rates?.act1) + atRate(act2Gold, rates?.act2);
}

// The haul a location pays out on: act scores times the location's multiplier
export function locationHaul(totalScore: number, locationId: LocationId): number {
  return Math.round(totalScore * getLocation(locationId).payoutMultiplier);
}

export function computeHeistPayout(params: {
  totalScore: number;
  won: boolean;
  jinxActive: boolean;
  bankrolled?: boolean;
}): { payoutGold: number; jinxApplied: boolean } {
  const { totalScore, won, jinxActive, bankrolled = false } = params;
  if (won) return { payoutGold: bankrolled ? Math.round(totalScore * BANKROLL_PAYOUT_MULTIPLIER) : totalScore, jinxApplied: false };
  const jinxApplied = jinxActive;
  const rate = jinxApplied ? JINX_LOSS_PAYOUT_RATE : LOSS_PAYOUT_RATE;
  return { payoutGold: Math.round(totalScore * rate), jinxApplied };
}

// Game Over's take: on a loss nothing else touches the haul (no tip, no bankroll cut), so the gap is the bags dropped
export function heistTake(params: {
  act1Gold: number;
  act2Gold: number;
  haul: number;
  payoutGold: number;
  won: boolean;
  entryFee: number;
  bankroll: number;
  rerollGold: number;
}): { subtotal: number; caughtDeduction: number; takeHome: number } {
  const { act1Gold, act2Gold, haul, payoutGold, won, entryFee, bankroll, rerollGold } = params;
  return {
    subtotal: act1Gold + act2Gold,
    caughtDeduction: won ? 0 : Math.max(0, haul - payoutGold),
    takeHome: payoutGold - entryFee - bankroll - rerollGold,
  };
}
