import { getLocation } from '../data/locations';
import { LocationId } from '../types/location';
import { Act2VaultResult } from '../types/history';
import { Vault } from '../types/vault';
import { isInExactZone, vaultGold } from './vaultRules';

export const ACT1_TIME_LIMIT_MS = 120_000;
export const BONUS_CUT_MULTIPLIER = 2;
export const TICO_MULTIPLIER = 1.5;
export const LOSS_PAYOUT_RATE = 0.33;
export const JINX_LOSS_PAYOUT_RATE = 0.8;

export const ACT1_BONUS_TIERS: { maxSec: number; bonus: number }[] = [
  { maxSec: 15, bonus: 500 },
  { maxSec: 30, bonus: 400 },
  { maxSec: 60, bonus: 250 },
  { maxSec: 90, bonus: 150 },
  { maxSec: 120, bonus: 100 },
];

export function getBaseAct1Bonus(elapsedMs: number | null, timedOut: boolean): number {
  if (timedOut || elapsedMs === null) return 0;
  const elapsedSec = Math.floor(elapsedMs / 1000);
  return ACT1_BONUS_TIERS.find(tier => elapsedSec <= tier.maxSec)?.bonus ?? 0;
}

export interface Act1Payout {
  elapsedMs: number | null;
  baseBonus: number;
  timingBonus: number;
  bonusCutApplied: boolean;
  ticoApplied: boolean;
}

export function computeAct1Payout(params: {
  startTime: number | null;
  endTime: number | null;
  timedOut: boolean;
  bonusCutActive: boolean;
  ticoActive: boolean;
}): Act1Payout {
  const { startTime, endTime, timedOut, bonusCutActive, ticoActive } = params;
  const elapsedMs = !timedOut && startTime !== null && endTime !== null ? endTime - startTime : null;
  const baseBonus = getBaseAct1Bonus(elapsedMs, timedOut);
  let timingBonus = baseBonus;
  const bonusCutApplied = timingBonus > 0 && bonusCutActive;
  if (bonusCutApplied) timingBonus *= BONUS_CUT_MULTIPLIER;
  const ticoApplied = timingBonus > 0 && ticoActive;
  if (ticoApplied) timingBonus = Math.round(timingBonus * TICO_MULTIPLIER);
  return { elapsedMs, baseBonus, timingBonus, bonusCutApplied, ticoApplied };
}

export interface Act2Payout {
  score: number;
  vaultResults: Act2VaultResult[];
  bishopApplied: boolean;
}

export function computeAct2Payout(params: {
  vaults: Vault[];
  finalScore: number | null;
  fuzzyMathActive: boolean;
  deadlockActive: boolean;
  bishopActive: boolean;
}): Act2Payout {
  const { vaults, finalScore, fuzzyMathActive, deadlockActive, bishopActive } = params;
  const mods = { fuzzyMathActive, deadlockActive };
  const isExact = (v: Vault) => !v.isBusted && isInExactZone(v.sum, v.target, mods);

  const bishopVault = bishopActive
    ? vaults.filter(isExact).reduce<Vault | null>((best, v) => (!best || v.sum > best.sum ? v : best), null)
    : null;
  const bishopBonus = bishopVault ? vaultGold(bishopVault, mods, true) - vaultGold(bishopVault, mods) : 0;

  const vaultResults: Act2VaultResult[] = vaults.map(vault => {
    const baseGold = vaultGold(vault, mods);
    const bishopApplied = vault === bishopVault;
    return {
      id: vault.id + 1,
      target: vault.target,
      sum: vault.sum,
      result: vault.isBusted ? 'busted' : isExact(vault) ? 'exact' : 'under',
      gold: bishopApplied ? baseGold + bishopBonus : baseGold,
      bishopApplied,
    };
  });

  return { score: (finalScore ?? 0) + bishopBonus, vaultResults, bishopApplied: bishopVault !== null };
}

// The haul a location pays out on: act scores times the location's multiplier
export function locationHaul(totalScore: number, locationId: LocationId): number {
  return Math.round(totalScore * getLocation(locationId).payoutMultiplier);
}

export function computeHeistPayout(params: {
  totalScore: number;
  won: boolean;
  jinxActive: boolean;
}): { payoutGold: number; jinxApplied: boolean } {
  const { totalScore, won, jinxActive } = params;
  if (won) return { payoutGold: totalScore, jinxApplied: false };
  const jinxApplied = jinxActive;
  const rate = jinxApplied ? JINX_LOSS_PAYOUT_RATE : LOSS_PAYOUT_RATE;
  return { payoutGold: Math.round(totalScore * rate), jinxApplied };
}
