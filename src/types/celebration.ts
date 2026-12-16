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

// gold moves the payout; result is how Act Three ended; left-behind is what the police kept;
// cost was paid before the job, so it leaves the payout alone; net closes the ledger
export type PayoutStepKind = 'gold' | 'result' | 'left-behind' | 'cost' | 'net';

export interface PayoutStep {
  kind: PayoutStepKind;
  label: string;
  amount: number;
  // The running payout once this line has counted
  total: number;
  // Shown in place of the amount
  result?: 'Escaped' | 'Bought out' | 'Caught';
  detail?: string;
}

export type LossTier = 'sting' | 'heartbreak' | 'brutal';

export interface Commiseration {
  title: string;
  line: string;
}
