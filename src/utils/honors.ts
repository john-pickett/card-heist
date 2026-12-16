import {
  DISGUISE_HONOR_OVER,
  SHOWROOM_HONOR_MISSES,
  SNEAK_IN_HONOR_MS,
  TUMBLERS_HONOR_CRACKED,
  VAULTS_HONOR_EXACT,
} from '../constants/celebrationBalance';
import { HONOR_COPY } from '../constants/celebrationCopy';
import { DISGUISE_PASS_SCORE } from '../constants/casinoBalance';
import { TRIPWIRES_FAST_LEFT_MS } from '../constants/museumBalance';
import { HeistHonors } from '../types/celebration';
import { Act1Record, Act2Record } from '../types/history';
import { handRankIndex } from './pokerHands';
import { SENSOR_SLOTS } from './tripwiresRules';

export function isAct1Perfect(act1: Act1Record): boolean {
  switch (act1.variant) {
    case 'sneak-in':
      return !act1.timedOut && act1.elapsedMs !== null && act1.elapsedMs <= SNEAK_IN_HONOR_MS;
    case 'showroom':
      return !act1.timedOut && !act1.tripped && act1.mismatches <= SHOWROOM_HONOR_MISSES;
    case 'disguise':
      return !act1.timedOut && act1.score >= (act1.passScore ?? DISGUISE_PASS_SCORE) + DISGUISE_HONOR_OVER;
    case 'tripwires':
      return act1.sensors === SENSOR_SLOTS.length && act1.remainingMs >= TRIPWIRES_FAST_LEFT_MS;
  }
}

export function isAct2Perfect(act2: Act2Record): boolean {
  switch (act2.variant) {
    case 'crack-the-vaults':
      return act2.exactHits >= VAULTS_HONOR_EXACT;
    case 'jewel-cases': {
      const ranks = act2.cases.map(c => handRankIndex(c.hand));
      const all = (hand: 'three-kind') => ranks.every(r => r >= handRankIndex(hand));
      const any = (hand: 'full-house' | 'four-kind') => ranks.some(r => r >= handRankIndex(hand));
      return any('four-kind') || (all('three-kind') && any('full-house'));
    }
    case 'tumblers':
      return act2.safes.filter(s => s.status === 'cracked').length >= TUMBLERS_HONOR_CRACKED;
    case 'combination':
      return act2.vaults.length > 0 && act2.vaults.every(v => v.withinPar);
  }
}

// Stamps for the acts played perfectly, kept even on a loss. All three acts make the perfect heist;
// a bought escape doesn't count
export function heistHonors(act1: Act1Record | null, act2: Act2Record | null, escaped: boolean): HeistHonors {
  const acts = [
    ...(act1 && isAct1Perfect(act1) ? [act1.variant] : []),
    ...(act2 && isAct2Perfect(act2) ? [act2.variant] : []),
  ].map(variant => ({ variant, ...HONOR_COPY[variant] }));
  return { acts, perfectHeist: acts.length === 2 && escaped };
}
