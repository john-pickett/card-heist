import { clueRules, useCombinationStore } from '../store/combinationStore';
import { useInventoryStore } from '../store/inventoryStore';
import { Rank } from '../types/card';
import { CombinationVault } from '../types/combination';
import {
  allCodes,
  ClueRules,
  clueKey,
  codeIndices,
  combinationLoot,
  countedGuesses,
  crackedWithinPar,
  remainingCodes,
  vaultLoot,
} from '../utils/combinationRules';
import { CombinationProfile } from './profiles';

export interface CombinationBotResult {
  loot: number;
  cracked: number;
  withinPar: number;
  // Counted guesses per vault
  guesses: number[];
  poolLeft: number;
  toolsUsed: string[];
}

const store = () => useCombinationStore.getState();
const owns = (id: string) => useInventoryStore.getState().items.some(e => e.itemId === id && e.quantity > 0);
const pick = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

// Guess candidates scored against at most this many possible codes
const SCORE_SAMPLE = 600;
const GUESS_SAMPLE = 150;

// Codes that keep the green slots and avoid ranks already marked wrong in a slot; yellows are ignored
function greensOnly(vault: CombinationVault): Rank[][] {
  return allCodes(vault.dial, vault.code.length).filter(c =>
    c.every(
      (rank, i) =>
        !vault.crossedOff.includes(rank) &&
        vault.guesses.every(g => (g.clues[i].mark === 'exact' ? rank === g.ranks[i] : rank !== g.ranks[i])),
    ),
  );
}

const sample = <T,>(items: T[], size: number): T[] => {
  if (items.length <= size) return items;
  const out: T[] = [];
  for (let i = 0; i < size; i++) out.push(pick(items));
  return out;
};

// The guess that splits the possible codes into the smallest groups on average
function splittingGuess(remaining: Rank[][], dial: Rank[], slots: number, rules: ClueRules): Rank[] {
  if (remaining.length <= 2) return remaining[0];
  const targets = sample(remaining, SCORE_SAMPLE);
  const guesses = [...sample(remaining, GUESS_SAMPLE), ...sample(allCodes(dial, slots), GUESS_SAMPLE / 3)];
  const targetIndices = targets.map(codeIndices);
  let best = remaining[0];
  let bestScore = Infinity;
  for (const guess of guesses) {
    const guessIndices = codeIndices(guess);
    const groups = new Map<number, number>();
    for (const code of targetIndices) {
      const key = clueKey(guessIndices, code, rules);
      groups.set(key, (groups.get(key) ?? 0) + 1);
    }
    let score = 0;
    for (const size of groups.values()) score += size * size;
    // A guess that could be the code itself breaks ties
    if (score < bestScore || (score === bestScore && remaining.includes(guess))) {
      best = guess;
      bestScore = score;
    }
  }
  return best;
}

const expectedGuesses = (remaining: number) => (remaining <= 1 ? 1 : 1 + Math.log(remaining) / Math.log(5));

// Expert: the vault with the most loot per guess it's likely still to need
function bestVault(open: CombinationVault[], rules: ClueRules): CombinationVault {
  let best = open[0];
  let bestRate = -Infinity;
  for (const vault of open) {
    const needed = expectedGuesses(remainingCodes(vault, rules).length);
    const loot = vaultLoot({ ...vault, cracked: true, guesses: [...vault.guesses, ...Array(Math.ceil(needed)).fill({ free: false })] });
    const rate = loot / needed;
    if (rate > bestRate) {
      best = vault;
      bestRate = rate;
    }
  }
  return best;
}

function chooseGuess(profile: CombinationProfile, vault: CombinationVault, rules: ClueRules): Rank[] {
  const careless = profile.strategy === 'greens-only' || Math.random() < profile.slipChance;
  if (careless) return pick(greensOnly(vault));
  const remaining = remainingCodes(vault, rules);
  if (profile.strategy === 'consistent') return pick(remaining);
  return splittingGuess(remaining, vault.dial, vault.code.length, rules);
}

export function playCombination(profile: CombinationProfile): CombinationBotResult {
  const toolsUsed: string[] = [];
  const useTool = (id: string, apply: () => boolean) => {
    if (owns(id) && apply()) {
      useInventoryStore.getState().removeItem(id);
      toolsUsed.push(id);
    }
  };
  // Tools go on the richest vault
  const richest = store().vaults.reduce((a, b) => (b.value > a.value ? b : a));
  useTool('uv-lamp', () => store().activateUvLamp(richest.id));
  useTool('smudge-powder', () => store().activateSmudgePowder(richest.id));
  useTool('practice-run', () => store().activatePracticeRun());

  while (store().phase === 'guessing') {
    const rules = clueRules(store());
    const open = store().vaults.filter(v => !v.cracked);
    const vault = profile.strategy === 'splitting' ? bestVault(open, rules) : open[0];
    if (!store().submitGuess(vault.id, chooseGuess(profile, vault, rules))) break;
  }

  const { vaults, poolLeft } = store();
  return {
    loot: combinationLoot(vaults),
    cracked: vaults.filter(v => v.cracked).length,
    withinPar: vaults.filter(crackedWithinPar).length,
    guesses: vaults.map(countedGuesses),
    poolLeft,
    toolsUsed,
  };
}
