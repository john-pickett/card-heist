import { create } from 'zustand';
import {
  SHOWROOM_ALARM_LIMIT,
  SHOWROOM_KNUCKLES_KNOWN,
  SHOWROOM_LUCKY_FLIP_CHANCE,
  SHOWROOM_PAIRS,
  SHOWROOM_TIME_MS,
} from '../constants/jewelryBalance';
import { createDeck, shuffleDeck } from '../data/deck';
import { Card, Rank } from '../types/card';
import { ShowroomActions, ShowroomCard, ShowroomState } from '../types/showroom';
import { NOTEBOOK_EXTRA_CARDS, POCKET_MIRROR_MS } from '../constants/gearBalance';
import { gearActive } from './hideoutStore';
import { useInventoryStore } from './inventoryStore';
import { modifierActive } from './jobStore';
import { HAIR_TRIGGER_ALARM_START } from '../constants/modifierBalance';

let instanceCounter = 0;

function buildCards(): ShowroomCard[] {
  const deck = shuffleDeck(createDeck());
  const ranks: Rank[] = [];
  for (const card of deck) {
    if (!ranks.includes(card.rank)) ranks.push(card.rank);
    if (ranks.length === SHOWROOM_PAIRS) break;
  }
  const picked: Card[] = ranks.flatMap(rank => deck.filter(c => c.rank === rank).slice(0, 2));
  return shuffleDeck(picked).map(card => ({ instanceId: `sr-${++instanceCounter}`, card, matched: false, known: false }));
}

const INITIAL_STATE: ShowroomState = {
  phase: 'idle',
  cards: [],
  flipped: [],
  mismatch: false,
  mismatches: 0,
  alarm: 0,
  totalFlips: 0,
  startTime: null,
  endTime: null,
  timeBonusMs: 0,
  revealUntilMs: null,
  bonusCutActive: false,
  penlightActive: false,
  magpieActive: false,
  mirrorReady: false,
  seen: [],
};

// A blind second flip sometimes finds the match. Only cards nobody has seen yet can trade places
function luckyFlip(cards: ShowroomCard[], seen: string[], firstId: string, secondId: string): ShowroomCard[] {
  const first = cards.find(c => c.instanceId === firstId)!;
  const second = cards.find(c => c.instanceId === secondId)!;
  const twin = cards.find(c => c.card.rank === first.card.rank && c.instanceId !== firstId)!;
  if (twin === second || seen.includes(second.instanceId) || seen.includes(twin.instanceId)) return cards;
  if (Math.random() >= SHOWROOM_LUCKY_FLIP_CHANCE) return cards;
  return cards.map(c => (c === second ? { ...c, card: twin.card } : c === twin ? { ...c, card: second.card } : c));
}

const seenAtDeal = (cards: ShowroomCard[], all: boolean): string[] => cards.filter(c => all || c.known).map(c => c.instanceId);

function dealShowroom(knownCount: number) {
  const cards = buildCards();
  if (knownCount === 0) return cards;
  // One card from each of several different pairs: information, not free matches
  const knownRanks = new Set<Rank>();
  return cards.map(c => {
    if (knownRanks.size < knownCount && !knownRanks.has(c.card.rank)) {
      knownRanks.add(c.card.rank);
      return { ...c, known: true };
    }
    return c;
  });
}

const isActive = (phase: ShowroomState['phase']) => phase === 'idle' || phase === 'playing';

export const useShowroomStore = create<ShowroomState & ShowroomActions>((set, get) => ({
  ...INITIAL_STATE,

  initGame: (activeCrewIds = [], selectedPerkIds = []) => {
    const owns = (id: string) => useInventoryStore.getState().items.some(e => e.itemId === id && e.quantity > 0);
    const selected = (id: string) => selectedPerkIds.includes(id) && owns(id);
    const knuckles = activeCrewIds.includes('knuckles');
    const known = knuckles ? SHOWROOM_KNUCKLES_KNOWN + (gearActive('field-notebook', activeCrewIds) ? NOTEBOOK_EXTRA_CARDS : 0) : 0;
    const cards = dealShowroom(known);
    const penlight = selected('penlight');
    if (penlight) useInventoryStore.getState().removeItem('penlight');
    set({
      ...INITIAL_STATE,
      cards,
      alarm: modifierActive('hair-trigger') ? HAIR_TRIGGER_ALARM_START : 0,
      bonusCutActive: selected('bonus-cut'),
      penlightActive: penlight,
      magpieActive: activeCrewIds.includes('magpie'),
      mirrorReady: activeCrewIds.includes('magpie') && gearActive('pocket-mirror', activeCrewIds),
      seen: seenAtDeal(cards, penlight || activeCrewIds.includes('magpie')),
    });
  },

  redeal: () => {
    const state = get();
    if (state.phase !== 'idle') return false;
    const cards = dealShowroom(state.cards.filter(c => c.known).length);
    set({ cards, seen: seenAtDeal(cards, state.penlightActive || state.magpieActive) });
    return true;
  },

  flipCard: (instanceId) => {
    const state = get();
    if (!isActive(state.phase)) return;
    const flipped = state.mismatch ? [] : state.flipped;
    const target = state.cards.find(c => c.instanceId === instanceId);
    if (!target || target.matched || flipped.includes(instanceId) || flipped.length >= 2) return;

    const now = Date.now();
    const startTime = state.startTime ?? now;
    const nowFlipped = [...flipped, instanceId];
    const base = { startTime, phase: 'playing' as const, totalFlips: state.totalFlips + 1, mismatch: false, seen: [...new Set([...state.seen, instanceId])] };

    if (nowFlipped.length < 2) {
      set({ ...base, flipped: nowFlipped });
      return;
    }

    const dealt = luckyFlip(state.cards, state.seen, nowFlipped[0], instanceId);
    const [first, second] = nowFlipped.map(id => dealt.find(c => c.instanceId === id)!);
    if (first.card.rank === second.card.rank) {
      const cards = dealt.map(c => (nowFlipped.includes(c.instanceId) ? { ...c, matched: true } : c));
      const allMatched = cards.every(c => c.matched);
      set({
        ...base,
        cards,
        flipped: [],
        ...(allMatched ? { phase: 'done' as const, endTime: now } : {}),
      });
      return;
    }

    const alarm = state.alarm + 1;
    const tripped = alarm >= SHOWROOM_ALARM_LIMIT;
    set({
      ...base,
      flipped: nowFlipped,
      mismatch: true,
      mismatches: state.mismatches + 1,
      alarm,
      ...(tripped ? { phase: 'tripped' as const, endTime: now } : {}),
    });
  },

  clearMismatch: () => {
    if (!get().mismatch) return;
    set({ flipped: [], mismatch: false });
  },

  timeoutGame: () => {
    const { startTime, timeBonusMs, phase } = get();
    if (!isActive(phase)) return;
    set({ phase: 'timeout', endTime: startTime ? startTime + SHOWROOM_TIME_MS + timeBonusMs : Date.now() });
  },

  activatePocketMirror: () => {
    const { phase, revealUntilMs, mirrorReady } = get();
    if (!mirrorReady || !isActive(phase)) return false;
    const now = Date.now();
    if (revealUntilMs !== null && now < revealUntilMs) return false;
    set({ revealUntilMs: now + POCKET_MIRROR_MS, mirrorReady: false, seen: seenAtDeal(get().cards, true) });
    return true;
  },
}));

export function showroomRemainingMs(state: Pick<ShowroomState, 'startTime' | 'timeBonusMs'>, now: number): number {
  const total = SHOWROOM_TIME_MS + state.timeBonusMs;
  if (state.startTime === null) return total;
  return Math.max(0, total - (now - state.startTime));
}
