import { create } from 'zustand';
import {
  DEADLOCK_PAYS_AS,
  JEWEL_CASE_COUNT,
  JEWEL_CLOSE_CALL_DEAL_CHANCE,
  JEWEL_DRAW_TRIES,
  JEWEL_HAND_SIZE,
  JEWEL_TRIPS_DEAL_CHANCE,
} from '../constants/jewelryBalance';
import { createDeck, shuffleDeck, shuffleUntil } from '../data/deck';
import { JewelCard, JewelCase, JewelCasesActions, JewelCasesState, PokerHand } from '../types/jewelCases';
import { evaluateHand, handRankIndex, isNearMiss, jewelHandGold } from '../utils/pokerHands';
import { useCrewStore } from './crewStore';
import { gearActive } from './hideoutStore';
import { useInventoryStore } from './inventoryStore';
import { modifierActive } from './jobStore';

let instanceCounter = 0;

function emptyCase(draws: number): JewelCase {
  return { hand: [], held: [], drawsLeft: draws, result: null, nearMissPaid: false, gold: 0 };
}

const atLeast = (hand: PokerHand) => (deck: JewelCard[]) =>
  handRankIndex(evaluateHand(deck.slice(0, JEWEL_HAND_SIZE).map(c => c.card))) >= handRankIndex(hand);

const oneCardShort = (deck: JewelCard[]) => {
  const cards = deck.slice(0, JEWEL_HAND_SIZE).map(c => c.card);
  return evaluateHand(cards) === 'nothing' && isNearMiss(cards);
};

// Every case opens with something to build on: three of a kind, one card short of a straight or flush, or a pair
function dealCase(deck: JewelCard[]): { cards: JewelCard[]; rest: JewelCard[] } {
  const roll = Math.random();
  const opening =
    roll < JEWEL_TRIPS_DEAL_CHANCE ? atLeast('three-kind')
      : roll < JEWEL_TRIPS_DEAL_CHANCE + JEWEL_CLOSE_CALL_DEAL_CHANCE ? oneCardShort
        : atLeast('pair');
  const dealt = shuffleUntil(deck, opening);
  return { cards: dealt.slice(0, JEWEL_HAND_SIZE), rest: dealt.slice(JEWEL_HAND_SIZE) };
}

// Swaps every unheld card for the next one off the deck
function drawInto({ hand, held }: JewelCase, deck: JewelCard[]): { hand: JewelCard[]; deck: JewelCard[] } {
  let next = 0;
  return { hand: hand.map((card, i) => (held[i] ? card : deck[next++])), deck: deck.slice(next) };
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
    const first = drawInto(current, deck);
    const drawsLeft = current.drawsLeft - 1;

    if (drawsLeft > 0) {
      const updated = { ...current, hand: first.hand, held: first.hand.map(() => false), drawsLeft };
      set({ cases: cases.map((c, i) => (i === caseIndex ? updated : c)), deck: first.deck });
      return;
    }

    const score = (hand: JewelCard[]) => scoreCase(hand, pasteSwapActive, deadlockActive, appraiserActive);
    // The draw is tried a few times and the best hand stays; only then do the cards turn over
    let { hand, deck: remaining } = first;
    for (let i = 1; i < JEWEL_DRAW_TRIES; i++) {
      const again = drawInto(current, shuffleDeck(deck));
      if (score(again.hand).gold > score(hand).gold) ({ hand, deck: remaining } = again);
    }
    const resolved: JewelCase = { ...current, hand, drawsLeft, ...score(hand) };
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
