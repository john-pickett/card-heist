import { create } from 'zustand';
import { TUMBLER_SAFES } from '../constants/casinoBalance';
import { createDeck, shuffleDeck } from '../data/deck';
import { Card } from '../types/card';
import { SafeStatus, TumblerCard, TumblerSafe, TumblersActions, TumblersState } from '../types/tumblers';
import { callResult } from '../utils/tumblerRules';

let instanceCounter = 0;
const toInstance = (card: Card): TumblerCard => ({ instanceId: `tb-${++instanceCounter}`, card });

const INITIAL_STATE: TumblersState = {
  phase: 'calling',
  deck: [],
  current: null,
  safes: [],
  seen: [],
  lastFlip: null,
  calls: 0,
  rightCalls: 0,
};

const allClosed = (safes: TumblerSafe[]) => safes.every(s => s.status !== 'open');

export const useTumblersStore = create<TumblersState & TumblersActions>((set, get) => ({
  ...INITIAL_STATE,

  initGame: () => {
    const [first, ...deck] = shuffleDeck(createDeck()).map(toInstance);
    set({
      ...INITIAL_STATE,
      deck,
      current: first,
      seen: [first],
      safes: TUMBLER_SAFES.map((s, id) => ({ id, name: s.name, ladder: s.ladder, clicks: 0, status: 'open' })),
    });
  },

  // The next card is called against the face-up one and lands on the chosen safe's dial
  callSafe: (safeId, call) => {
    const state = get();
    const safe = state.safes.find(s => s.id === safeId);
    if (state.phase !== 'calling' || !state.current || !safe || safe.status !== 'open' || state.deck.length === 0) return;
    const [card, ...deck] = state.deck;
    const result = callResult(state.current.card, card.card, call);
    const clicks = result === 'right' ? safe.clicks + 1 : safe.clicks;
    const status: SafeStatus = result === 'right' ? (clicks === safe.ladder.length ? 'cracked' : 'open') : 'jammed';
    const safes = state.safes.map(s => (s.id === safeId ? { ...s, clicks, status } : s));
    set({
      deck,
      current: card,
      safes,
      seen: [...state.seen, card],
      lastFlip: { safeId, call, card, result },
      calls: state.calls + 1,
      rightCalls: state.rightCalls + (result === 'right' ? 1 : 0),
      phase: allClosed(safes) || deck.length === 0 ? 'done' : 'calling',
    });
  },

  // Banking an untouched safe walks away from it empty-handed
  bankSafe: safeId => {
    const state = get();
    const safe = state.safes.find(s => s.id === safeId);
    if (state.phase !== 'calling' || !safe || safe.status !== 'open') return;
    const safes = state.safes.map(s => (s.id === safeId ? { ...s, status: 'banked' as const } : s));
    set({ safes, phase: allClosed(safes) ? 'done' : 'calling' });
  },
}));
