import { create } from 'zustand';
import {
  TRIPWIRES_CLEAR_POINTS_PER_SECOND,
  TRIPWIRES_FALSE_ALARM_MS,
  TRIPWIRES_TIME_FREEZE_MS,
  TRIPWIRES_TIME_MS,
} from '../constants/museumBalance';
import { createDeck, shuffleDeck } from '../data/deck';
import { Card } from '../types/card';
import { TripwireCard, TripwiresActions, TripwiresState } from '../types/tripwires';
import {
  BASE_ROW_START,
  chainPointsFor,
  isUncovered,
  peakSlots,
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
  freezeUntilMs: null,
  heldCard: null,
  bypassActive: false,
  bonusCutActive: false,
  laceyActive: false,
  knucklesActive: false,
};

const isActive = (phase: TripwiresState['phase']) => phase === 'idle' || phase === 'playing';

export function tripwiresRemainingMs(
  state: Pick<TripwiresState, 'startTime' | 'timeBonusMs' | 'freezeUntilMs'>,
  now: number,
): number {
  const total = TRIPWIRES_TIME_MS + state.timeBonusMs;
  if (state.startTime === null) return total;
  let effectiveNow = now;
  if (state.freezeUntilMs !== null) {
    effectiveNow = now < state.freezeUntilMs ? state.freezeUntilMs - TRIPWIRES_TIME_FREEZE_MS : now - TRIPWIRES_TIME_FREEZE_MS;
  }
  return Math.max(0, total - (effectiveNow - state.startTime));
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
    } else if (state.stock.length === 0 && !state.heldCard && playableSlots(state).length === 0) {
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

    activateFalseAlarm: () => {
      if (!isActive(get().phase)) return false;
      set({ timeBonusMs: get().timeBonusMs + TRIPWIRES_FALSE_ALARM_MS });
      return true;
    },

    activateTimeFreeze: () => {
      const { phase, freezeUntilMs } = get();
      if (phase !== 'playing' || freezeUntilMs !== null) return false;
      set({ freezeUntilMs: Date.now() + TRIPWIRES_TIME_FREEZE_MS });
      return true;
    },

    endTimeFreeze: () => {
      const { startTime, freezeUntilMs } = get();
      if (freezeUntilMs === null) return;
      set({ freezeUntilMs: null, startTime: startTime !== null ? startTime + TRIPWIRES_TIME_FREEZE_MS : null });
    },

    // Clear any uncovered card without a match. The discard and the chain stay as they are
    activateWireCutters: slot => {
      const state = get();
      if (!isActive(state.phase) || !isUncovered(state.tableau, slot)) return false;
      const tableau = state.tableau.map((c, i) => (i === slot ? null : c));
      set({ tableau, faceUp: revealUncovered(tableau, state.faceUp), cleared: state.cleared + 1 });
      settle();
      return true;
    },

    activateThermalGoggles: peak => {
      const state = get();
      const slots = peakSlots(peak);
      if (!isActive(state.phase) || peak < 0 || peak > 2 || slots.every(s => state.faceUp[s] || state.tableau[s] === null)) return false;
      set({ faceUp: state.faceUp.map((up, slot) => up || slots.includes(slot)) });
      return true;
    },

    // Set the top discard aside; the one under it is back in play
    activateSpareKey: () => {
      const state = get();
      if (!isActive(state.phase) || state.heldCard || state.discard.length < 2) return false;
      set({ heldCard: state.discard[state.discard.length - 1], discard: state.discard.slice(0, -1) });
      settle();
      return true;
    },

    // Bring the held card back on top; like a draw, it starts a new chain
    returnSpareKey: () => {
      const state = get();
      if (!isActive(state.phase) || !state.heldCard) return false;
      set({ ...bankChain(state), discard: [...state.discard, state.heldCard], heldCard: null });
      settle();
      return true;
    },
  };
});
