import { create } from 'zustand';
import {
  DISGUISE_FALSE_ALARM_MS,
  DISGUISE_GRID_SIZE,
  DISGUISE_KNUCKLES_PREVIEW,
  DISGUISE_PASS_SCORE,
  DISGUISE_REHEARSAL_CARDS,
  DISGUISE_TIME_FREEZE_MS,
  DISGUISE_TIME_MS,
} from '../constants/casinoBalance';
import { createDeck, shuffleDeck } from '../data/deck';
import { Card } from '../types/card';
import { DisguiseActions, DisguiseCard, DisguiseLineRef, DisguiseState } from '../types/disguise';
import { scoreGrid } from '../utils/disguiseRules';
import { NOTEBOOK_EXTRA_CARDS } from '../constants/gearBalance';
import { gearActive } from './hideoutStore';
import { useInventoryStore } from './inventoryStore';
import { modifierActive } from './jobStore';
import { SHARP_EYES_PASS_RAISE } from '../constants/modifierBalance';

const CELLS = DISGUISE_GRID_SIZE * DISGUISE_GRID_SIZE;

let instanceCounter = 0;
const toInstance = (card: Card): DisguiseCard => ({ instanceId: `dg-${++instanceCounter}`, card });

const INITIAL_STATE: DisguiseState = {
  phase: 'idle',
  grid: new Array(CELLS).fill(null),
  deck: [],
  current: null,
  startTime: null,
  endTime: null,
  timeBonusMs: 0,
  freezeUntilMs: null,
  lines: [],
  score: 0,
  passScore: DISGUISE_PASS_SCORE,
  bonusCutActive: false,
  lanyardPending: false,
  lanyard: null,
  rehearsalLeft: 0,
  knucklesActive: false,
  knucklesPreview: 0,
  velvetActive: false,
  gloveReady: false,
};

const isActive = (phase: DisguiseState['phase']) => phase === 'idle' || phase === 'playing';

export function disguiseRemainingMs(
  state: Pick<DisguiseState, 'startTime' | 'timeBonusMs' | 'freezeUntilMs'>,
  now: number,
): number {
  const total = DISGUISE_TIME_MS + state.timeBonusMs;
  if (state.startTime === null) return total;
  let effectiveNow = now;
  if (state.freezeUntilMs !== null) {
    effectiveNow = now < state.freezeUntilMs ? state.freezeUntilMs - DISGUISE_TIME_FREEZE_MS : now - DISGUISE_TIME_FREEZE_MS;
  }
  return Math.max(0, total - (effectiveNow - state.startTime));
}

function scored(grid: DisguiseState['grid'], lanyard: DisguiseLineRef | null) {
  const lines = scoreGrid(grid.map(c => c?.card ?? null), lanyard);
  return { lines, score: lines.reduce((sum, l) => sum + l.points, 0) };
}

export const useDisguiseStore = create<DisguiseState & DisguiseActions>((set, get) => ({
  ...INITIAL_STATE,

  initGame: (activeCrewIds = [], selectedPerkIds = []) => {
    const owns = (id: string) => useInventoryStore.getState().items.some(e => e.itemId === id && e.quantity > 0);
    const selected = (id: string) => selectedPerkIds.includes(id) && owns(id);
    const lanyard = selected('vip-lanyard');
    if (lanyard) useInventoryStore.getState().removeItem('vip-lanyard');
    const [current, ...deck] = shuffleDeck(createDeck()).map(toInstance);
    set({
      ...INITIAL_STATE,
      grid: new Array(CELLS).fill(null),
      deck,
      current,
      passScore: DISGUISE_PASS_SCORE + (modifierActive('sharp-eyes') ? SHARP_EYES_PASS_RAISE : 0),
      bonusCutActive: selected('bonus-cut'),
      lanyardPending: lanyard,
      knucklesActive: activeCrewIds.includes('knuckles'),
      knucklesPreview: activeCrewIds.includes('knuckles')
        ? DISGUISE_KNUCKLES_PREVIEW + (gearActive('field-notebook', activeCrewIds) ? NOTEBOOK_EXTRA_CARDS : 0)
        : 0,
      velvetActive: activeCrewIds.includes('velvet'),
      gloveReady: activeCrewIds.includes('velvet') && gearActive('sleight-glove', activeCrewIds),
    });
  },

  redeal: () => {
    const state = get();
    if (state.phase !== 'idle' || state.grid.some(c => c !== null)) return false;
    const [current, ...deck] = shuffleDeck(createDeck()).map(toInstance);
    set({ current, deck });
    return true;
  },

  chooseLanyardLine: line => {
    if (!get().lanyardPending || get().phase !== 'idle') return;
    set({ lanyardPending: false, lanyard: { kind: line.kind, index: line.index } });
  },

  // The clock starts with the first placement
  placeCard: cell => {
    const state = get();
    if (!isActive(state.phase) || state.lanyardPending || !state.current || cell < 0 || cell >= CELLS || state.grid[cell] !== null) return;
    const now = Date.now();
    const grid = state.grid.map((c, i) => (i === cell ? state.current : c));
    const full = grid.every(c => c !== null);
    const [next = null, ...deck] = state.deck;
    set({
      grid,
      deck: full ? state.deck : deck,
      current: full ? null : next,
      startTime: state.startTime ?? now,
      rehearsalLeft: Math.max(0, state.rehearsalLeft - 1),
      // Lines score as they fill, so the running total is always on show
      ...scored(grid, state.lanyard),
      phase: full ? 'done' : 'playing',
      ...(full ? { endTime: now } : {}),
    });
  },

  timeoutGame: () => {
    const { phase, startTime, timeBonusMs } = get();
    if (!isActive(phase)) return;
    set({ phase: 'timeout', endTime: startTime !== null ? startTime + DISGUISE_TIME_MS + timeBonusMs : Date.now() });
  },

  activateFalseAlarm: () => {
    if (!isActive(get().phase)) return false;
    set({ timeBonusMs: get().timeBonusMs + DISGUISE_FALSE_ALARM_MS });
    return true;
  },

  activateTimeFreeze: () => {
    const { phase, freezeUntilMs } = get();
    if (phase !== 'playing' || freezeUntilMs !== null) return false;
    set({ freezeUntilMs: Date.now() + DISGUISE_TIME_FREEZE_MS });
    return true;
  },

  endTimeFreeze: () => {
    const { startTime, freezeUntilMs } = get();
    if (freezeUntilMs === null) return;
    set({ freezeUntilMs: null, startTime: startTime !== null ? startTime + DISGUISE_TIME_FREEZE_MS : null });
  },

  // The dealt card goes back in the shoe's discard and the next one comes up
  activateSecondLook: () => {
    const { phase, current, deck, rehearsalLeft } = get();
    if (!isActive(phase) || !current || deck.length === 0) return false;
    const [next, ...rest] = deck;
    set({ current: next, deck: rest, rehearsalLeft: Math.max(0, rehearsalLeft - 1) });
    return true;
  },

  // Velvet's Sleight Glove: the next card goes to the bottom of the shoe
  activateSleightGlove: () => {
    const { phase, deck, gloveReady } = get();
    if (!gloveReady || !isActive(phase) || deck.length < 2) return false;
    const [next, ...rest] = deck;
    set({ deck: [...rest, next], gloveReady: false });
    return true;
  },

  activateRehearsal: () => {
    const { phase, rehearsalLeft, deck } = get();
    if (!isActive(phase) || rehearsalLeft > 0 || deck.length === 0) return false;
    set({ rehearsalLeft: Math.min(DISGUISE_REHEARSAL_CARDS, deck.length) });
    return true;
  },

  // Forged Papers: two placed cards trade cells
  swapCells: (a, b) => {
    const { phase, grid, lanyard } = get();
    if (!isActive(phase) || a === b || !grid[a] || !grid[b]) return false;
    const swapped = grid.map((c, i) => (i === a ? grid[b] : i === b ? grid[a] : c));
    set({ grid: swapped, ...scored(swapped, lanyard) });
    return true;
  },
}));
