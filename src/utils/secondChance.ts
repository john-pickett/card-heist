import { SecondChanceOptions, SecondChanceState } from '../types/secondChance';
import { HAUL_TIER_MIN_WINS } from '../constants/celebrationBalance';
import { HeistRecord } from '../types/history';
import { itemsUsed } from './hideoutRules';
import { median, recentPayouts } from './tips';

export const RETRY_OBOL_COST = 2;
export const BUYOUT_OBOL_COST = 5;

export const NO_SECOND_CHANCE: SecondChanceState = { retried: false, boughtOut: false, obolsSpent: 0 };

// One retry per heist; the buyout stays on the table after a failed retry
export function secondChanceOptions(state: SecondChanceState, obolBalance: number): SecondChanceOptions {
  const retryOffered = !state.retried && !state.boughtOut;
  return {
    retryOffered,
    canRetry: retryOffered && obolBalance >= RETRY_OBOL_COST,
    canBuyout: !state.boughtOut && obolBalance >= BUYOUT_OBOL_COST,
  };
}

// Obols are only pitched over a haul that beats the player's usual win, so ordinary losses never turn into an ad.
// Wins only: losses pay a cut, and counting them would make every haul look big
export function worthRescuing(haul: number, previous: readonly Pick<HeistRecord, 'won' | 'totalGold' | 'tipBonus' | 'bankroll'>[]): boolean {
  const wins = previous.filter(r => r.won);
  return wins.length >= HAUL_TIER_MIN_WINS && haul > median(recentPayouts(wins));
}

// Players who can't afford either option only stop here when there is a rescue to sell them
export function shouldOfferSecondChance(state: SecondChanceState, obolBalance: number, canPitch = false): boolean {
  if (canPitch && !state.boughtOut) return true;
  const { canRetry, canBuyout } = secondChanceOptions(state, obolBalance);
  return canRetry || canBuyout;
}

export function applyRetry(state: SecondChanceState): SecondChanceState {
  return { ...state, retried: true, obolsSpent: state.obolsSpent + RETRY_OBOL_COST };
}

// Slipping the cuffs hands back every perk the caught escape used up, so the replay deals with them on
export function retryPerkIds(inventoryBefore: Record<string, number>, inventoryAfter: Record<string, number>): string[] {
  return Object.keys(itemsUsed(inventoryBefore, inventoryAfter));
}

export function applyBuyout(state: SecondChanceState): SecondChanceState {
  return { ...state, boughtOut: true, obolsSpent: state.obolsSpent + BUYOUT_OBOL_COST };
}

export function heistEscaped(escapeWon: boolean, state: SecondChanceState): boolean {
  return escapeWon || state.boughtOut;
}
