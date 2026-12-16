import { create } from 'zustand';
import { TUMBLER_LUCKY_CALL_CHANCE, TUMBLER_SAFES } from '../constants/casinoBalance';
import { createDeck, shuffleDeck } from '../data/deck';
import { Card } from '../types/card';
import { SafeStatus, TumblerCall, TumblerCard, TumblerSafe, TumblersActions, TumblersState } from '../types/tumblers';
import { callResult } from '../utils/tumblerRules';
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
  calls: 0,
  rightCalls: 0,
  tiesPush: false,
  featherTouchActive: false,
  sparePickActive: false,
  sparePickReady: false,
  deadlockActive: false,
  whisperLeft: false,
  secondEarActive: false,
};

// A call about to jam a safe sometimes finds a right card instead, swapped up from deeper in the shoe
function luckyDeck(deck: TumblerCard[], current: Card, call: TumblerCall, tiesPush: boolean): TumblerCard[] {
  const result = callResult(current, deck[0].card, call);
  if (result === 'right' || (result === 'tie' && tiesPush)) return deck;
  const right = deck.findIndex(c => callResult(current, c.card, call) === 'right');
  if (right === -1 || Math.random() >= TUMBLER_LUCKY_CALL_CHANCE) return deck;
  const lucky = [...deck];
  [lucky[0], lucky[right]] = [lucky[right], lucky[0]];
  return lucky;
}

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
    const sparePickActive = usePerk('spare-pick');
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
      sparePickActive,
      sparePickReady: sparePickActive,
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
    const [card, ...deck] = luckyDeck(state.deck, state.current.card, call, state.tiesPush);
    const result = callResult(state.current.card, card.card, call);
    const pushed = result === 'tie' && state.tiesPush;
    const saved = result !== 'right' && !pushed && state.whisperLeft;
    const jams = result !== 'right' && !pushed && !saved;
    // Spare Pick: the first jam reopens the safe from its first tumbler; the bag it held is gone
    const picked = jams && state.sparePickReady;
    const clicks = result === 'right' ? safe.clicks + 1 : picked ? 0 : safe.clicks;
    const status: SafeStatus =
      result === 'right' ? (clicks === safe.ladder.length ? 'cracked' : 'open')
        : jams && !picked ? 'jammed'
          : 'open';
    const safes = state.safes.map(s => (s.id === safeId ? { ...s, clicks, status } : s));
    set({
      deck,
      current: card,
      safes,
      seen: [...state.seen, card],
      lastFlip: { safeId, call, card, result, saved, picked },
      sparePickReady: state.sparePickReady && !picked,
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
    const safes = state.safes.map(s => (s.id === safeId ? { ...s, status: 'banked' as const } : s));
    set({ safes, phase: allClosed(safes) ? 'done' : 'calling' });
  },
}));
