import { COMBINATION_GUESS_POOL, COMBINATION_SMUDGE_RANKS, COMBINATION_VAULTS } from '../../constants/museumBalance';
import { Rank } from '../../types/card';
import { CombinationVault } from '../../types/combination';
import { combinationLoot } from '../../utils/combinationRules';
import { useCombinationStore } from '../combinationStore';
import { useInventoryStore } from '../inventoryStore';

const ranks = (spec: string) => spec.split(' ') as Rank[];

function vault(id: number, code: string, overrides: Partial<CombinationVault> = {}): CombinationVault {
  const v = COMBINATION_VAULTS[id];
  return {
    id,
    name: v.name,
    dial: v.dial,
    par: v.par,
    value: v.value,
    step: v.step,
    floor: v.floor,
    code: ranks(code).map((rank, i) => ({ instanceId: `c-${id}-${i}`, card: { rank, suit: 'hearts', id: `${rank}-hearts` } })),
    guesses: [],
    crossedOff: [],
    cracked: false,
    ...overrides,
  };
}

function resetStore(overrides = {}) {
  useCombinationStore.setState({
    phase: 'guessing',
    vaults: [vault(0, '2 4 6'), vault(1, '3 3 5 7'), vault(2, '6 J K 9')],
    poolLeft: COMBINATION_GUESS_POOL,
    codeBookActive: false,
    deadlockActive: false,
    professorActive: false,
    smudgePowderActive: false,
    ...overrides,
  });
}

const s = () => useCombinationStore.getState();

describe('combinationStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useInventoryStore.setState({ items: [] });
    resetStore();
  });

  test('initGame sets three vaults with codes from their dials and a full pool', () => {
    s().initGame();
    expect(s().vaults).toHaveLength(COMBINATION_VAULTS.length);
    s().vaults.forEach((v, i) => {
      expect(v.code).toHaveLength(COMBINATION_VAULTS[i].slots);
      expect(v.code.every(c => v.dial.includes(c.card.rank))).toBe(true);
      expect(v).toMatchObject({ guesses: [], cracked: false, crossedOff: [] });
    });
    expect(s()).toMatchObject({ phase: 'guessing', poolLeft: COMBINATION_GUESS_POOL });
  });

  test('Code Book is used up at the start; crew turn on Deadlock and the Professor', () => {
    useInventoryStore.setState({ items: [{ itemId: 'code-book', quantity: 1 }] });
    s().initGame(['deadlock', 'professor'], ['code-book']);
    expect(s()).toMatchObject({ codeBookActive: true, deadlockActive: true, professorActive: true });
    expect(useInventoryStore.getState().items.find(e => e.itemId === 'code-book')?.quantity ?? 0).toBe(0);
  });

  test('a guess takes one from the pool and records its clues', () => {
    expect(s().submitGuess(0, ranks('2 3 4'))).toBe(true);
    expect(s().poolLeft).toBe(COMBINATION_GUESS_POOL - 1);
    expect(s().vaults[0].guesses[0].clues.map(c => c.mark)).toEqual(['exact', 'absent', 'present']);
    expect(s().vaults[0].cracked).toBe(false);
  });

  test('a guess must fit the vault and its dial', () => {
    expect(s().submitGuess(0, ranks('2 3'))).toBe(false);
    expect(s().submitGuess(0, ranks('2 3 K'))).toBe(false);
    expect(s().submitGuess(9, ranks('2 3 4'))).toBe(false);
    expect(s().poolLeft).toBe(COMBINATION_GUESS_POOL);
  });

  test('the right code cracks the vault, and a cracked vault takes no more guesses', () => {
    s().submitGuess(0, ranks('2 4 6'));
    expect(s().vaults[0].cracked).toBe(true);
    expect(s().submitGuess(0, ranks('2 4 6'))).toBe(false);
  });

  test('the act ends when every vault is cracked', () => {
    s().submitGuess(0, ranks('2 4 6'));
    s().submitGuess(1, ranks('3 3 5 7'));
    expect(s().phase).toBe('guessing');
    s().submitGuess(2, ranks('6 J K 9'));
    expect(s().phase).toBe('done');
    expect(combinationLoot(s().vaults)).toBe(COMBINATION_VAULTS.reduce((sum, v) => sum + v.value, 0));
  });

  test('the act ends when the pool runs dry', () => {
    resetStore({ poolLeft: 1 });
    s().submitGuess(0, ranks('A A A'));
    expect(s().phase).toBe('done');
  });

  test('walking away ends the act', () => {
    s().walkAway();
    expect(s().phase).toBe('done');
    expect(s().submitGuess(0, ranks('2 4 6'))).toBe(false);
  });

  test("the Professor's first guess on each vault is free", () => {
    resetStore({ professorActive: true });
    s().submitGuess(0, ranks('A A A'));
    expect(s().poolLeft).toBe(COMBINATION_GUESS_POOL);
    expect(s().vaults[0].guesses[0].free).toBe(true);
    s().submitGuess(0, ranks('A A A'));
    expect(s().poolLeft).toBe(COMBINATION_GUESS_POOL - 1);
  });

  test("with the Professor, an untouched vault keeps the act going after the pool runs dry", () => {
    resetStore({ professorActive: true, poolLeft: 1 });
    s().submitGuess(0, ranks('A A A'));
    s().submitGuess(0, ranks('A A A'));
    expect(s().poolLeft).toBe(0);
    expect(s().phase).toBe('guessing');
    s().submitGuess(1, ranks('3 3 5 7'));
    s().submitGuess(2, ranks('6 6 6 6'));
    expect(s().phase).toBe('done');
  });

  test('Smudge Powder crosses off ranks that are not in the code on every vault and is used up', () => {
    useInventoryStore.setState({ items: [{ itemId: 'smudge-powder', quantity: 1 }] });
    s().initGame([], ['smudge-powder']);
    expect(s().smudgePowderActive).toBe(true);
    for (const v of s().vaults) {
      expect(v.crossedOff.length).toBeGreaterThan(0);
      expect(v.crossedOff.length).toBeLessThanOrEqual(COMBINATION_SMUDGE_RANKS);
      expect(v.crossedOff.some(r => v.code.some(c => c.card.rank === r))).toBe(false);
    }
    expect(useInventoryStore.getState().items).toEqual([]);
  });

  test('without Smudge Powder packed the dials stay clean', () => {
    s().initGame([], ['smudge-powder']);
    expect(s().smudgePowderActive).toBe(false);
    expect(s().vaults.every(v => v.crossedOff.length === 0)).toBe(true);
  });
});
