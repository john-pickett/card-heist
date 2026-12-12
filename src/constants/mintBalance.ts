import { Act1VariantId, Act2VariantId } from '../types/location';

// Each game's score is scaled at the Mint so an average player earns what the Museum game in the same act pays
export const MINT_ACT1_SCORE_FACTOR: Record<Act1VariantId, number> = {
  'sneak-in': 1.25,
  showroom: 1.28,
  disguise: 1.2,
  tripwires: 1,
};

export const MINT_ACT2_SCORE_FACTOR: Record<Act2VariantId, number> = {
  'crack-the-vaults': 2.5,
  'jewel-cases': 1.6,
  tumblers: 1.25,
  combination: 1,
};

// Price of each paid reroll of the same job; the last price repeats
export const MINT_REROLL_PRICES = [500, 1_000, 2_000];

// Once-a-night services on the Mint's job card. The Fixer reworks the job without raising the rework price;
// Scouting swaps one act for a different game
export const FIXERS_CALL_PRICE = 300;
export const SCOUT_THE_JOB_PRICE = 600;
