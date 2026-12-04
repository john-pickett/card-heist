import {
  DISGUISE_FALSE_ALARM_MS,
  DISGUISE_REHEARSAL_CARDS,
  DISGUISE_TIME_FREEZE_MS,
  DISGUISE_TIME_MS,
} from '../../constants/casinoBalance';
import { useInventoryStore } from '../inventoryStore';
import { Rank, Suit } from '../../types/card';
import { DisguiseCard } from '../../types/disguise';
import { disguiseRemainingMs, useDisguiseStore } from '../disguiseStore';

const SUIT: Record<string, Suit> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
let n = 0;
function c(spec: string): DisguiseCard {
  const rank = spec.slice(0, -1) as Rank;
  const suit = SUIT[spec.slice(-1)];
  return { instanceId: `t-${++n}-${spec}`, card: { rank, suit, id: `${rank}-${suit}` } };
}
const cards = (spec: string) => (spec ? spec.split(' ').map(c) : []);

function resetStore(overrides = {}) {
  useDisguiseStore.setState({
    phase: 'idle',
    grid: new Array(25).fill(null),
    deck: cards('3h 4d 5c'),
    current: c('2s'),
    startTime: null,
    endTime: null,
    timeBonusMs: 0,
    freezeUntilMs: null,
    lines: [],
    score: 0,
    bonusCutActive: false,
    lanyardPending: false,
    lanyard: null,
    rehearsalLeft: 0,
    knucklesActive: false,
    velvetActive: false,
    ...overrides,
  });
}

const s = () => useDisguiseStore.getState();

describe('disguiseStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useInventoryStore.setState({ items: [] });
    resetStore();
  });

  test('initGame shuffles a full shoe and shows the first card', () => {
    s().initGame();
    expect(s().current).not.toBeNull();
    expect(s().deck).toHaveLength(51);
    expect(s().grid.every(cell => cell === null)).toBe(true);
    expect(s().phase).toBe('idle');
    const ids = [s().current!, ...s().deck].map(x => x.card.id);
    expect(new Set(ids).size).toBe(52);
  });

  test('placing a card fills the cell, deals the next and starts the clock', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1_000);
    s().placeCard(12);
    expect(s().grid[12]?.card.id).toBe('2-spades');
    expect(s().current?.card.id).toBe('3-hearts');
    expect(s().deck).toHaveLength(2);
    expect(s().phase).toBe('playing');
    expect(s().startTime).toBe(1_000);
  });

  test('a filled cell or a cell off the grid is refused', () => {
    s().placeCard(0);
    s().placeCard(0);
    s().placeCard(25);
    s().placeCard(-1);
    expect(s().grid.filter(cell => cell !== null)).toHaveLength(1);
    expect(s().current?.card.id).toBe('3-hearts');
  });

  test('a completed line scores as soon as it fills', () => {
    const grid = new Array(25).fill(null);
    cards('2h 2d 9c 9h').forEach((x, i) => (grid[i + 1] = x));
    resetStore({ grid, phase: 'playing', startTime: 0 });
    s().placeCard(0);
    expect(s().lines).toEqual([{ kind: 'row', index: 0, hand: 'full-house', points: 25 }]);
    expect(s().score).toBe(25);
    expect(s().phase).toBe('playing');
  });

  test('the last card ends the act with the full score', () => {
    jest.spyOn(Date, 'now').mockReturnValue(50_000);
    const grid = new Array(25).fill(null).map((_, i) => (i === 24 ? null : c(`${['2', '3', '4', '5', '6'][i % 5]}${'shdc'[Math.floor(i / 5) % 4]}`)));
    resetStore({ grid, deck: [], current: c('7c'), phase: 'playing', startTime: 10_000 });
    s().placeCard(24);
    expect(s().phase).toBe('done');
    expect(s().endTime).toBe(50_000);
    expect(s().current).toBeNull();
    expect(s().lines).toHaveLength(10);
    expect(s().score).toBe(s().lines.reduce((sum, l) => sum + l.points, 0));
  });

  test('timing out ends the act at the clock limit', () => {
    resetStore({ phase: 'playing', startTime: 5_000 });
    s().timeoutGame();
    expect(s().phase).toBe('timeout');
    expect(s().endTime).toBe(5_000 + DISGUISE_TIME_MS);
    s().placeCard(3);
    expect(s().grid[3]).toBeNull();
  });

  test('the clock counts down from the first placement', () => {
    const clock = (startTime: number | null) => ({ startTime, timeBonusMs: 0, freezeUntilMs: null });
    expect(disguiseRemainingMs(clock(null), 99_999)).toBe(DISGUISE_TIME_MS);
    expect(disguiseRemainingMs(clock(1_000), 31_000)).toBe(DISGUISE_TIME_MS - 30_000);
    expect(disguiseRemainingMs(clock(0), DISGUISE_TIME_MS * 2)).toBe(0);
  });

  test('the deal ends when the grid fills, even with cards left in the shoe', () => {
    const grid = new Array(25).fill(null).map((_, i) => (i === 24 ? null : c('2s')));
    resetStore({ grid, deck: cards('3h 4d'), current: c('7c'), phase: 'playing', startTime: 0 });
    s().placeCard(24);
    expect(s().phase).toBe('done');
    expect(s().current).toBeNull();
  });

  describe('perks and crew', () => {
    test('initGame takes the VIP Lanyard and Bonus Cut only when owned and selected', () => {
      useInventoryStore.setState({ items: [{ itemId: 'vip-lanyard', quantity: 1 }, { itemId: 'bonus-cut', quantity: 1 }] });
      s().initGame(['knuckles', 'velvet'], ['vip-lanyard', 'bonus-cut']);
      expect(s().lanyardPending).toBe(true);
      expect(s().bonusCutActive).toBe(true);
      expect(s().knucklesActive).toBe(true);
      expect(s().velvetActive).toBe(true);
      expect(useInventoryStore.getState().items.find(e => e.itemId === 'vip-lanyard')?.quantity ?? 0).toBe(0);
      // Bonus Cut is spent when the act pays out, not at the deal
      expect(useInventoryStore.getState().items.find(e => e.itemId === 'bonus-cut')?.quantity).toBe(1);

      s().initGame([], ['vip-lanyard']);
      expect(s().lanyardPending).toBe(false);
    });

    test('no card can be placed until the lanyard line is picked, and that line scores double', () => {
      resetStore({ lanyardPending: true });
      s().placeCard(0);
      expect(s().grid[0]).toBeNull();
      s().chooseLanyardLine({ kind: 'row', index: 0 });
      expect(s().lanyard).toEqual({ kind: 'row', index: 0 });

      const grid = new Array(25).fill(null);
      cards('2h 2d 9c 9h').forEach((x, i) => (grid[i + 1] = x));
      useDisguiseStore.setState({ grid, phase: 'playing', startTime: 0 });
      s().placeCard(0);
      expect(s().lines).toEqual([{ kind: 'row', index: 0, hand: 'full-house', points: 50, doubled: true }]);
      expect(s().score).toBe(50);
    });

    test('the lanyard line is picked once and only before the deal starts', () => {
      resetStore({ lanyardPending: true, phase: 'playing' });
      s().chooseLanyardLine({ kind: 'column', index: 2 });
      expect(s().lanyard).toBeNull();
    });

    test('False Alarm adds time and Time Freeze holds the clock', () => {
      resetStore({ phase: 'playing', startTime: 0 });
      expect(s().activateFalseAlarm()).toBe(true);
      expect(s().timeBonusMs).toBe(DISGUISE_FALSE_ALARM_MS);

      jest.spyOn(Date, 'now').mockReturnValue(10_000);
      expect(s().activateTimeFreeze()).toBe(true);
      expect(s().activateTimeFreeze()).toBe(false);
      const during = disguiseRemainingMs(s(), 20_000);
      expect(during).toBe(DISGUISE_TIME_MS + DISGUISE_FALSE_ALARM_MS - 10_000);
      s().endTimeFreeze();
      expect(s().startTime).toBe(DISGUISE_TIME_FREEZE_MS);
    });

    test('Second Look throws back the dealt card for the next one', () => {
      expect(s().activateSecondLook()).toBe(true);
      expect(s().current?.card.id).toBe('3-hearts');
      expect(s().deck.map(x => x.card.id)).toEqual(['4-diamonds', '5-clubs']);
      resetStore({ deck: [] });
      expect(s().activateSecondLook()).toBe(false);
    });

    test('Rehearsal shows the next cards and counts down as they are dealt', () => {
      resetStore({ deck: cards('3h 4d 5c 6s 7s') });
      expect(s().activateRehearsal()).toBe(true);
      expect(s().rehearsalLeft).toBe(DISGUISE_REHEARSAL_CARDS);
      expect(s().activateRehearsal()).toBe(false);
      s().placeCard(0);
      expect(s().rehearsalLeft).toBe(DISGUISE_REHEARSAL_CARDS - 1);
    });

    test('Forged Papers swaps two placed cards and rescores', () => {
      const grid = new Array(25).fill(null);
      cards('2h 2d 9c 9h').forEach((x, i) => (grid[i + 1] = x));
      grid[5] = c('9s');
      grid[0] = c('Kc');
      resetStore({ grid, phase: 'playing', startTime: 0 });
      expect(s().swapCells(0, 5)).toBe(true);
      expect(s().grid[0]?.card.id).toBe('9-spades');
      expect(s().score).toBe(25);
      expect(s().swapCells(0, 10)).toBe(false);
      expect(s().swapCells(0, 0)).toBe(false);
    });
  });
});
