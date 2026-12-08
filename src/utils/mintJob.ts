import { MINT_REROLL_PRICES } from '../constants/mintBalance';

export function mintRerollPrice(rerolls: number): number {
  return MINT_REROLL_PRICES[Math.min(rerolls, MINT_REROLL_PRICES.length - 1)];
}
