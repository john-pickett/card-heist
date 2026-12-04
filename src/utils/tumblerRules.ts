import { Card, Rank } from '../types/card';
import { TumblerCall, TumblerCallResult, TumblerSafe } from '../types/tumblers';

// Aces are low, so the Stethoscope's split is A–7 against 8–K
const HI_LO_VALUE: Record<Rank, number> = {
  A: 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
};

export const hiLoValue = (card: Card): number => HI_LO_VALUE[card.rank];

export function callResult(top: Card, next: Card, call: TumblerCall): TumblerCallResult {
  const diff = hiLoValue(next) - hiLoValue(top);
  if (diff === 0) return 'tie';
  return (diff > 0) === (call === 'higher') ? 'right' : 'wrong';
}

export interface CallOdds {
  higher: number;
  lower: number;
  tie: number;
}

// Chances against the given cards still unseen
export function callOdds(top: Card, unseen: Card[]): CallOdds {
  if (unseen.length === 0) return { higher: 0, lower: 0, tie: 0 };
  const value = hiLoValue(top);
  let higher = 0;
  let lower = 0;
  for (const card of unseen) {
    const v = hiLoValue(card);
    if (v > value) higher++;
    else if (v < value) lower++;
  }
  const total = unseen.length;
  return { higher: higher / total, lower: lower / total, tie: (total - higher - lower) / total };
}

export const betterCall = (odds: CallOdds): TumblerCall => (odds.higher >= odds.lower ? 'higher' : 'lower');

export const safeBag = (safe: Pick<TumblerSafe, 'ladder' | 'clicks'>): number =>
  safe.clicks === 0 ? 0 : safe.ladder[safe.clicks - 1];

// Banked and cracked safes pay their bag; jammed ones lose it
export function tumblersScore(safes: TumblerSafe[]): number {
  return safes.reduce((sum, s) => sum + (s.status === 'banked' || s.status === 'cracked' ? safeBag(s) : 0), 0);
}
