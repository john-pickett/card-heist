import { Act1VariantId, Act2VariantId, Act3VariantId } from './location';

export type HaulTier = 'nice' | 'big' | 'legendary';

// Best haul at this location, or anywhere
export type HaulRecord = 'location' | 'overall';

export interface HaulCelebration {
  tier: HaulTier | null;
  record: HaulRecord | null;
}

// How close the police were: a move away, never close, or somewhere between
export type GetawayMood = 'whisker' | 'clean' | 'usual';

export interface Getaway {
  variant: Act3VariantId;
  mood: GetawayMood;
  // How far ahead you finished
  gapText: string;
}

export interface ActHonor {
  variant: Act1VariantId | Act2VariantId;
  title: string;
  detail: string;
}

export interface HeistHonors {
  acts: ActHonor[];
  perfectHeist: boolean;
}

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
