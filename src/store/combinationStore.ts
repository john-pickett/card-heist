import { create } from 'zustand';
import { COMBINATION_GUESS_POOL, COMBINATION_SMUDGE_RANKS, COMBINATION_VAULTS } from '../constants/museumBalance';
import { shuffleDeck } from '../data/deck';
import { Rank, Suit } from '../types/card';
import { CombinationActions, CombinationCard, CombinationState, CombinationVault } from '../types/combination';
import { ClueRules, clueGuess } from '../utils/combinationRules';
import { useInventoryStore } from './inventoryStore';
import { modifierActive } from './jobStore';
import { SHORT_BUDGET_POOL_CUT } from '../constants/modifierBalance';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const pick = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

let instanceCounter = 0;
const codeCard = (rank: Rank): CombinationCard => {
  const suit = pick(SUITS);
  return { instanceId: `cb-${++instanceCounter}`, card: { rank, suit, id: `${rank}-${suit}` } };
};

function buildVaults(): CombinationVault[] {
  return COMBINATION_VAULTS.map((v, id) => {
    const code = Array.from({ length: v.slots }, () => codeCard(pick(v.dial)));
    return {
      id,
      name: v.name,
      dial: v.dial,
      par: v.par,
      value: v.value,
      step: v.step,
      floor: v.floor,
      code,
      guesses: [],
      crossedOff: [],
      cracked: false,
    };
  });
}

// Smudge Powder: ranks that aren't in the code, crossed off the dial
function smudged(vault: CombinationVault): CombinationVault {
  const inCode = new Set(vault.code.map(c => c.card.rank));
  return { ...vault, crossedOff: shuffleDeck(vault.dial.filter(r => !inCode.has(r))).slice(0, COMBINATION_SMUDGE_RANKS) };
}

export const clueRules = (state: Pick<CombinationState, 'deadlockActive' | 'codeBookActive'>): ClueRules => ({
  deadlock: state.deadlockActive,
  codeBook: state.codeBookActive,
});

const INITIAL_STATE: CombinationState = {
  phase: 'guessing',
  vaults: [],
  poolLeft: COMBINATION_GUESS_POOL,
  poolSize: COMBINATION_GUESS_POOL,
  codeBookActive: false,
  deadlockActive: false,
  professorActive: false,
  smudgePowderActive: false,
};

// Out of guesses, unless the Professor's free first guess is still waiting on an untouched vault
const isOver = (vaults: CombinationVault[], poolLeft: number, professorActive: boolean) =>
  vaults.every(v => v.cracked) ||
  (poolLeft === 0 && !(professorActive && vaults.some(v => !v.cracked && v.guesses.length === 0)));

const openVault = (state: CombinationState, vaultId: number): CombinationVault | null => {
  const vault = state.vaults.find(v => v.id === vaultId);
  return state.phase === 'guessing' && vault && !vault.cracked ? vault : null;
};

export const useCombinationStore = create<CombinationState & CombinationActions>((set, get) => ({
  ...INITIAL_STATE,

  initGame: (activeCrewIds = [], selectedPerkIds = []) => {
    const owns = (id: string) => useInventoryStore.getState().items.some(e => e.itemId === id && e.quantity > 0);
    const usePerk = (id: string) => {
      const active = selectedPerkIds.includes(id) && owns(id);
      if (active) useInventoryStore.getState().removeItem(id);
      return active;
    };
    const codeBookActive = usePerk('code-book');
    const smudgePowderActive = usePerk('smudge-powder');
    const vaults = buildVaults();
    const poolSize = COMBINATION_GUESS_POOL - (modifierActive('short-budget') ? SHORT_BUDGET_POOL_CUT : 0);
    set({
      ...INITIAL_STATE,
      vaults: smudgePowderActive ? vaults.map(smudged) : vaults,
      poolLeft: poolSize,
      poolSize,
      codeBookActive,
      smudgePowderActive,
      deadlockActive: activeCrewIds.includes('deadlock'),
      professorActive: activeCrewIds.includes('professor'),
    });
  },

  submitGuess: (vaultId, ranks) => {
    const state = get();
    const vault = openVault(state, vaultId);
    if (!vault || ranks.length !== vault.code.length || ranks.some(r => !vault.dial.includes(r))) return false;
    // The Professor's first guess on each vault is on the house
    const free = state.professorActive && vault.guesses.length === 0;
    if (!free && state.poolLeft === 0) return false;
    const clues = clueGuess(ranks, vault.code.map(c => c.card.rank), clueRules(state));
    const cracked = clues.every(c => c.mark === 'exact');
    const vaults = state.vaults.map(v => (v.id === vaultId ? { ...v, guesses: [...v.guesses, { ranks, clues, free }], cracked } : v));
    const poolLeft = free ? state.poolLeft : state.poolLeft - 1;
    set({
      vaults,
      poolLeft,
      phase: isOver(vaults, poolLeft, state.professorActive) ? 'done' : 'guessing',
    });
    return true;
  },

  walkAway: () => {
    if (get().phase === 'guessing') set({ phase: 'done' });
  },
}));
