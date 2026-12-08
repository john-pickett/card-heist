import { Rank } from '../../types/card';
import { CombinationGuess, CombinationVault, SlotClue } from '../../types/combination';
import {
  allCodes,
  clueGuess,
  clueKey,
  codeIndices,
  combinationLoot,
  countedGuesses,
  crackedWithinPar,
  fitsClues,
  nextCrackWorth,
  remainingCodes,
  sameClues,
  vaultLoot,
} from '../combinationRules';

const plain = { deadlock: false, codeBook: false };
const ranks = (spec: string) => spec.split(' ') as Rank[];
const marks = (clues: SlotClue[]) => clues.map(c => c.mark[0]).join('');

function vault(code: string, overrides: Partial<CombinationVault> = {}): CombinationVault {
  return {
    id: 0,
    name: 'Test',
    dial: ranks('A 2 3 4 5 6'),
    par: 3,
    value: 300,
    step: 100,
    floor: 50,
    code: ranks(code).map((rank, i) => ({ instanceId: `c-${i}`, card: { rank, suit: 'spades', id: `${rank}-spades` } })),
    guesses: [],
    crossedOff: [],
    uvRanks: null,
    cracked: false,
    ...overrides,
  };
}

const guess = (spec: string, code: string, free = false): CombinationGuess => ({
  ranks: ranks(spec),
  clues: clueGuess(ranks(spec), ranks(code), plain),
  free,
});

describe('combinationRules', () => {
  test('exact, present and absent slot by slot', () => {
    expect(marks(clueGuess(ranks('2 3 4'), ranks('2 4 6'), plain))).toBe('eap');
    expect(marks(clueGuess(ranks('5 5 5'), ranks('5 2 3'), plain))).toBe('eaa');
  });

  test('a repeated rank is marked present only as often as the code has it', () => {
    expect(marks(clueGuess(ranks('4 4 1 1'), ranks('2 3 4 5'), plain))).toBe('paaa');
    expect(marks(clueGuess(ranks('4 4 1 1'), ranks('4 3 2 4'), plain))).toBe('epaa');
  });

  test('Deadlock marks a slot one rank off as near', () => {
    expect(marks(clueGuess(ranks('3 6'), ranks('4 A'), { deadlock: true, codeBook: false }))).toBe('na');
    expect(marks(clueGuess(ranks('3 6'), ranks('4 A'), plain))).toBe('aa');
  });

  test('Code Book says higher or lower on every slot that is not exact', () => {
    const clues = clueGuess(ranks('3 6 2'), ranks('5 2 2'), { deadlock: false, codeBook: true });
    expect(clues.map(c => c.direction)).toEqual(['higher', 'lower', null]);
  });

  test('a vault pays full value within par, a step less per extra guess, never under the floor, nothing if uncracked', () => {
    const base = { cracked: true, par: 3, value: 300, step: 100, floor: 50 };
    const gs = (n: number, free = 0) => [
      ...Array.from({ length: n }, () => guess('A A A', '2 2 2')),
      ...Array.from({ length: free }, () => guess('A A A', '2 2 2', true)),
    ];
    expect(vaultLoot({ ...base, guesses: gs(3) })).toBe(300);
    expect(vaultLoot({ ...base, guesses: gs(4) })).toBe(200);
    expect(vaultLoot({ ...base, guesses: gs(9) })).toBe(50);
    expect(vaultLoot({ ...base, guesses: gs(3, 2) })).toBe(300);
    expect(vaultLoot({ ...base, cracked: false, guesses: gs(1) })).toBe(0);
    expect(countedGuesses({ guesses: gs(2, 1) })).toBe(2);
  });

  test('loot adds up across vaults and par is checked on counted guesses', () => {
    const a = vault('2 2 2', { cracked: true, guesses: [guess('2 2 2', '2 2 2')] });
    const b = vault('2 2 2', { cracked: true, guesses: Array.from({ length: 5 }, () => guess('A A A', '2 2 2')) });
    expect(combinationLoot([a, b])).toBe(300 + 100);
    expect(crackedWithinPar(a)).toBe(true);
    expect(crackedWithinPar(b)).toBe(false);
  });

  test('every code on the dial, repeats allowed', () => {
    expect(allCodes(ranks('A 2 3 4 5 6'), 3)).toHaveLength(216);
    expect(allCodes(ranks('6 7 8 9 10 J Q K'), 4)).toHaveLength(4096);
  });

  test('the codes still possible fit every clue, the crossed-off ranks and the UV Lamp', () => {
    const v = vault('2 4 6', { guesses: [guess('2 3 4', '2 4 6')] });
    const left = remainingCodes(v, plain);
    expect(left.some(c => c.join(' ') === '2 4 6')).toBe(true);
    expect(left.every(c => c[0] === '2' && c[1] !== '3' && c[2] !== '4' && c.includes('4'))).toBe(true);
    expect(fitsClues(ranks('2 4 6'), { ...v, crossedOff: ranks('6') }, plain)).toBe(false);
    expect(fitsClues(ranks('2 4 6'), { ...v, uvRanks: ranks('2 4 6') }, plain)).toBe(true);
    expect(fitsClues(ranks('2 4 4'), { ...v, uvRanks: ranks('2 4 6') }, plain)).toBe(false);
  });

  test('what the next guess is worth if it cracks the vault', () => {
    const v = vault('1 2 3'.replace(/1/g, 'A'), { guesses: [guess('4 5 6', 'A 2 3'), guess('4 5 6', 'A 2 3')] });
    expect(nextCrackWorth(v, false)).toBe(300);
    const late = { ...v, guesses: [...v.guesses, guess('4 5 6', 'A 2 3')] };
    expect(nextCrackWorth(late, false)).toBe(200);
    expect(nextCrackWorth(late, true)).toBe(300);
  });
});

describe('clueKey', () => {
  const ruleSets = [plain, { deadlock: true, codeBook: false }, { deadlock: false, codeBook: true }, { deadlock: true, codeBook: true }];
  const codes = allCodes(ranks('A 2 3 4'), 3);
  const guesses = [...allCodes(ranks('A 2 3 4'), 3), ranks('5 A 5'), ranks('K Q K')];

  test.each(ruleSets)('same key exactly when clueGuess gives the same clues (%o)', rules => {
    for (const guess of guesses) {
      const clues = codes.map(code => clueGuess(guess, code, rules));
      const keys = codes.map(code => clueKey(codeIndices(guess), codeIndices(code), rules));
      for (let a = 0; a < codes.length; a++) {
        for (let b = a + 1; b < codes.length; b++) {
          expect(keys[a] === keys[b]).toBe(sameClues(clues[a], clues[b]));
        }
      }
    }
  });
});
