import { installSimClock, SimClock } from '../clock';
import { runHeist } from '../heist';
import { resetAccount } from '../modes';
import { SKILL_PROFILES } from '../profiles';
import { botRandom, deriveSeed, withActSeed } from '../rng';
import { LoggedAction, recordActions, snapshot } from '../actionLog';
import { useSneakInStore } from '../../store/sneakInStore';
import { useReckoningStore } from '../../store/vaultStore';
import { useEscapeStore } from '../../store/escapeStore';
import { withSeededRandom, mulberry32 } from '../../utils/seededRandom';
import { cardLabel } from '../../utils/cardLabel';

let clock: SimClock;

beforeEach(() => {
  clock = installSimClock();
  resetAccount();
});

afterEach(() => {
  clock.restore();
});

function playLogged(seed: number, skill: 'novice' | 'average' | 'expert' = 'average') {
  return recordActions(clock, () => runHeist({ profile: SKILL_PROFILES[skill], crew: [], seed, clock, locationId: 'bank' }));
}

// Replays logged moves the way the app does: the act is dealt from its seed, cards are found by name, no bot runs
function replay(actions: LoggedAction[], store: 'sneakIn' | 'vault' | 'escape', actSeed: number): string[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const stores: Record<string, { getState: () => any }> = { sneakIn: useSneakInStore, vault: useReckoningStore, escape: useEscapeStore };
  const state = () => stores[store].getState();
  const byName = (name: string) => {
    const s = state();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pools: any[] = store === 'sneakIn' ? [...s.hand, ...s.areas.flatMap((a: any) => a.cards)] : s.playerHand;
    return pools.find(c => cardLabel(c.card) === name);
  };
  const seen: string[] = [];
  const original = Math.random;
  Math.random = mulberry32(actSeed);
  try {
    for (const a of actions.filter(x => x.store === store)) {
      const args = a.args.map(arg => {
        if (arg && typeof arg === 'object' && 'card' in arg) {
          const card = byName((arg as { card: string }).card);
          return a.action === 'selectCard' ? card : card.instanceId;
        }
        return arg;
      });
      state()[a.action](...args);
      seen.push(snapshot(store));
    }
  } finally {
    Math.random = original;
  }
  return seen;
}

describe('recordActions', () => {
  test('logs the bot\'s moves by card name, not the nested calls inside them', () => {
    const { actions } = playLogged(3);
    const escape = actions.filter(a => a.store === 'escape');
    expect(escape[0].action).toBe('initGame');
    const select = escape.find(a => a.action === 'toggleSelect')!;
    expect(select.args[0]).toEqual({ card: expect.stringMatching(/^(A|[2-9]|10|J|Q|K)[SHDC]$/) });
    expect(actions.every(a => typeof a.after === 'string')).toBe(true);
  });

  test('puts the stores\' own actions back afterwards', () => {
    const before = useEscapeStore.getState().layMeld;
    playLogged(3);
    expect(useEscapeStore.getState().layMeld).toBe(before);
  });

  test.each([3, 35, 63])('seed %i: each act replays from its seed alone, as the app plays it', seed => {
    const { actions } = playLogged(seed);
    for (const [store, act] of [['sneakIn', 1], ['vault', 2], ['escape', 3]] as const) {
      const logged = actions.filter(a => a.store === store);
      expect(replay(actions, store, deriveSeed(seed, act))).toEqual(logged.map(a => a.after));
    }
  });
});

describe('bot random stream', () => {
  test('the game\'s draws in an act do not depend on what the bot draws', () => {
    const gameDraws = (botDraws: number) =>
      withActSeed(7, () => {
        for (let i = 0; i < botDraws; i++) botRandom();
        return [Math.random(), Math.random()];
      });
    expect(gameDraws(0)).toEqual(gameDraws(5));
    expect(gameDraws(0)).toEqual(withSeededRandom(7, () => [Math.random(), Math.random()]));
  });

  test('outside an act the bot falls back to Math.random', () => {
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0.25);
    expect(botRandom()).toBe(0.25);
    spy.mockRestore();
  });
});
