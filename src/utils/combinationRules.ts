import { CombinationVaultResult } from '../types/history';
import { Rank } from '../types/card';
import { CombinationVault, SlotClue } from '../types/combination';

const RANK_ORDER: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RANK_INDEX = new Map(RANK_ORDER.map((rank, i) => [rank, i]));
const rankIndex = (rank: Rank) => RANK_INDEX.get(rank)!;

export interface ClueRules {
  // Deadlock: a slot one rank off shows near instead of absent
  deadlock: boolean;
  // Code Book: every slot that isn't exact says whether the code is higher or lower
  codeBook: boolean;
}

// Clues slot by slot, Wordle style: exact first, then each code rank can mark one other slot present
export function clueGuess(guess: Rank[], code: Rank[], rules: ClueRules): SlotClue[] {
  const unmatched = new Map<Rank, number>();
  guess.forEach((rank, i) => {
    if (rank !== code[i]) unmatched.set(code[i], (unmatched.get(code[i]) ?? 0) + 1);
  });
  return guess.map((rank, i) => {
    if (rank === code[i]) return { mark: 'exact', direction: null };
    const direction = rules.codeBook ? (rankIndex(code[i]) > rankIndex(rank) ? 'higher' : 'lower') : null;
    const left = unmatched.get(rank) ?? 0;
    if (left > 0) {
      unmatched.set(rank, left - 1);
      return { mark: 'present', direction };
    }
    const near = rules.deadlock && Math.abs(rankIndex(code[i]) - rankIndex(rank)) === 1;
    return { mark: near ? 'near' : 'absent', direction };
  });
}

// A code as rank indices, for clueKey
export const codeIndices = (code: Rank[]): number[] => code.map(rankIndex);

const unmatchedCounts = new Int8Array(RANK_ORDER.length);

// clueGuess as one number, equal for two codes exactly when their clues match; lets the bot score
// many guesses without building clues (codes as codeIndices)
export function clueKey(guess: number[], code: number[], rules: ClueRules): number {
  unmatchedCounts.fill(0);
  for (let i = 0; i < guess.length; i++) if (guess[i] !== code[i]) unmatchedCounts[code[i]]++;
  let key = 0;
  for (let i = 0; i < guess.length; i++) {
    const g = guess[i];
    const c = code[i];
    // mark: exact 0, present 1, near 2, absent 3; direction: none 0, higher 1, lower 2
    let mark = 0;
    let direction = 0;
    if (g !== c) {
      if (rules.codeBook) direction = c > g ? 1 : 2;
      if (unmatchedCounts[g] > 0) {
        unmatchedCounts[g]--;
        mark = 1;
      } else {
        mark = rules.deadlock && Math.abs(c - g) === 1 ? 2 : 3;
      }
    }
    key = key * 12 + mark * 3 + direction;
  }
  return key;
}

export const sameClues = (a: SlotClue[], b: SlotClue[]) =>
  a.length === b.length && a.every((clue, i) => clue.mark === b[i].mark && clue.direction === b[i].direction);

// Guesses that count against par (Practice Run guesses don't)
export const countedGuesses = (vault: Pick<CombinationVault, 'guesses'>): number =>
  vault.guesses.filter(g => !g.free).length;

export function vaultLoot(vault: Pick<CombinationVault, 'cracked' | 'guesses' | 'par' | 'value' | 'step' | 'floor'>): number {
  if (!vault.cracked) return 0;
  const over = countedGuesses(vault) - vault.par;
  return over <= 0 ? vault.value : Math.max(vault.floor, vault.value - vault.step * over);
}

export const crackedWithinPar = (vault: CombinationVault): boolean =>
  vault.cracked && countedGuesses(vault) <= vault.par;

export const combinationLoot = (vaults: CombinationVault[]): number => vaults.reduce((sum, v) => sum + vaultLoot(v), 0);

// Every code a vault's dial can make (repeats allowed)
export function allCodes(dial: Rank[], slots: number): Rank[][] {
  let codes: Rank[][] = [[]];
  for (let i = 0; i < slots; i++) codes = codes.flatMap(code => dial.map(rank => [...code, rank]));
  return codes;
}

// Could this be the code, given everything shown on the vault so far?
export function fitsClues(candidate: Rank[], vault: CombinationVault, rules: ClueRules): boolean {
  if (candidate.some(rank => vault.crossedOff.includes(rank))) return false;
  if (vault.uvRanks) {
    const ranks = new Set(candidate);
    if (ranks.size !== vault.uvRanks.length || vault.uvRanks.some(r => !ranks.has(r))) return false;
  }
  return vault.guesses.every(g => sameClues(clueGuess(g.ranks, candidate, rules), g.clues));
}

export const remainingCodes = (vault: CombinationVault, rules: ClueRules): Rank[][] =>
  allCodes(vault.dial, vault.code.length).filter(c => fitsClues(c, vault, rules));

// What the vault pays if the next guess cracks it
export const nextCrackWorth = (vault: CombinationVault, free: boolean): number =>
  vaultLoot({ ...vault, cracked: true, guesses: [...vault.guesses, { ranks: [], clues: [], free }] });

export const combinationVaultResult = (vault: CombinationVault): CombinationVaultResult => ({
  name: vault.name,
  cracked: vault.cracked,
  guesses: countedGuesses(vault),
  par: vault.par,
  withinPar: crackedWithinPar(vault),
  gold: vaultLoot(vault),
  bishopApplied: false,
});
