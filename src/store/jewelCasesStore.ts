import { create } from 'zustand';
import { DEADLOCK_PAYS_AS, JEWEL_CASE_COUNT, JEWEL_HAND_SIZE, JEWEL_TRIPS_DEAL_CHANCE } from '../constants/jewelryBalance';
import { createDeck, shuffleDeck } from '../data/deck';
import { JewelCard, JewelCase, JewelCasesActions, JewelCasesState } from '../types/jewelCases';
import { evaluateHand, isNearMiss, jewelHandGold } from '../utils/pokerHands';
import { useCrewStore } from './crewStore';
import { gearActive } from './hideoutStore';
import { useInventoryStore } from './inventoryStore';
import { modifierActive } from './jobStore';

let instanceCounter = 0;

function emptyCase(draws: number): JewelCase {
  return { hand: [], held: [], drawsLeft: draws, result: null, nearMissPaid: false, gold: 0 };
}

function firstMatching(deck: JewelCard[], count: number): JewelCard[] | null {
  for (const { card } of deck) {
    const matching = deck.filter(c => c.card.rank === card.rank);
    if (matching.length >= count) return matching.slice(0, count);
  }
  return null;
}

// Deals a hand holding at least a pair, often three of a kind, then fills it from the top of the deck
// The matched cards are the first of their rank, so the rest is reshuffled or the others would sit too deep to draw
function dealCase(deck: JewelCard[]): { cards: JewelCard[]; rest: JewelCard[] } {
  const wantsTrips = Math.random() < JEWEL_TRIPS_DEAL_CHANCE;
  const matched = (wantsTrips ? firstMatching(deck, 3) : null) ?? firstMatching(deck, 2) ?? [];
  const others = deck.filter(c => !matched.includes(c));
  const fillers = JEWEL_HAND_SIZE - matched.length;
  return { cards: shuffleDeck([...matched, ...others.slice(0, fillers)]), rest: shuffleDeck(others.slice(fillers)) };
}

export function scoreCase(hand: JewelCard[], pasteSwap: boolean, deadlock: boolean, appraiser = false): Pick<JewelCase, 'result' | 'nearMissPaid' | 'gold'> {
  const cards = hand.map(c => c.card);
  const result = evaluateHand(cards, pasteSwap);
  const nearMissPaid = deadlock && result === 'nothing' && isNearMiss(cards, pasteSwap);
  return { result, nearMissPaid, gold: jewelHandGold(nearMissPaid ? DEADLOCK_PAYS_AS : result, appraiser) };
}

const INITIAL_STATE: JewelCasesState = {
  phase: 'holding',
  deck: [],
  cases: [],
  caseIndex: 0,
  pasteSwapActive: false,
  secondDrawActive: false,
  deadlockActive: false,
  appraiserActive: false,
  trayReady: false,
};

export const useJewelCasesStore = create<JewelCasesState & JewelCasesActions>((set, get) => ({
  ...INITIAL_STATE,

  initGame: (selectedPerkIds = []) => {
    const owns = (id: string) => useInventoryStore.getState().items.some(e => e.itemId === id && e.quantity > 0);
    const usePerk = (id: string) => {
      const active = selectedPerkIds.includes(id) && owns(id);
      if (active) useInventoryStore.getState().removeItem(id);
      return active;
    };
    const crew = useCrewStore.getState().activeHeistCrew;
    const pasteSwapActive = usePerk('paste-swap');
    const secondDrawActive = usePerk('second-draw');
    const shuffled = shuffleDeck(createDeck()).map(card => ({ instanceId: `jc-${++instanceCounter}`, card }));
    const { cards, rest } = dealCase(shuffled);
    const cases = Array.from({ length: JEWEL_CASE_COUNT }, () => emptyCase(secondDrawActive ? 2 : 1));
    cases[0] = { ...cases[0], hand: cards, held: cards.map(() => false) };
    set({
      ...INITIAL_STATE,
      deck: rest,
      cases,
      pasteSwapActive,
      secondDrawActive,
      deadlockActive: crew.includes('deadlock'),
      appraiserActive: modifierActive('the-appraiser'),
      trayReady: crew.includes('morrow') && gearActive('velvet-tray', crew),
    });
  },

  activateVelvetTray: () => {
    const { phase, cases, caseIndex, trayReady } = get();
    if (phase !== 'revealed' || !trayReady) return false;
    const current = cases[caseIndex];
    const reopened: JewelCase = { ...current, held: current.hand.map(() => false), drawsLeft: 1, result: null, nearMissPaid: false, gold: 0 };
    set({ cases: cases.map((c, i) => (i === caseIndex ? reopened : c)), phase: 'holding', trayReady: false });
    return true;
  },

  toggleHold: (cardIndex) => {
    const { phase, cases, caseIndex } = get();
    if (phase !== 'holding') return;
    const current = cases[caseIndex];
    if (cardIndex < 0 || cardIndex >= current.hand.length) return;
    const held = current.held.map((h, i) => (i === cardIndex ? !h : h));
    set({ cases: cases.map((c, i) => (i === caseIndex ? { ...c, held } : c)) });
  },

  draw: () => {
    const { phase, cases, caseIndex, deck, pasteSwapActive, deadlockActive, appraiserActive } = get();
    if (phase !== 'holding') return;
    const current = cases[caseIndex];
    let remaining = deck;
    const hand = current.hand.map((card, i) => {
      if (current.held[i]) return card;
      const [next, ...rest] = remaining;
      remaining = rest;
      return next;
    });
    const drawsLeft = current.drawsLeft - 1;

    if (drawsLeft > 0) {
      const updated = { ...current, hand, held: hand.map(() => false), drawsLeft };
      set({ cases: cases.map((c, i) => (i === caseIndex ? updated : c)), deck: remaining });
      return;
    }

    const resolved: JewelCase = { ...current, hand, drawsLeft, ...scoreCase(hand, pasteSwapActive, deadlockActive, appraiserActive) };
    set({ cases: cases.map((c, i) => (i === caseIndex ? resolved : c)), deck: remaining, phase: 'revealed' });
  },

  nextCase: () => {
    const { phase, cases, caseIndex, deck } = get();
    if (phase !== 'revealed') return;
    const nextIndex = caseIndex + 1;
    if (nextIndex >= cases.length) {
      set({ phase: 'done' });
      return;
    }
    const { cards, rest } = dealCase(deck);
    const nextCases = cases.map((c, i) => (i === nextIndex ? { ...c, hand: cards, held: cards.map(() => false) } : c));
    set({ cases: nextCases, caseIndex: nextIndex, deck: rest, phase: 'holding' });
  },
}));
