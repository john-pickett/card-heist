import {
  TRIPWIRES_CHAIN_POINTS,
  TRIPWIRES_CLEAR_POINTS_PER_SECOND,
  TRIPWIRES_FALSE_ALARM_MS,
  TRIPWIRES_TIME_FREEZE_MS,
  TRIPWIRES_TIME_MS,
} from '../../constants/museumBalance';
import { Rank, Suit } from '../../types/card';
import { TripwireCard } from '../../types/tripwires';
import { BASE_ROW_START, peakSlots, TRIPWIRES_SLOTS } from '../../utils/tripwiresRules';
import { useInventoryStore } from '../inventoryStore';
import { tripwiresRemainingMs, useTripwiresStore } from '../tripwiresStore';

const SUIT: Record<string, Suit> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
let n = 0;
function c(spec: string): TripwireCard {
  const rank = spec.slice(0, -1) as Rank;
  return { instanceId: `t-${++n}-${spec}`, card: { rank, suit: SUIT[spec.slice(-1)], id: `${rank}-${SUIT[spec.slice(-1)]}` } };
}

// Every card a 9 except the ones named; the base row is face up
function tableau(cards: Record<number, string> = {}): (TripwireCard | null)[] {
  return Array.from({ length: TRIPWIRES_SLOTS }, (_, slot) => c(cards[slot] ?? '9s'));
}
const baseFaceUp = () => Array.from({ length: TRIPWIRES_SLOTS }, (_, slot) => slot >= BASE_ROW_START);

function resetStore(overrides = {}) {
  useTripwiresStore.setState({
    phase: 'idle',
    tableau: tableau({ 18: '6h', 19: '7c', 20: '8d', 26: '4s' }),
    faceUp: baseFaceUp(),
    stock: [c('2c'), c('3c')],
    discard: [c('5s')],
    cleared: 0,
    chain: 0,
    chainPoints: 0,
    clearPoints: 0,
    startTime: null,
    endTime: null,
    timeBonusMs: 0,
    freezeUntilMs: null,
    heldCard: null,
    bypassActive: false,
    bonusCutActive: false,
    laceyActive: false,
    knucklesActive: false,
    ...overrides,
  });
}

const s = () => useTripwiresStore.getState();
const NOW = 1_700_000_000_000;

describe('tripwiresStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    useInventoryStore.setState({ items: [] });
    resetStore();
  });

  test('initGame lays 28 cards with only the base row face up, one discard and the rest to draw', () => {
    s().initGame();
    expect(s().tableau.every(x => x !== null)).toBe(true);
    expect(s().faceUp).toEqual(baseFaceUp());
    expect(s().discard).toHaveLength(1);
    expect(s().stock).toHaveLength(52 - TRIPWIRES_SLOTS - 1);
    expect(s()).toMatchObject({ phase: 'idle', startTime: null, cleared: 0 });
  });

  test('Knuckles turns every card face up; Lacey and the perks are recorded; Bypass Loop is used up', () => {
    useInventoryStore.setState({ items: [{ itemId: 'bypass-loop', quantity: 1 }, { itemId: 'bonus-cut', quantity: 1 }] });
    s().initGame(['knuckles', 'lacey'], ['bypass-loop', 'bonus-cut']);
    expect(s().faceUp.every(Boolean)).toBe(true);
    expect(s()).toMatchObject({ knucklesActive: true, laceyActive: true, bypassActive: true, bonusCutActive: true });
    expect(useInventoryStore.getState().items.find(e => e.itemId === 'bypass-loop')?.quantity ?? 0).toBe(0);
  });

  test('clearing a match starts the clock, tops the discard and grows the chain', () => {
    expect(s().clearCard(18)).toBe(true);
    expect(s()).toMatchObject({ phase: 'playing', startTime: NOW, cleared: 1, chain: 1 });
    expect(s().discard[s().discard.length - 1].card.rank).toBe('6');
    expect(s().clearCard(19)).toBe(true);
    expect(s().chain).toBe(2);
  });

  test('only an uncovered match clears', () => {
    expect(s().clearCard(20)).toBe(false);
    expect(s().clearCard(9)).toBe(false);
    expect(s().phase).toBe('idle');
  });

  test('a card turns face up once nothing covers it', () => {
    resetStore({ tableau: tableau({ 18: '6h', 19: '7c' }) });
    s().clearCard(18);
    expect(s().faceUp[9]).toBe(false);
    s().clearCard(19);
    expect(s().faceUp[9]).toBe(true);
  });

  test('drawing turns the next card and banks the chain', () => {
    resetStore({ chain: 5 });
    expect(s().drawCard()).toBe(true);
    expect(s()).toMatchObject({ chain: 0, chainPoints: TRIPWIRES_CHAIN_POINTS * 3, phase: 'playing' });
    expect(s().discard[s().discard.length - 1].card.rank).toBe('2');
    expect(s().stock).toHaveLength(1);
  });

  test('the alarm trips when nothing is left to draw or clear', () => {
    resetStore({ stock: [c('Kc')] });
    s().drawCard();
    expect(s().phase).toBe('done');
    expect(s().endTime).toBe(NOW);
  });

  test('clearing every card ends the act with points for the time left', () => {
    const one = Array.from({ length: TRIPWIRES_SLOTS }, () => null) as (TripwireCard | null)[];
    one[18] = c('6h');
    resetStore({ tableau: one, phase: 'playing', startTime: NOW - 30_000 });
    s().clearCard(18);
    const secondsLeft = (TRIPWIRES_TIME_MS - 30_000) / 1000;
    expect(s()).toMatchObject({ phase: 'done', clearPoints: secondsLeft * TRIPWIRES_CLEAR_POINTS_PER_SECOND });
  });

  test('a timeout ends the act and banks the chain', () => {
    resetStore({ phase: 'playing', startTime: NOW - TRIPWIRES_TIME_MS, chain: 4 });
    s().timeoutGame();
    expect(s()).toMatchObject({ phase: 'timeout', chainPoints: TRIPWIRES_CHAIN_POINTS * 2, endTime: NOW });
    expect(s().clearCard(18)).toBe(false);
  });

  test('False Alarm adds time and Time Freeze holds the clock', () => {
    resetStore({ phase: 'playing', startTime: NOW - 10_000 });
    expect(s().activateFalseAlarm()).toBe(true);
    expect(tripwiresRemainingMs(s(), NOW)).toBe(TRIPWIRES_TIME_MS + TRIPWIRES_FALSE_ALARM_MS - 10_000);
    expect(s().activateTimeFreeze()).toBe(true);
    expect(s().activateTimeFreeze()).toBe(false);
    const held = tripwiresRemainingMs(s(), NOW + 5_000);
    expect(held).toBe(tripwiresRemainingMs(s(), NOW));
    s().endTimeFreeze();
    expect(s().startTime).toBe(NOW - 10_000 + TRIPWIRES_TIME_FREEZE_MS);
  });

  test('Wire Cutters clear any uncovered card and leave the discard and chain alone', () => {
    resetStore({ chain: 3 });
    const top = s().discard[0];
    expect(s().activateWireCutters(9)).toBe(false);
    expect(s().activateWireCutters(26)).toBe(true);
    expect(s().tableau[26]).toBeNull();
    expect(s()).toMatchObject({ cleared: 1, chain: 3 });
    expect(s().discard).toEqual([top]);
  });

  test('Thermal Goggles turn a whole peak face up', () => {
    expect(s().activateThermalGoggles(1)).toBe(true);
    for (const slot of peakSlots(1)) expect(s().faceUp[slot]).toBe(true);
    expect(s().faceUp[0]).toBe(false);
    expect(s().activateThermalGoggles(1)).toBe(false);
  });

  test('Spare Key sets the top discard aside and brings it back as a new chain', () => {
    resetStore({ discard: [c('Kc'), c('5s')], chain: 4 });
    expect(s().activateSpareKey()).toBe(true);
    expect(s().heldCard?.card.rank).toBe('5');
    expect(s().discard.map(x => x.card.rank)).toEqual(['K']);
    expect(s().activateSpareKey()).toBe(false);
    expect(s().returnSpareKey()).toBe(true);
    expect(s().heldCard).toBeNull();
    expect(s().discard.map(x => x.card.rank)).toEqual(['K', '5']);
    expect(s()).toMatchObject({ chain: 0, chainPoints: TRIPWIRES_CHAIN_POINTS * 2 });
  });

  test('a held Spare Key card keeps the act going with nothing else to play', () => {
    resetStore({ discard: [c('Kc'), c('5s')], stock: [] });
    s().activateSpareKey();
    expect(s().phase).toBe('idle');
    s().returnSpareKey();
    // The 5 is back on top and the 6h still matches
    expect(s().phase).toBe('idle');
  });

  test('Spare Key needs a card under the top discard', () => {
    expect(s().activateSpareKey()).toBe(false);
  });
});
