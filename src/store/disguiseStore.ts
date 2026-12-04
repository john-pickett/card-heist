import { create } from 'zustand';
import { DISGUISE_GRID_SIZE, DISGUISE_TIME_MS } from '../constants/casinoBalance';
import { createDeck, shuffleDeck } from '../data/deck';
import { Card } from '../types/card';
import { DisguiseActions, DisguiseCard, DisguiseState } from '../types/disguise';
import { scoreGrid } from '../utils/disguiseRules';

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
  lines: [],
  score: 0,
};

const isActive = (phase: DisguiseState['phase']) => phase === 'idle' || phase === 'playing';

export function disguiseRemainingMs(state: Pick<DisguiseState, 'startTime'>, now: number): number {
  if (state.startTime === null) return DISGUISE_TIME_MS;
  return Math.max(0, DISGUISE_TIME_MS - (now - state.startTime));
}

export const useDisguiseStore = create<DisguiseState & DisguiseActions>((set, get) => ({
  ...INITIAL_STATE,

  // Only the 25 cards that will be dealt are drawn
  initGame: () => {
    const [current, ...deck] = shuffleDeck(createDeck()).slice(0, CELLS).map(toInstance);
    set({ ...INITIAL_STATE, grid: new Array(CELLS).fill(null), deck, current });
  },

  // The clock starts with the first placement
  placeCard: cell => {
    const state = get();
    if (!isActive(state.phase) || !state.current || cell < 0 || cell >= CELLS || state.grid[cell] !== null) return;
    const now = Date.now();
    const grid = state.grid.map((c, i) => (i === cell ? state.current : c));
    const [next = null, ...deck] = state.deck;
    const full = next === null;
    // Lines score as they fill, so the running total is always on show
    const lines = scoreGrid(grid.map(c => c?.card ?? null));
    set({
      grid,
      deck,
      current: next,
      startTime: state.startTime ?? now,
      lines,
      score: lines.reduce((sum, l) => sum + l.points, 0),
      phase: full ? 'done' : 'playing',
      ...(full ? { endTime: now } : {}),
    });
  },

  timeoutGame: () => {
    const { phase, startTime } = get();
    if (!isActive(phase)) return;
    set({ phase: 'timeout', endTime: startTime !== null ? startTime + DISGUISE_TIME_MS : Date.now() });
  },
}));
