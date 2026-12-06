import {
  TRIPWIRES_BONUS_TIERS,
  TRIPWIRES_BYPASS_REACH,
  TRIPWIRES_CARD_POINTS,
  TRIPWIRES_CHAIN_POINTS,
  TRIPWIRES_LACEY_SENSOR_MULTIPLIER,
  TRIPWIRES_SENSOR_POINTS,
} from '../constants/museumBalance';
import { Card, Rank } from '../types/card';
import { TripwiresState } from '../types/tripwires';

export const TRIPWIRES_SLOTS = 28;
// The peak tops are the sensors
export const SENSOR_SLOTS = [0, 1, 2];
export const BASE_ROW_START = 18;

// The two slots lying on top of each slot: row 0 is covered by row 1, row 1 by row 2, row 2 by the base row
export const COVERED_BY: number[][] = Array.from({ length: TRIPWIRES_SLOTS }, (_, slot) => {
  if (slot < 3) return [3 + 2 * slot, 4 + 2 * slot];
  if (slot < 9) {
    const i = slot - 3;
    const first = 9 + 3 * Math.floor(i / 2) + (i % 2);
    return [first, first + 1];
  }
  if (slot < BASE_ROW_START) return [slot + 9, slot + 10];
  return [];
});

// Every slot in one peak (the base row is shared, so it's left out)
export const peakSlots = (peak: number): number[] => [peak, 3 + 2 * peak, 4 + 2 * peak, 9 + 3 * peak, 10 + 3 * peak, 11 + 3 * peak];

const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

// One rank apart, with A and K next to each other. Bypass Loop also allows two apart
export function isMatch(card: Card, onto: Card, bypass: boolean): boolean {
  const diff = Math.abs(RANKS.indexOf(card.rank) - RANKS.indexOf(onto.rank));
  const gap = Math.min(diff, RANKS.length - diff);
  return gap === 1 || (bypass && gap === TRIPWIRES_BYPASS_REACH);
}

export const isUncovered = (tableau: TripwiresState['tableau'], slot: number): boolean =>
  tableau[slot] !== null && COVERED_BY[slot].every(s => tableau[s] === null);

export const uncoveredSlots = (tableau: TripwiresState['tableau']): number[] =>
  tableau.flatMap((_, slot) => (isUncovered(tableau, slot) ? [slot] : []));

export function playableSlots(state: Pick<TripwiresState, 'tableau' | 'discard' | 'bypassActive'>): number[] {
  const top = state.discard[state.discard.length - 1];
  if (!top) return [];
  return uncoveredSlots(state.tableau).filter(slot => isMatch(state.tableau[slot]!.card, top.card, state.bypassActive));
}

export const sensorsDown = (tableau: TripwiresState['tableau']): number => SENSOR_SLOTS.filter(s => tableau[s] === null).length;

export const chainPointsFor = (chain: number): number => TRIPWIRES_CHAIN_POINTS * Math.max(0, chain - 2);

// The entry score so far, the running chain included
export function tripwiresScore(
  state: Pick<TripwiresState, 'tableau' | 'cleared' | 'chain' | 'chainPoints' | 'clearPoints' | 'laceyActive'>,
): number {
  const sensorPoints = TRIPWIRES_SENSOR_POINTS * (state.laceyActive ? TRIPWIRES_LACEY_SENSOR_MULTIPLIER : 1);
  return (
    state.cleared * TRIPWIRES_CARD_POINTS +
    sensorsDown(state.tableau) * sensorPoints +
    state.chainPoints +
    chainPointsFor(state.chain) +
    state.clearPoints
  );
}

// With no sensor down you're spotted and Act 1 pays nothing
export const passesTripwires = (sensors: number): boolean => sensors > 0;

export function tripwiresBaseBonus(score: number, sensors: number): number {
  if (!passesTripwires(sensors)) return 0;
  return TRIPWIRES_BONUS_TIERS.find(t => score >= t.minScore)?.bonus ?? 0;
}

export const slotRow = (slot: number): number => (slot < 3 ? 0 : slot < 9 ? 1 : slot < BASE_ROW_START ? 2 : 3);

// Where a card's centre sits across the table, in card widths: halfway between the two cards on top of it
export function slotCenter(slot: number): number {
  if (slot >= BASE_ROW_START) return slot - BASE_ROW_START + 0.5;
  const [a, b] = COVERED_BY[slot];
  return (slotCenter(a) + slotCenter(b)) / 2;
}

export const peakOf = (slot: number): number | null => {
  const peak = [0, 1, 2].find(p => peakSlots(p).includes(slot));
  return peak ?? null;
};
