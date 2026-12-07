import {
  TRIPWIRES_BONUS_TIERS,
  TRIPWIRES_CARD_POINTS,
  TRIPWIRES_CHAIN_POINTS,
  TRIPWIRES_LACEY_SENSOR_MULTIPLIER,
  TRIPWIRES_SENSOR_POINTS,
} from '../../constants/museumBalance';
import { Rank, Suit } from '../../types/card';
import { TripwireCard } from '../../types/tripwires';
import {
  BASE_ROW_START,
  chainPointsFor,
  COVERED_BY,
  isMatch,
  isUncovered,
  passesTripwires,
  peakOf,
  peakSlots,
  playableSlots,
  slotCenter,
  slotRow,
  sensorsDown,
  TRIPWIRES_SLOTS,
  tripwiresBaseBonus,
  tripwiresScore,
  uncoveredSlots,
} from '../tripwiresRules';

const SUIT: Record<string, Suit> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
let n = 0;
function c(spec: string): TripwireCard {
  const rank = spec.slice(0, -1) as Rank;
  return { instanceId: `t-${++n}`, card: { rank, suit: SUIT[spec.slice(-1)], id: `${rank}-${SUIT[spec.slice(-1)]}` } };
}
const full = () => Array.from({ length: TRIPWIRES_SLOTS }, () => c('9s')) as (TripwireCard | null)[];

describe('tripwiresRules', () => {
  test('each row sits under two cards of the row below it, and the base row is open', () => {
    expect(COVERED_BY[0]).toEqual([3, 4]);
    expect(COVERED_BY[2]).toEqual([7, 8]);
    expect(COVERED_BY[3]).toEqual([9, 10]);
    expect(COVERED_BY[4]).toEqual([10, 11]);
    expect(COVERED_BY[5]).toEqual([12, 13]);
    expect(COVERED_BY[9]).toEqual([18, 19]);
    expect(COVERED_BY[17]).toEqual([26, 27]);
    for (let slot = BASE_ROW_START; slot < TRIPWIRES_SLOTS; slot++) expect(COVERED_BY[slot]).toEqual([]);
    expect(uncoveredSlots(full())).toEqual([18, 19, 20, 21, 22, 23, 24, 25, 26, 27]);
  });

  test('a peak is its top, two second-row cards and three third-row cards', () => {
    expect(peakSlots(0)).toEqual([0, 3, 4, 9, 10, 11]);
    expect(peakSlots(2)).toEqual([2, 7, 8, 15, 16, 17]);
  });

  test('a card is uncovered once both cards on it are gone', () => {
    const t = full();
    t[18] = null;
    expect(isUncovered(t, 9)).toBe(false);
    t[19] = null;
    expect(isUncovered(t, 9)).toBe(true);
    expect(isUncovered(t, 18)).toBe(false);
  });

  test('matches are one rank apart, A and K wrap, and Bypass Loop reaches two', () => {
    expect(isMatch(c('5s').card, c('6h').card, false)).toBe(true);
    expect(isMatch(c('5s').card, c('4h').card, false)).toBe(true);
    expect(isMatch(c('5s').card, c('5h').card, false)).toBe(false);
    expect(isMatch(c('As').card, c('Kh').card, false)).toBe(true);
    expect(isMatch(c('5s').card, c('7h').card, false)).toBe(false);
    expect(isMatch(c('5s').card, c('7h').card, true)).toBe(true);
    expect(isMatch(c('Qs').card, c('As').card, true)).toBe(true);
  });

  test('playable cards are uncovered matches for the top discard', () => {
    const t = full();
    t[20] = c('6d');
    t[3] = c('6c');
    expect(playableSlots({ tableau: t, discard: [c('Ks'), c('5h')], bypassActive: false })).toEqual([20]);
    expect(playableSlots({ tableau: t, discard: [], bypassActive: false })).toEqual([]);
  });

  test('the entry score: cards, sensors, chains banked and running, and the clear bonus', () => {
    const t = full();
    t[0] = null;
    t[1] = null;
    expect(sensorsDown(t)).toBe(2);
    const state = { tableau: t, cleared: 12, chain: 4, chainPoints: 15, clearPoints: 20, laceyActive: false };
    expect(chainPointsFor(2)).toBe(0);
    expect(chainPointsFor(7)).toBe(TRIPWIRES_CHAIN_POINTS * 5);
    expect(tripwiresScore(state)).toBe(12 * TRIPWIRES_CARD_POINTS + 2 * TRIPWIRES_SENSOR_POINTS + 15 + chainPointsFor(4) + 20);
    expect(tripwiresScore({ ...state, laceyActive: true }) - tripwiresScore(state)).toBe(
      2 * TRIPWIRES_SENSOR_POINTS * (TRIPWIRES_LACEY_SENSOR_MULTIPLIER - 1),
    );
  });

  test('no sensor down pays nothing; otherwise the bonus follows the score tiers', () => {
    expect(passesTripwires(0)).toBe(false);
    expect(tripwiresBaseBonus(999, 0)).toBe(0);
    expect(tripwiresBaseBonus(999, 1)).toBe(TRIPWIRES_BONUS_TIERS[0].bonus);
    expect(tripwiresBaseBonus(0, 1)).toBe(TRIPWIRES_BONUS_TIERS[TRIPWIRES_BONUS_TIERS.length - 1].bonus);
    const middle = TRIPWIRES_BONUS_TIERS[2];
    expect(tripwiresBaseBonus(middle.minScore, 1)).toBe(middle.bonus);
  });

  test('higher score tiers always pay more', () => {
    for (let i = 1; i < TRIPWIRES_BONUS_TIERS.length; i++) {
      expect(TRIPWIRES_BONUS_TIERS[i].minScore).toBeLessThan(TRIPWIRES_BONUS_TIERS[i - 1].minScore);
      expect(TRIPWIRES_BONUS_TIERS[i].bonus).toBeLessThan(TRIPWIRES_BONUS_TIERS[i - 1].bonus);
    }
  });

  test('layout: rows, peaks and each card centred over the two it covers', () => {
    expect([0, 3, 9, 18].map(slotRow)).toEqual([0, 1, 2, 3]);
    expect(slotCenter(18)).toBe(0.5);
    expect(slotCenter(27)).toBe(9.5);
    expect(slotCenter(9)).toBe(1);
    expect([0, 1, 2].map(slotCenter)).toEqual([2, 5, 8]);
    expect(peakOf(10)).toBe(0);
    expect(peakOf(7)).toBe(2);
    expect(peakOf(20)).toBeNull();
  });
});
