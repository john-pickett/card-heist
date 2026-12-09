import { create } from 'zustand';
import { DEEP_POCKETS_MIN_CLICKS, TUMBLER_SAFES } from '../constants/casinoBalance';
import { createDeck, shuffleDeck } from '../data/deck';
import { Card } from '../types/card';
import { SafeStatus, TumblerCard, TumblerSafe, TumblersActions, TumblersState } from '../types/tumblers';
import { callResult, hiLoValue } from '../utils/tumblerRules';
import { useInventoryStore } from './inventoryStore';
import { gearActive } from './hideoutStore';
import { modifierActive } from './jobStore';
import { TRIMMED_DECK_REMOVED_RANKS } from '../constants/modifierBalance';

let instanceCounter = 0;
const toInstance = (card: Card): TumblerCard => ({ instanceId: `tb-${++instanceCounter}`, card });

const INITIAL_STATE: TumblersState = {
  phase: 'calling',
  deck: [],
  current: null,
  safes: [],
  seen: [],
  lastFlip: null,
  burned: null,
  calls: 0,
  rightCalls: 0,
  tiesPush: false,
  featherTouchActive: false,
  deepPocketsActive: false,
  deadlockActive: false,
  whisperLeft: false,
  secondEarActive: false,
  hint: null,
};

const allClosed = (safes: TumblerSafe[]) => safes.every(s => s.status !== 'open');

export const useTumblersStore = create<TumblersState & TumblersActions>((set, get) => ({
  ...INITIAL_STATE,

  initGame: (activeCrewIds = [], selectedPerkIds = []) => {
    const owns = (id: string) => useInventoryStore.getState().items.some(e => e.itemId === id && e.quantity > 0);
    const usePerk = (id: string) => {
      const active = selectedPerkIds.includes(id) && owns(id);
      if (active) useInventoryStore.getState().removeItem(id);
      return active;
    };
    const deadlockActive = activeCrewIds.includes('deadlock');
    // Deadlock already pushes ties, so Feather Touch would be wasted
    const featherTouchActive = !deadlockActive && usePerk('feather-touch');
    const deepPocketsActive = usePerk('deep-pockets');
    const trimmed = modifierActive('trimmed-deck');
    const [first, ...deck] = shuffleDeck(createDeck().filter(c => !trimmed || !TRIMMED_DECK_REMOVED_RANKS.includes(c.rank))).map(toInstance);
    set({
      ...INITIAL_STATE,
      deck,
      current: first,
      seen: [first],
      safes: TUMBLER_SAFES.map((s, id) => ({ id, name: s.name, ladder: s.ladder, clicks: 0, status: 'open' })),
      tiesPush: deadlockActive || featherTouchActive,
      featherTouchActive,
      deepPocketsActive,
      deadlockActive,
      whisperLeft: activeCrewIds.includes('whisper'),
      secondEarActive: activeCrewIds.includes('whisper') && gearActive('second-ear', activeCrewIds),
    });
  },

  // The next card is called against the face-up one and lands on the chosen safe's dial
  callSafe: (safeId, call) => {
    const state = get();
    const safe = state.safes.find(s => s.id === safeId);
    if (state.phase !== 'calling' || !state.current || !safe || safe.status !== 'open' || state.deck.length === 0) return;
    const [card, ...deck] = state.deck;
    const result = callResult(state.current.card, card.card, call);
    const pushed = result === 'tie' && state.tiesPush;
    const saved = result !== 'right' && !pushed && state.whisperLeft;
    const clicks = result === 'right' ? safe.clicks + 1 : safe.clicks;
    const status: SafeStatus =
      result === 'right' ? (clicks === safe.ladder.length ? 'cracked' : 'open')
        : pushed || saved ? 'open'
          : 'jammed';
    const safes = state.safes.map(s => (s.id === safeId ? { ...s, clicks, status } : s));
    set({
      deck,
      current: card,
      safes,
      seen: [...state.seen, card],
      lastFlip: { safeId, call, card, result, saved },
      burned: null,
      hint: null,
      whisperLeft: (state.whisperLeft && !saved) || (status === 'cracked' && state.secondEarActive),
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
    const deepPockets = state.deepPocketsActive && safe.clicks >= DEEP_POCKETS_MIN_CLICKS;
    const clicks = deepPockets ? Math.min(safe.ladder.length, safe.clicks + 1) : safe.clicks;
    const safes = state.safes.map(s => (s.id === safeId ? { ...s, clicks, status: 'banked' as const } : s));
    set({ safes, phase: allClosed(safes) ? 'done' : 'calling' });
  },

  activateStethoscope: () => {
    const { phase, deck, hint } = get();
    if (phase !== 'calling' || deck.length === 0 || hint !== null) return false;
    set({ hint: hiLoValue(deck[0].card) >= 8 ? 'high' : 'low' });
    return true;
  },

  // The bag that jammed is gone; the safe starts again from its first tumbler
  unjamSafe: safeId => {
    const { phase, safes } = get();
    const safe = safes.find(s => s.id === safeId);
    if (phase !== 'calling' || !safe || safe.status !== 'jammed') return false;
    set({ safes: safes.map(s => (s.id === safeId ? { ...s, clicks: 0, status: 'open' as const } : s)) });
    return true;
  },

  // Turns the next card face up without a call, so it becomes the card to call against
  burnCard: () => {
    const state = get();
    if (state.phase !== 'calling' || state.deck.length === 0) return false;
    const [card, ...deck] = state.deck;
    set({
      deck,
      current: card,
      seen: [...state.seen, card],
      burned: card,
      lastFlip: null,
      hint: null,
      phase: deck.length === 0 ? 'done' : 'calling',
    });
    return true;
  },
}));
