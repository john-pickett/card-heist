export const FUZZY_MATH_MARGIN = 3;
export const DEADLOCK_MARGIN = 3;
export const EXACT_MULTIPLIER = 2;
export const DEADLOCK_EXACT_MULTIPLIER = 3;
export const BISHOP_MULTIPLIER = 6;
// Bishop's Signet Ring: the largest standing vault when none is exact
export const SIGNET_MULTIPLIER = 2;

export interface VaultModifiers {
  fuzzyMathActive: boolean;
  deadlockActive: boolean;
}

export function bustThreshold(target: number, fuzzyMathActive: boolean): number {
  return target + (fuzzyMathActive ? FUZZY_MATH_MARGIN : 0);
}

export function isInExactZone(sum: number, target: number, mods: VaultModifiers): boolean {
  const lower = mods.deadlockActive ? target - DEADLOCK_MARGIN : target;
  const upper = mods.fuzzyMathActive ? target + FUZZY_MATH_MARGIN : target;
  return sum >= lower && sum <= upper;
}

export function exactMultiplier(deadlockActive: boolean): number {
  return deadlockActive ? DEADLOCK_EXACT_MULTIPLIER : EXACT_MULTIPLIER;
}

// Multipliers never stack: an exact vault pays its single largest multiplier.
export function vaultMultiplier(
  vault: { sum: number; target: number; isBusted: boolean },
  mods: VaultModifiers,
  bishopApplied = false,
): number {
  if (vault.isBusted) return 0;
  if (!isInExactZone(vault.sum, vault.target, mods)) return 1;
  return Math.max(exactMultiplier(mods.deadlockActive), bishopApplied ? BISHOP_MULTIPLIER : 0);
}

export function vaultGold(
  vault: { sum: number; target: number; isBusted: boolean },
  mods: VaultModifiers,
  bishopApplied = false,
): number {
  return vault.sum * 10 * vaultMultiplier(vault, mods, bishopApplied);
}
