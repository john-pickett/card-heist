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
