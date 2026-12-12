import { create } from 'zustand';
import {
  TRIPWIRES_CLEAR_POINTS_PER_SECOND,
  TRIPWIRES_TIME_MS,
} from '../constants/museumBalance';
import { createDeck, shuffleDeck } from '../data/deck';
import { Card } from '../types/card';
import { TripwireCard, TripwiresActions, TripwiresState } from '../types/tripwires';
import {
  BASE_ROW_START,
  chainPointsFor,
  isUncovered,
  playableSlots,
  TRIPWIRES_SLOTS,
} from '../utils/tripwiresRules';
import { useInventoryStore } from './inventoryStore';
import { modifierActive } from './jobStore';
import { SHORT_FUSE_DRAW_CUT } from '../constants/modifierBalance';

let instanceCounter = 0;
const toInstance = (card: Card): TripwireCard => ({ instanceId: `tw-${++instanceCounter}`, card });

const INITIAL_STATE: TripwiresState = {
  phase: 'idle',
  tableau: new Array(TRIPWIRES_SLOTS).fill(null),
  faceUp: new Array(TRIPWIRES_SLOTS).fill(false),
  stock: [],
  discard: [],
  cleared: 0,
  chain: 0,
  chainPoints: 0,
  clearPoints: 0,
  startTime: null,
  endTime: null,
  timeBonusMs: 0,
  bypassActive: false,
  bonusCutActive: false,
  laceyActive: false,
  knucklesActive: false,
};

const isActive = (phase: TripwiresState['phase']) => phase === 'idle' || phase === 'playing';

export function tripwiresRemainingMs(
  state: Pick<TripwiresState, 'startTime' | 'timeBonusMs'>,
  now: number,
): number {
  const total = TRIPWIRES_TIME_MS + state.timeBonusMs;
  if (state.startTime === null) return total;
  return Math.max(0, total - (now - state.startTime));
}

// A card turns face up once nothing covers it
const revealUncovered = (tableau: TripwiresState['tableau'], faceUp: boolean[]) =>
  faceUp.map((up, slot) => up || isUncovered(tableau, slot));

// Breaking a chain banks its bonus
const bankChain = (state: Pick<TripwiresState, 'chain' | 'chainPoints'>) => ({
  chainPoints: state.chainPoints + chainPointsFor(state.chain),
  chain: 0,
});

function dealTripwires(knucklesActive: boolean) {
  const deck = shuffleDeck(createDeck()).map(toInstance);
  const tableau = deck.slice(0, TRIPWIRES_SLOTS);
  // Knuckles has seen the grid plans: every card starts face up
  const faceUp = tableau.map((_, slot) => knucklesActive || slot >= BASE_ROW_START);
  return {
    tableau,
    faceUp,
    discard: [deck[TRIPWIRES_SLOTS]],
    stock: deck.slice(TRIPWIRES_SLOTS + 1, modifierActive('short-fuse') ? -SHORT_FUSE_DRAW_CUT : undefined),
  };
}

export const useTripwiresStore = create<TripwiresState & TripwiresActions>((set, get) => {
  // Every card cleared, or nothing left to turn and nothing to clear: the act is over
  const settle = () => {
    const state = get();
    if (!isActive(state.phase)) return;
    const now = Date.now();
    if (state.tableau.every(c => c === null)) {
      const secondsLeft = Math.floor(tripwiresRemainingMs(state, now) / 1000);
      set({ ...bankChain(state), phase: 'done', endTime: now, clearPoints: secondsLeft * TRIPWIRES_CLEAR_POINTS_PER_SECOND });
    } else if (state.stock.length === 0 && playableSlots(state).length === 0) {
      set({ ...bankChain(state), phase: 'done', endTime: now });
    }
  };

  // The clock starts on the first card cleared or turned
  const startClock = () => ({ phase: 'playing' as const, startTime: get().startTime ?? Date.now() });

  return {
    ...INITIAL_STATE,

    initGame: (activeCrewIds = [], selectedPerkIds = []) => {
      const owns = (id: string) => useInventoryStore.getState().items.some(e => e.itemId === id && e.quantity > 0);
      const selected = (id: string) => selectedPerkIds.includes(id) && owns(id);
      const bypassActive = selected('bypass-loop');
      if (bypassActive) useInventoryStore.getState().removeItem('bypass-loop');
      const knucklesActive = activeCrewIds.includes('knuckles');
      set({
        ...INITIAL_STATE,
        ...dealTripwires(knucklesActive),
        bypassActive,
        bonusCutActive: selected('bonus-cut'),
        laceyActive: activeCrewIds.includes('lacey'),
        knucklesActive,
      });
    },

    redeal: () => {
      const state = get();
      if (state.phase !== 'idle') return false;
      set(dealTripwires(state.knucklesActive));
      return true;
    },

    clearCard: slot => {
      const state = get();
      if (!isActive(state.phase) || !playableSlots(state).includes(slot)) return false;
      const card = state.tableau[slot]!;
      const tableau = state.tableau.map((c, i) => (i === slot ? null : c));
      set({
        ...startClock(),
        tableau,
        faceUp: revealUncovered(tableau, state.faceUp),
        discard: [...state.discard, card],
        cleared: state.cleared + 1,
        chain: state.chain + 1,
      });
      settle();
      return true;
    },

    drawCard: () => {
      const state = get();
      if (!isActive(state.phase) || state.stock.length === 0) return false;
      const [next, ...stock] = state.stock;
      set({ ...startClock(), ...bankChain(state), stock, discard: [...state.discard, next] });
      settle();
      return true;
    },

    timeoutGame: () => {
      const state = get();
      if (!isActive(state.phase)) return;
      const endTime = state.startTime !== null ? state.startTime + TRIPWIRES_TIME_MS + state.timeBonusMs : Date.now();
      set({ ...bankChain(state), phase: 'timeout', endTime });
    },
  };
});
