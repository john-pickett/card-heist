import { Act3VariantId } from './location';

export type HaulTier = 'nice' | 'big' | 'legendary';

// Best haul at this location, or anywhere
export type HaulRecord = 'location' | 'overall';

export interface HaulCelebration {
  tier: HaulTier | null;
  record: HaulRecord | null;
}

// How close the police were: a move away, never close, or somewhere between
export type GetawayMood = 'whisker' | 'clean' | 'usual';

// Act 3 games with a getaway scene; Sewer Tunnels needs one before the Museum is released
export type GetawayVariant = Exclude<Act3VariantId, 'sewer-tunnels'>;

export interface CoinOrigin {
  x: number;
  y: number;
}

export interface CoinParticle extends CoinOrigin {
  id: number;
  dx: number;
  peakY: number;
  endY: number;
  rotateDeg: string;
  size: number;
}

export interface PayoutStep {
  label: string;
  // The running total once this line has counted
  total: number;
}
