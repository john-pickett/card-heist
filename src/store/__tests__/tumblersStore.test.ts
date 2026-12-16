import { TUMBLER_SAFES } from '../../constants/casinoBalance';
import { Rank } from '../../types/card';
import { TumblerCard, TumblerSafe } from '../../types/tumblers';
import { useInventoryStore } from '../inventoryStore';
import { useTumblersStore } from '../tumblersStore';

let n = 0;
const c = (rank: Rank): TumblerCard => ({ instanceId: `t-${++n}`, card: { rank, suit: 'spades', id: `${rank}-spades` } });
const cards = (spec: string) => spec.split(' ').map(r => c(r as Rank));

function safe(id: number, ladder: number[], overrides: Partial<TumblerSafe> = {}): TumblerSafe {
  return { id, name: `Safe ${id}`, ladder, clicks: 0, status: 'open', ...overrides };
}

function resetStore(overrides = {}) {
  const current = c('7');
  useTumblersStore.setState({
    phase: 'calling',
    deck: cards('9 3 7 K 2 Q'),
    current,
    safes: [safe(0, [100, 200]), safe(1, [50, 150, 400])],
    seen: [current],
    lastFlip: null,
    calls: 0,
    rightCalls: 0,
    tiesPush: false,
    featherTouchActive: false,
    sparePickActive: false,
    sparePickReady: false,
    deadlockActive: false,
    whisperLeft: false,
    secondEarActive: false,
    ...overrides,
  });
}

const s = () => useTumblersStore.getState();

describe('tumblersStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    // No lucky calls unless a test asks for one
    jest.spyOn(Math, 'random').mockReturnValue(0.99);
    useInventoryStore.setState({ items: [] });
    resetStore();
  });

  test('initGame turns one card face up and opens every safe', () => {
    s().initGame();
    expect(s().current).not.toBeNull();
    expect(s().deck).toHaveLength(51);
    expect(s().seen).toEqual([s().current]);
    expect(s().safes).toHaveLength(TUMBLER_SAFES.length);
    expect(s().safes.every(x => x.status === 'open' && x.clicks === 0)).toBe(true);
    expect(s().safes.map(x => x.ladder)).toEqual(TUMBLER_SAFES.map(x => x.ladder));
    expect(s().phase).toBe('calling');
  });

  test('a right call clicks the chosen safe and the flipped card becomes the face-up one', () => {
    s().callSafe(1, 'higher');
    expect(s().safes[1].clicks).toBe(1);
    expect(s().safes[0].clicks).toBe(0);
    expect(s().current?.card.rank).toBe('9');
    expect(s().deck).toHaveLength(5);
    expect(s().seen).toHaveLength(2);
    expect(s().lastFlip).toMatchObject({ safeId: 1, call: 'higher', result: 'right' });
    expect(s().rightCalls).toBe(1);
  });

  test('a wrong call jams the safe and loses its bag', () => {
    resetStore({ safes: [safe(0, [100, 200], { clicks: 1 }), safe(1, [50, 150, 400])] });
    s().callSafe(0, 'lower');
    expect(s().safes[0].status).toBe('jammed');
    expect(s().lastFlip?.result).toBe('wrong');
    expect(s().rightCalls).toBe(0);
  });

  test('a lucky call swaps a right card up instead of jamming', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    resetStore({ deck: cards('3 7 K 2 Q') });
    s().callSafe(0, 'higher');
    expect(s().current?.card.rank).toBe('K');
    expect(s().safes[0]).toMatchObject({ clicks: 1, status: 'open' });
    expect(s().deck.map(x => x.card.rank)).toEqual(['7', '3', '2', 'Q']);
  });

  test('luck has nothing to give when no right card is left', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    resetStore({ deck: cards('3 2') });
    s().callSafe(0, 'higher');
    expect(s().safes[0].status).toBe('jammed');
  });

  test('a tie that pushes needs no luck', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    resetStore({ deck: cards('7 K'), tiesPush: true });
    s().callSafe(0, 'higher');
    expect(s().lastFlip?.result).toBe('tie');
  });

  test('a tie jams the safe', () => {
    resetStore({ deck: cards('7 2') });
    s().callSafe(0, 'higher');
    expect(s().safes[0].status).toBe('jammed');
    expect(s().lastFlip?.result).toBe('tie');
  });

  test('reaching the top of the ladder cracks the safe', () => {
    resetStore({ safes: [safe(0, [100, 200], { clicks: 1 }), safe(1, [50, 150, 400])] });
    s().callSafe(0, 'higher');
    expect(s().safes[0]).toMatchObject({ clicks: 2, status: 'cracked' });
  });

  test('banking locks a safe with its bag, even an untouched one', () => {
    s().bankSafe(1);
    expect(s().safes[1].status).toBe('banked');
    s().callSafe(1, 'higher');
    expect(s().calls).toBe(0);
  });

  test('the act ends once every safe is closed', () => {
    s().bankSafe(0);
    expect(s().phase).toBe('calling');
    s().callSafe(1, 'lower');
    expect(s().phase).toBe('done');
  });

  test('the act ends when the deck runs out', () => {
    resetStore({ deck: cards('9') });
    s().callSafe(0, 'higher');
    expect(s().phase).toBe('done');
  });

  test('ignores calls on closed safes or after the act is over', () => {
    resetStore({ safes: [safe(0, [100], { status: 'jammed' }), safe(1, [50, 150])] });
    s().callSafe(0, 'higher');
    expect(s().calls).toBe(0);
    resetStore({ phase: 'done' });
    s().callSafe(0, 'higher');
    s().bankSafe(0);
    expect(s().calls).toBe(0);
    expect(s().safes[0].status).toBe('open');
  });

  describe('perks and crew', () => {
    const qty = (id: string) => useInventoryStore.getState().items.find(e => e.itemId === id)?.quantity ?? 0;

    test('initGame spends selected perks and reads the crew', () => {
      useInventoryStore.setState({ items: [{ itemId: 'feather-touch', quantity: 1 }, { itemId: 'spare-pick', quantity: 1 }] });
      s().initGame(['whisper'], ['feather-touch', 'spare-pick']);
      expect(s().featherTouchActive && s().sparePickActive && s().sparePickReady && s().tiesPush && s().whisperLeft).toBe(true);
      expect(qty('feather-touch')).toBe(0);
      expect(qty('spare-pick')).toBe(0);
    });

    test('with Deadlock on the crew, Feather Touch is not spent', () => {
      useInventoryStore.setState({ items: [{ itemId: 'feather-touch', quantity: 1 }] });
      s().initGame(['deadlock'], ['feather-touch']);
      expect(s().tiesPush).toBe(true);
      expect(s().deadlockActive).toBe(true);
      expect(s().featherTouchActive).toBe(false);
      expect(qty('feather-touch')).toBe(1);
    });

    test('a tie pushes when ties push: no click and no jam', () => {
      resetStore({ tiesPush: true, deck: cards('7 9') });
      s().callSafe(1, 'higher');
      expect(s().lastFlip).toMatchObject({ result: 'tie', saved: false });
      expect(s().safes[1]).toMatchObject({ clicks: 0, status: 'open' });
      resetStore({ deck: cards('7 9') });
      s().callSafe(1, 'higher');
      expect(s().safes[1].status).toBe('jammed');
    });

    test('Whisper forgives the first failed call only', () => {
      resetStore({ whisperLeft: true });
      s().callSafe(1, 'lower');
      expect(s().lastFlip).toMatchObject({ result: 'wrong', saved: true });
      expect(s().safes[1].status).toBe('open');
      expect(s().whisperLeft).toBe(false);
      s().callSafe(1, 'higher');
      expect(s().safes[1].status).toBe('jammed');
    });

    test('Spare Pick catches the first jam: the safe reopens from its first tumbler, its bag gone', () => {
      resetStore({ sparePickActive: true, sparePickReady: true, safes: [safe(0, [100, 200]), safe(1, [50, 150, 400], { clicks: 1 })] });
      s().callSafe(1, 'lower');
      expect(s().lastFlip).toMatchObject({ result: 'wrong', picked: true, saved: false });
      expect(s().safes[1]).toMatchObject({ clicks: 0, status: 'open' });
      expect(s().sparePickReady).toBe(false);
      s().callSafe(1, 'higher');
      expect(s().safes[1].status).toBe('jammed');
    });

    test('Whisper takes the blame before the Spare Pick is needed', () => {
      resetStore({ whisperLeft: true, sparePickActive: true, sparePickReady: true });
      s().callSafe(1, 'lower');
      expect(s().lastFlip).toMatchObject({ saved: true, picked: false });
      expect(s().sparePickReady).toBe(true);
    });

    test('a pushed tie leaves the Spare Pick ready', () => {
      resetStore({ tiesPush: true, sparePickActive: true, sparePickReady: true, deck: cards('7 9') });
      s().callSafe(1, 'higher');
      expect(s().sparePickReady).toBe(true);
    });
  });
});
