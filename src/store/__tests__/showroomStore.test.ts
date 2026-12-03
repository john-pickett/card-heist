import { SHOWROOM_ALARM_LIMIT, SHOWROOM_KNUCKLES_KNOWN, SHOWROOM_PAIRS, SHOWROOM_SOFT_GLOVES_FREE_MISSES, SHOWROOM_TIME_MS } from '../../constants/jewelryBalance';
import { Rank, Suit } from '../../types/card';
import { ShowroomCard } from '../../types/showroom';
import { useInventoryStore } from '../inventoryStore';
import { showroomRemainingMs, useShowroomStore } from '../showroomStore';

function card(rank: Rank, id: string, suit: Suit = 'spades'): ShowroomCard {
  return { instanceId: id, card: { rank, suit, id: `${rank}-${suit}` }, matched: false, known: false };
}

const PAIRS = [card('A', 'a1'), card('A', 'a2', 'hearts'), card('K', 'k1'), card('K', 'k2', 'hearts'), card('7', 's1'), card('7', 's2', 'hearts')];

function resetStore(overrides = {}) {
  useShowroomStore.setState({
    phase: 'idle',
    cards: PAIRS.map(c => ({ ...c })),
    flipped: [],
    mismatch: false,
    mismatches: 0,
    alarm: 0,
    softGlovesLeft: 0,
    totalFlips: 0,
    startTime: null,
    endTime: null,
    timeBonusMs: 0,
    freezeUntilMs: null,
    revealUntilMs: null,
    bonusCutActive: false,
    magpieActive: false,
    ...overrides,
  });
}

const s = () => useShowroomStore.getState();

describe('showroomStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useInventoryStore.setState({ items: [] });
    resetStore();
  });

  test('initGame deals the configured number of rank pairs', () => {
    s().initGame();
    const { cards } = s();
    expect(cards).toHaveLength(SHOWROOM_PAIRS * 2);
    const counts = new Map<string, number>();
    for (const c of cards) counts.set(c.card.rank, (counts.get(c.card.rank) ?? 0) + 1);
    expect([...counts.values()].every(n => n === 2)).toBe(true);
    expect(new Set(cards.map(c => c.instanceId)).size).toBe(cards.length);
    expect(s().phase).toBe('idle');
  });

  test('Knuckles starts one card from each of several pairs face up', () => {
    s().initGame(['knuckles']);
    const known = s().cards.filter(c => c.known);
    expect(known).toHaveLength(SHOWROOM_KNUCKLES_KNOWN);
    expect(new Set(known.map(c => c.card.rank)).size).toBe(SHOWROOM_KNUCKLES_KNOWN);
  });

  test('Soft Gloves and Bonus Cut only apply when selected and owned', () => {
    useInventoryStore.setState({ items: [{ itemId: 'soft-gloves', quantity: 1 }, { itemId: 'bonus-cut', quantity: 1 }] });
    s().initGame([], ['soft-gloves']);
    expect(s().softGlovesLeft).toBe(SHOWROOM_SOFT_GLOVES_FREE_MISSES);
    expect(s().bonusCutActive).toBe(false);
    expect(useInventoryStore.getState().items.some(e => e.itemId === 'soft-gloves')).toBe(false);
    s().initGame([], ['soft-gloves', 'bonus-cut']);
    expect(s().softGlovesLeft).toBe(0);
    expect(s().bonusCutActive).toBe(true);
  });

  test('first flip starts the clock', () => {
    jest.spyOn(Date, 'now').mockReturnValue(5_000);
    s().flipCard('a1');
    expect(s()).toMatchObject({ phase: 'playing', startTime: 5_000, flipped: ['a1'], totalFlips: 1 });
  });

  test('a matching pair locks in and clears the flip', () => {
    s().flipCard('a1');
    s().flipCard('a2');
    expect(s().cards.filter(c => c.matched).map(c => c.instanceId)).toEqual(['a1', 'a2']);
    expect(s().flipped).toEqual([]);
    expect(s().mismatch).toBe(false);
  });

  test('matching every pair finishes the act', () => {
    jest.spyOn(Date, 'now').mockReturnValue(9_000);
    for (const [a, b] of [['a1', 'a2'], ['k1', 'k2'], ['s1', 's2']]) {
      s().flipCard(a);
      s().flipCard(b);
    }
    expect(s()).toMatchObject({ phase: 'done', endTime: 9_000 });
  });

  test('Magpie on the crew marks seen cards', () => {
    s().initGame(['magpie']);
    expect(s().magpieActive).toBe(true);
  });

  test('a mismatch raises the alarm and stays shown until cleared', () => {
    s().flipCard('a1');
    s().flipCard('k1');
    expect(s()).toMatchObject({ mismatch: true, mismatches: 1, alarm: 1, flipped: ['a1', 'k1'] });
    s().clearMismatch();
    expect(s()).toMatchObject({ mismatch: false, flipped: [] });
  });

  test('flipping during a shown mismatch clears it first', () => {
    s().flipCard('a1');
    s().flipCard('k1');
    s().flipCard('s1');
    expect(s()).toMatchObject({ mismatch: false, flipped: ['s1'] });
  });

  test('cannot flip a matched card or the same card twice', () => {
    s().flipCard('a1');
    s().flipCard('a1');
    expect(s().flipped).toEqual(['a1']);
    s().flipCard('a2');
    s().flipCard('a1');
    expect(s().flipped).toEqual([]);
    expect(s().totalFlips).toBe(2);
  });

  test('Soft Gloves absorbs its free mismatches', () => {
    resetStore({ softGlovesLeft: 2 });
    for (let i = 0; i < 3; i++) {
      s().flipCard('a1');
      s().flipCard('k1');
    }
    expect(s()).toMatchObject({ mismatches: 3, alarm: 1, softGlovesLeft: 0 });
  });

  test('hitting the alarm limit trips the alarm and ends the act', () => {
    resetStore({ alarm: SHOWROOM_ALARM_LIMIT - 1 });
    jest.spyOn(Date, 'now').mockReturnValue(7_000);
    s().flipCard('a1');
    s().flipCard('k1');
    expect(s()).toMatchObject({ phase: 'tripped', endTime: 7_000 });
    s().flipCard('s1');
    expect(s().flipped).toEqual(['a1', 'k1']);
  });

  test('timeout ends the act at the clock limit including bonus time', () => {
    resetStore({ phase: 'playing', startTime: 1_000, timeBonusMs: 60_000 });
    s().timeoutGame();
    expect(s()).toMatchObject({ phase: 'timeout', endTime: 1_000 + SHOWROOM_TIME_MS + 60_000 });
  });

  test('False Alarm adds a minute while active, not after', () => {
    expect(s().activateFalseAlarm()).toBe(true);
    expect(s().timeBonusMs).toBe(60_000);
    resetStore({ phase: 'done' });
    expect(s().activateFalseAlarm()).toBe(false);
  });

  test('Time Freeze pauses the clock for 15s and shifts the start on release', () => {
    resetStore({ phase: 'playing', startTime: 0 });
    jest.spyOn(Date, 'now').mockReturnValue(10_000);
    expect(s().activateTimeFreeze()).toBe(true);
    expect(s().activateTimeFreeze()).toBe(false);
    expect(showroomRemainingMs(s(), 20_000)).toBe(SHOWROOM_TIME_MS - 10_000);
    s().endTimeFreeze();
    expect(s()).toMatchObject({ freezeUntilMs: null, startTime: 15_000 });
    expect(showroomRemainingMs(s(), 25_000)).toBe(SHOWROOM_TIME_MS - 10_000);
  });

  test('Time Freeze only works once the clock is running', () => {
    expect(s().activateTimeFreeze()).toBe(false);
  });

  test('Penlight reveals for a moment and cannot stack', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1_000);
    expect(s().activatePenlight()).toBe(true);
    expect(s().revealUntilMs).toBeGreaterThan(1_000);
    expect(s().activatePenlight()).toBe(false);
  });

  test('remaining time before the first flip is the full clock', () => {
    expect(showroomRemainingMs(s(), 123)).toBe(SHOWROOM_TIME_MS);
  });
});
