import { SecondChanceOptions, SecondChanceState } from '../types/secondChance';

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

// Players who can't afford either option go straight to Game Over until the Obol store exists
export function shouldOfferSecondChance(state: SecondChanceState, obolBalance: number): boolean {
  const { canRetry, canBuyout } = secondChanceOptions(state, obolBalance);
  return canRetry || canBuyout;
}

export function applyRetry(state: SecondChanceState): SecondChanceState {
  return { ...state, retried: true, obolsSpent: state.obolsSpent + RETRY_OBOL_COST };
}

export function applyBuyout(state: SecondChanceState): SecondChanceState {
  return { ...state, boughtOut: true, obolsSpent: state.obolsSpent + BUYOUT_OBOL_COST };
}

export function heistEscaped(escapeWon: boolean, state: SecondChanceState): boolean {
  return escapeWon || state.boughtOut;
}
