import { TUMBLER_SAFES } from '../../constants/casinoBalance';
import { Rank } from '../../types/card';
import { TumblerCard, TumblerSafe } from '../../types/tumblers';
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
    ...overrides,
  });
}

const s = () => useTumblersStore.getState();

describe('tumblersStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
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
});
