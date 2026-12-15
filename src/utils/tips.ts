import { BANKROLL_PAYOUT_MULTIPLIER } from '../constants/bankrollBalance';
import {
  TIP_CHANCE,
  TIP_GOLD_PER_MULTIPLIER,
  TIP_MIN_GAP,
  TIP_PAYOUT_WINDOW,
  TIP_RECENT_PAYOUT_MULTIPLIER,
  TIP_ROUNDING,
} from '../constants/tipBalance';
import { getLocation, openLocations } from '../data/locations';
import { HeistRecord } from '../types/history';
import { LocationId } from '../types/location';
import { HeistTip, TipState } from '../types/tip';

export const NO_TIPS: TipState = { tip: null, upcoming: null, heistsSinceTip: 0 };

export function bestOpenLocation(level: number, hideoutOwned: boolean): LocationId {
  return openLocations(level, hideoutOwned).reduce((best, id) =>
    getLocation(id).notorietyLevel > getLocation(best).notorietyLevel ? id : best, 'bank' as LocationId);
}

// Every open location below the best one; the Mint is never a step back
export function tipCandidates(level: number, hideoutOwned: boolean): LocationId[] {
  const bestLevel = getLocation(bestOpenLocation(level, hideoutOwned)).notorietyLevel;
  return openLocations(level, hideoutOwned).filter(id => id !== 'mint' && getLocation(id).notorietyLevel < bestLevel);
}

// Haul payouts of the last few heists, without any tip gold they carried; a won Bankrolled job counts at its usual cut
export function recentPayouts(records: (Pick<HeistRecord, 'totalGold' | 'tipBonus' | 'bankroll'> & { won?: boolean })[]): number[] {
  return records.slice(-TIP_PAYOUT_WINDOW).map(r => {
    const haul = r.totalGold - (r.tipBonus ?? 0);
    return r.bankroll && r.won ? Math.round(haul / BANKROLL_PAYOUT_MULTIPLIER) : haul;
  });
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Scales with what the player usually brings home, so a step back stays tempting as crew and perks grow
export function tipBonus(level: number, hideoutOwned: boolean, payouts: number[]): number {
  const floor = TIP_GOLD_PER_MULTIPLIER * getLocation(bestOpenLocation(level, hideoutOwned)).payoutMultiplier;
  const raw = Math.max(floor, TIP_RECENT_PAYOUT_MULTIPLIER * median(payouts));
  return Math.round(raw / TIP_ROUNDING) * TIP_ROUNDING;
}

export function tipPayout(tip: HeistTip | null, locationId: LocationId, won: boolean): number {
  return tip && won && tip.locationId === locationId ? tip.bonus : 0;
}

// Call once per recorded heist: an active tip expires, an upcoming one goes live, or one may roll for the heist after next
export function advanceTips(
  state: TipState,
  level: number,
  hideoutOwned: boolean,
  payouts: number[],
  random: () => number = Math.random,
): TipState {
  if (state.tip) return NO_TIPS;
  if (state.upcoming) return { tip: state.upcoming, upcoming: null, heistsSinceTip: state.heistsSinceTip };
  const candidates = tipCandidates(level, hideoutOwned);
  if (candidates.length === 0) return { ...state, upcoming: null };
  const heistsSinceTip = state.heistsSinceTip + 1;
  if (heistsSinceTip < TIP_MIN_GAP || random() >= TIP_CHANCE) return { tip: null, upcoming: null, heistsSinceTip };
  const locationId = candidates[Math.floor(random() * candidates.length)];
  return { tip: null, upcoming: { locationId, bonus: tipBonus(level, hideoutOwned, payouts) }, heistsSinceTip };
}
