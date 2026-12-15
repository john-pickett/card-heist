import { SecondChanceOptions, SecondChanceState } from '../types/secondChance';
import { itemsUsed } from './hideoutRules';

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

// Players who can't afford either option only stop here when the Obol store is open
export function shouldOfferSecondChance(state: SecondChanceState, obolBalance: number, storeOpen = false): boolean {
  if (storeOpen && !state.boughtOut) return true;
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
