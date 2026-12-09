import { create } from 'zustand';
import {
  ROOFTOP_ALERT_THRESHOLD,
  ROOFTOP_FIRE_ESCAPE_MAX_DRAW,
  ROOFTOP_EXIT_POSITION,
  ROOFTOP_HAND_SIZE,
  ROOFTOP_PLAYER_START,
  ROOFTOP_POLICE_START,
} from '../constants/jewelryBalance';
import { createDeck, shuffleDeck } from '../data/deck';
import { Card, Suit } from '../types/card';
import { RooftopActions, RooftopCard, RooftopState } from '../types/rooftop';
import { useCrewStore } from './crewStore';
import { gearActive } from './hideoutStore';
import { modifierActive } from './jobStore';
import { SPOTTER_HAND_CUT } from '../constants/modifierBalance';
import { useInventoryStore } from './inventoryStore';

let instanceCounter = 0;
const toInstance = (card: Card): RooftopCard => ({ instanceId: `rr-${++instanceCounter}`, card });

export function canPlayOn(card: Card, top: Card, activeSuit: Suit): boolean {
  return card.rank === '8' || card.suit === activeSuit || card.rank === top.rank;
}

export function mostHeldSuit(hand: RooftopCard[], fallback: Suit): Suit {
  const counts = new Map<Suit, number>();
  for (const c of hand) if (c.card.rank !== '8') counts.set(c.card.suit, (counts.get(c.card.suit) ?? 0) + 1);
  let best = fallback;
  let bestCount = 0;
  for (const [suit, count] of counts) {
    if (count > bestCount) {
      best = suit;
      bestCount = count;
    }
  }
  return best;
}

// Refill from the discard pile (keeping its top card) when the deck runs dry
function drawFrom(deck: RooftopCard[], discard: RooftopCard[], pick?: (c: RooftopCard) => boolean) {
  let pool = deck;
  let pile = discard;
  if (pool.length === 0 && pile.length > 1) {
    pool = shuffleDeck(pile.slice(0, -1));
    pile = pile.slice(-1);
  }
  if (pool.length === 0) return { card: null, deck: pool, discard: pile };
  const idx = pick ? Math.max(0, pool.findIndex(pick)) : 0;
  const card = pool[idx];
  return { card, deck: [...pool.slice(0, idx), ...pool.slice(idx + 1)], discard: pile };
}

const INITIAL_STATE: RooftopState = {
  phase: 'player_turn',
  deck: [],
  discard: [],
  activeSuit: 'spades',
  playerHand: [],
  policeHand: [],
  playerPosition: ROOFTOP_PLAYER_START,
  policePosition: ROOFTOP_POLICE_START,
  alertLevel: 0,
  alertMoves: 0,
  cardsPlayed: 0,
  cardsDrawn: 0,
  eightsPlayed: 0,
  turnsPlayed: 0,
  policeSkipTurns: 0,
  lastPoliceAction: null,
  spiderActive: false,
  grappleReady: false,
  markedDeckActive: false,
  markedChoice: null,
  fingersActive: false,
  parkourActive: false,
};

export const useRooftopStore = create<RooftopState & RooftopActions>((set, get) => {
  const top = () => get().discard[get().discard.length - 1].card;

  // Shared by single plays and Parkour pairs
  const finishDraw = (card: RooftopCard | null, deck: RooftopCard[], discard: RooftopCard[]) => {
    const state = get();
    const raised = state.alertLevel + 1;
    const alertMove = raised >= ROOFTOP_ALERT_THRESHOLD;
    const policePosition = alertMove ? state.policePosition - 1 : state.policePosition;
    const caught = policePosition <= state.playerPosition;
    set({
      deck,
      discard,
      playerHand: card ? [...state.playerHand, card] : state.playerHand,
      cardsDrawn: state.cardsDrawn + (card ? 1 : 0),
      turnsPlayed: state.turnsPlayed + 1,
      alertLevel: alertMove ? 0 : raised,
      alertMoves: state.alertMoves + (alertMove ? 1 : 0),
      policePosition: caught ? state.playerPosition : policePosition,
      lastPoliceAction: alertMove ? 'The noise draws the police closer.' : null,
      phase: caught ? 'lost' : 'police_turn',
    });
  };

  const finishPlayerPlay = (played: RooftopCard[], chosenSuit: Suit | undefined, steps: number) => {
    const state = get();
    const ids = played.map(c => c.instanceId);
    const last = played[played.length - 1].card;
    const playerHand = state.playerHand.filter(c => !ids.includes(c.instanceId));
    const playerPosition = Math.max(ROOFTOP_EXIT_POSITION, state.playerPosition - steps);
    const escaped = playerPosition <= ROOFTOP_EXIT_POSITION || playerHand.length === 0;
    set({
      playerHand,
      discard: [...state.discard, ...played],
      activeSuit: last.rank === '8' ? chosenSuit ?? last.suit : last.suit,
      playerPosition,
      cardsPlayed: state.cardsPlayed + played.length,
      eightsPlayed: state.eightsPlayed + played.filter(c => c.card.rank === '8').length,
      turnsPlayed: state.turnsPlayed + 1,
      phase: escaped ? 'won' : 'police_turn',
    });
  };

  return {
    ...INITIAL_STATE,

    initGame: (selectedPerkIds = []) => {
      const owns = (id: string) => useInventoryStore.getState().items.some(e => e.itemId === id && e.quantity > 0);
      const parkourActive = selectedPerkIds.includes('parkour') && owns('parkour');
      if (parkourActive) useInventoryStore.getState().removeItem('parkour');
      const crew = useCrewStore.getState().activeHeistCrew;
      let deck = shuffleDeck(createDeck()).map(toInstance);
      const handSize = ROOFTOP_HAND_SIZE - (modifierActive('spotter') ? SPOTTER_HAND_CUT : 0);
      const playerHand = deck.slice(0, handSize);
      const policeHand = deck.slice(handSize, handSize + ROOFTOP_HAND_SIZE);
      deck = deck.slice(handSize + ROOFTOP_HAND_SIZE);
      // Never open on a wild 8
      const startIdx = deck.findIndex(c => c.card.rank !== '8');
      const starter = deck[startIdx];
      deck = [...deck.slice(0, startIdx), ...deck.slice(startIdx + 1)];
      set({
        ...INITIAL_STATE,
        deck,
        discard: [starter],
        activeSuit: starter.card.suit,
        playerHand,
        policeHand,
        spiderActive: crew.includes('spider'),
        grappleReady: crew.includes('spider') && gearActive('grappling-line', crew),
        fingersActive: crew.includes('fingers'),
        markedDeckActive: crew.includes('fingers') && gearActive('marked-deck', crew),
        parkourActive,
      });
    },

    playCard: (instanceId, chosenSuit) => {
      const state = get();
      if (state.phase !== 'player_turn') return;
      const card = state.playerHand.find(c => c.instanceId === instanceId);
      if (!card || !canPlayOn(card.card, top(), state.activeSuit)) return;
      const rankMatchOnly = card.card.rank !== '8' && card.card.rank === top().rank && card.card.suit !== state.activeSuit;
      const suitMatchOnly = card.card.rank !== '8' && card.card.suit === state.activeSuit && card.card.rank !== top().rank;
      const grapple = state.grappleReady && suitMatchOnly;
      if (grapple) set({ grappleReady: false });
      finishPlayerPlay([card], chosenSuit, (state.spiderActive && rankMatchOnly) || grapple ? 2 : 1);
    },

    playPair: (firstId, secondId, chosenSuit) => {
      const state = get();
      if (state.phase !== 'player_turn' || !state.parkourActive || firstId === secondId) return;
      const first = state.playerHand.find(c => c.instanceId === firstId);
      const second = state.playerHand.find(c => c.instanceId === secondId);
      if (!first || !second || first.card.rank !== second.card.rank) return;
      if (!canPlayOn(first.card, top(), state.activeSuit)) return;
      finishPlayerPlay([first, second], chosenSuit, 2);
    },

    drawCard: () => {
      const state = get();
      if (state.phase !== 'player_turn') return;
      const pick = state.fingersActive ? (c: RooftopCard) => canPlayOn(c.card, top(), state.activeSuit) : undefined;
      const { card, deck, discard } = drawFrom(state.deck, state.discard, pick);
      if (card && state.markedDeckActive) {
        const second = drawFrom(deck, discard, pick);
        if (second.card) {
          set({ deck: second.deck, discard: second.discard, markedChoice: [card, second.card], phase: 'marked_pick' });
          return;
        }
      }
      finishDraw(card, deck, discard);
    },

    // Marked Deck: keep one of the two drawn cards; the other goes to the bottom of the deck
    keepMarkedCard: instanceId => {
      const state = get();
      if (state.phase !== 'marked_pick' || !state.markedChoice) return;
      const kept = state.markedChoice.find(c => c.instanceId === instanceId);
      if (!kept) return;
      const other = state.markedChoice.filter(c => c !== kept);
      set({ markedChoice: null });
      finishDraw(kept, [...state.deck, ...other], state.discard);
    },


    runPoliceTurn: () => {
      const state = get();
      if (state.phase !== 'police_turn') return;
      if (state.policeSkipTurns > 0) {
        set({ policeSkipTurns: state.policeSkipTurns - 1, lastPoliceAction: 'The police lost your trail.', phase: 'player_turn' });
        return;
      }
      const playable = state.policeHand.filter(c => canPlayOn(c.card, top(), state.activeSuit));
      if (playable.length === 0) {
        const { card, deck, discard } = drawFrom(state.deck, state.discard);
        set({
          deck,
          discard,
          policeHand: card ? [...state.policeHand, card] : state.policeHand,
          lastPoliceAction: 'The police lose a step searching the alley.',
          phase: 'player_turn',
        });
        return;
      }
      const nonEights = playable.filter(c => c.card.rank !== '8');
      const preferredSuit = mostHeldSuit(state.policeHand, state.activeSuit);
      const choice =
        nonEights.find(c => c.card.suit === preferredSuit) ?? nonEights[0] ?? playable[0];
      const remaining = state.policeHand.filter(c => c.instanceId !== choice.instanceId);
      const policePosition = state.policePosition - 1;
      const caught = policePosition <= state.playerPosition;
      set({
        policeHand: remaining,
        discard: [...state.discard, choice],
        activeSuit: choice.card.rank === '8' ? mostHeldSuit(remaining, choice.card.suit) : choice.card.suit,
        policePosition: caught ? state.playerPosition : policePosition,
        lastPoliceAction: caught ? "The police cut you off. They've caught you!" : 'The police close in across the rooftops.',
        phase: caught ? 'lost' : 'player_turn',
      });
      if (!caught && remaining.length === 0) {
        const refill = drawFrom(get().deck, get().discard);
        if (refill.card) set({ deck: refill.deck, discard: refill.discard, policeHand: [refill.card] });
      }
    },

    activateFalseTrail: () => {
      if (get().phase !== 'player_turn') return false;
      set({ policePosition: Math.min(ROOFTOP_POLICE_START, get().policePosition + 1) });
      return true;
    },

    activateSmokeBomb: () => {
      if (get().phase !== 'player_turn') return false;
      set({ policeSkipTurns: get().policeSkipTurns + 1 });
      return true;
    },

    activateExMachina: () => {
      const { phase, playerPosition } = get();
      if (phase !== 'player_turn') return false;
      const next = Math.max(ROOFTOP_EXIT_POSITION, playerPosition - 1);
      set({ playerPosition: next, ...(next <= ROOFTOP_EXIT_POSITION ? { phase: 'won' as const } : {}) });
      return true;
    },

    activateWildCard: () => {
      if (get().phase !== 'player_turn') return false;
      const eight = toInstance({ rank: '8', suit: get().activeSuit, id: `8-${get().activeSuit}-wild` });
      set({ playerHand: [...get().playerHand, eight] });
      return true;
    },

    // Quietly draw until a card can be played; the turn stays yours
    activateFireEscape: () => {
      const state = get();
      if (state.phase !== 'player_turn') return false;
      let { deck, discard } = state;
      const drawn: RooftopCard[] = [];
      for (let i = 0; i < ROOFTOP_FIRE_ESCAPE_MAX_DRAW; i++) {
        const result = drawFrom(deck, discard);
        deck = result.deck;
        discard = result.discard;
        if (!result.card) break;
        drawn.push(result.card);
        if (canPlayOn(result.card.card, top(), state.activeSuit)) break;
      }
      set({ deck, discard, playerHand: [...state.playerHand, ...drawn], cardsDrawn: state.cardsDrawn + drawn.length });
      return true;
    },

    activateBananaPeel: () => {
      const state = get();
      if (state.phase !== 'player_turn') return false;
      set({
        policePosition: Math.min(ROOFTOP_POLICE_START, state.policePosition + 1),
        policeSkipTurns: state.policeSkipTurns + 1,
      });
      return true;
    },
  };
});
