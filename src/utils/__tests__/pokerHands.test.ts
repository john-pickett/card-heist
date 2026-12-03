import { Card, Rank, Suit } from '../../types/card';
import { evaluateHand, handRankIndex, isNearMiss, JEWEL_PAYTABLE, POKER_HAND_ORDER } from '../pokerHands';

const SUIT: Record<string, Suit> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
// 'As Kh 10d' → cards
function hand(spec: string): Card[] {
  return spec.split(' ').map(t => {
    const rank = t.slice(0, -1) as Rank;
    const suit = SUIT[t.slice(-1)];
    return { rank, suit, id: `${rank}-${suit}` };
  });
}

describe('evaluateHand (natural)', () => {
  test.each([
    ['As Ks Qs Js 10s', 'royal-flush'],
    ['9h 8h 7h 6h 5h', 'straight-flush'],
    ['Ah 2h 3h 4h 5h', 'straight-flush'],
    ['9c 9d 9h 9s 2c', 'four-kind'],
    ['Kc Kd Kh 4s 4c', 'full-house'],
    ['Ad 9d 7d 4d 2d', 'flush'],
    ['10c Jd Qh Ks Ac', 'straight'],
    ['Ac 2d 3h 4s 5c', 'straight'],
    ['Qc Kd Ah 2s 3c', 'nothing'],
    ['7c 7d 7h Ks 2c', 'three-kind'],
    ['7c 7d 4h 4s 2c', 'two-pair'],
    ['Jc Jd 4h 9s 2c', 'pair'],
    ['Jc 8d 4h 9s 2c', 'nothing'],
  ])('%s → %s', (spec, expected) => {
    expect(evaluateHand(hand(spec))).toBe(expected);
  });
});

describe('evaluateHand (deuces wild)', () => {
  test.each([
    ['2c 2d 2h 2s 9c', 'five-kind'],
    ['9c 9d 9h 2s 2c', 'five-kind'],
    ['As Ks Qs Js 2h', 'royal-flush'],
    ['9h 8h 2c 6h 5h', 'straight-flush'],
    ['9c 9d 9h 2s 4c', 'four-kind'],
    ['Kc Kd 4h 4s 2c', 'full-house'],
    ['Ad 9d 7d 4d 2c', 'flush'],
    ['10c Jd 2h Ks Ac', 'straight'],
    ['7c 7d 2h Ks 4c', 'three-kind'],
    ['Jc 2d 4h 9s 6c', 'pair'],
  ])('%s → %s', (spec, expected) => {
    expect(evaluateHand(hand(spec), true)).toBe(expected);
  });

  test('without wilds, deuces are just deuces', () => {
    expect(evaluateHand(hand('2c 2d 2h 2s 9c'))).toBe('four-kind');
  });
});

describe('isNearMiss', () => {
  test('four to a flush', () => {
    expect(isNearMiss(hand('Ad 9d 7d 4d Kc'))).toBe(true);
  });
  test('four to a straight', () => {
    expect(isNearMiss(hand('5c 6d 7h 8s Kc'))).toBe(true);
    expect(isNearMiss(hand('5c 6d 8h 9s Kc'))).toBe(true);
  });
  test('scattered cards are not close', () => {
    expect(isNearMiss(hand('2c 6d 9h Js Kc'))).toBe(false);
  });
  test('a wild deuce helps the draw', () => {
    expect(isNearMiss(hand('Ad 9d 7d 2c Kc'), true)).toBe(true);
  });
});

describe('paytable', () => {
  test('pays more for every better hand', () => {
    for (let i = 1; i < POKER_HAND_ORDER.length; i++) {
      expect(JEWEL_PAYTABLE[POKER_HAND_ORDER[i]]).toBeGreaterThan(JEWEL_PAYTABLE[POKER_HAND_ORDER[i - 1]]);
    }
    expect(handRankIndex('flush')).toBeGreaterThan(handRankIndex('straight'));
  });
});
