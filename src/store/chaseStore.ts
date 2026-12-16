import { create } from 'zustand';
import {
  CHASE_HAND_SIZE,
  CHASE_MIN_HIGH_CARDS,
  CHASE_POLICE_HAND_SIZE,
  CHASE_TRICKS_PER_ROUTE,
  CHASE_TRICKS_TO_CATCH,
  CHASE_TRICKS_TO_ESCAPE,
} from '../constants/casinoBalance';
import { createDeck, shuffleDeck, shuffleUntil } from '../data/deck';
import { Card, Suit } from '../types/card';
import { ChaseActions, ChaseCard, ChaseSide, ChaseState, ChaseTrick } from '../types/chase';
import { followerWins, legalPlays, policeChoice, rankValue, trumpForTrick } from '../utils/chaseRules';
import { useInventoryStore } from './inventoryStore';
import { gearActive } from './hideoutStore';
import { modifierActive } from './jobStore';
import { ROADBLOCK_EXTRA_POLICE_CARDS } from '../constants/modifierBalance';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

let instanceCounter = 0;
const toInstance = (card: Card): ChaseCard => ({ instanceId: `ch-${++instanceCounter}`, card });

const JACK = 11;

// The player's hand comes off the top and holds plenty of high cards
const luckyDeal = (): Card[] =>
  shuffleUntil(
    createDeck(),
    deck => deck.slice(0, CHASE_HAND_SIZE).filter(c => rankValue(c) >= JACK).length >= CHASE_MIN_HIGH_CARDS,
  );

const openTrick = (leader: ChaseSide): ChaseTrick => ({ leader, playerCard: null, policeCard: null, winner: null });

type RouteClock = Pick<ChaseState, 'route' | 'trickNumber'> & { routeDelay?: number };

// The trick number the route goes by, after any Scanner Radio hold
export const routeTrick = (state: RouteClock): number => state.trickNumber - (state.routeDelay ?? 0);

export const currentTrump = (state: RouteClock): Suit => trumpForTrick(state.route, routeTrick(state));

// The trump after the current stretch, or null on the last one
export const nextTrump = (state: RouteClock): Suit | null => {
  const next = stretchOf(routeTrick(state)) + 1;
  return next < state.route.length ? state.route[next] : null;
};

// True when the current trick is the last before the route changes
export const routeChangesNext = (state: RouteClock): boolean =>
  nextTrump(state) !== null && stretchOf(routeTrick(state) + 1) !== stretchOf(routeTrick(state));

export const ledCard = (trick: ChaseTrick): Card | null =>
  (trick.leader === 'player' ? trick.playerCard : trick.policeCard)?.card ?? null;

const stretchOf = (trickNumber: number) => Math.floor((trickNumber - 1) / CHASE_TRICKS_PER_ROUTE);

function trickWinner(trick: ChaseTrick, trump: Suit): ChaseSide {
  const lead = trick.leader === 'player' ? trick.playerCard! : trick.policeCard!;
  const follow = trick.leader === 'player' ? trick.policeCard! : trick.playerCard!;
  const follower: ChaseSide = trick.leader === 'player' ? 'police' : 'player';
  return followerWins(lead.card, follow.card, trump) ? follower : trick.leader;
}

// Fingers: holding no trump when a route starts, your lowest card is swapped for a hidden trump
function fingersSwap(hand: ChaseCard[], hidden: ChaseCard[], trump: Suit): { playerHand: ChaseCard[]; hidden: ChaseCard[] } {
  const trumpCard = hidden.find(c => c.card.suit === trump);
  if (hand.length === 0 || !trumpCard || hand.some(c => c.card.suit === trump)) return { playerHand: hand, hidden };
  const low = [...hand].sort((a, b) => rankValue(a.card) - rankValue(b.card))[0];
  return {
    playerHand: hand.map(c => (c === low ? trumpCard : c)),
    hidden: hidden.map(c => (c === trumpCard ? low : c)),
  };
}

const INITIAL_STATE: ChaseState = {
  phase: 'police_turn',
  playerHand: [],
  policeHand: [],
  hidden: [],
  route: [...SUITS],
  trickNumber: 1,
  trick: openTrick('police'),
  played: [],
  playerTricks: 0,
  policeTricks: 0,
  trumpWins: 0,
  playerVoids: [],
  nitroActive: false,
  headStartActive: false,
  fingersActive: false,
  wheelsActive: false,
  radioReady: false,
  routeDelay: 0,
};

export const useChaseStore = create<ChaseState & ChaseActions>((set, get) => {
  // Once both cards are down, the trick waits on the table until collectTrick
  const afterPlay = (trick: ChaseTrick, nextTurn: 'player_turn' | 'police_turn') => {
    if (trick.playerCard && trick.policeCard) {
      set({ trick: { ...trick, winner: trickWinner(trick, currentTrump(get())) }, phase: 'trick_complete' });
    } else {
      set({ trick, phase: nextTurn });
    }
  };

  return {
    ...INITIAL_STATE,

    initGame: (activeCrewIds = [], selectedPerkIds = []) => {
      const owns = (id: string) => useInventoryStore.getState().items.some(e => e.itemId === id && e.quantity > 0);
      const usePerk = (id: string) => {
        const active = selectedPerkIds.includes(id) && owns(id);
        if (active) useInventoryStore.getState().removeItem(id);
        return active;
      };
      const nitroActive = usePerk('nitro');
      const headStartActive = usePerk('head-start');
      const fingersActive = activeCrewIds.includes('fingers');
      const deck = luckyDeal().map(toInstance);
      const route = shuffleDeck(SUITS);
      const policeHandSize = CHASE_POLICE_HAND_SIZE + (modifierActive('roadblock') ? ROADBLOCK_EXTRA_POLICE_CARDS : 0);
      let playerHand = deck.slice(0, CHASE_HAND_SIZE);
      let hidden = deck.slice(CHASE_HAND_SIZE + policeHandSize);
      if (fingersActive) ({ playerHand, hidden } = fingersSwap(playerHand, hidden, route[0]));
      set({
        ...INITIAL_STATE,
        playerHand,
        policeHand: deck.slice(CHASE_HAND_SIZE, CHASE_HAND_SIZE + policeHandSize),
        hidden,
        route,
        playerTricks: headStartActive ? 1 : 0,
        nitroActive,
        headStartActive,
        fingersActive,
        wheelsActive: activeCrewIds.includes('wheels'),
        radioReady: activeCrewIds.includes('wheels') && gearActive('scanner-radio', activeCrewIds),
      });
    },

    playCard: instanceId => {
      const state = get();
      if (state.phase !== 'player_turn') return;
      const led = ledCard(state.trick);
      const card = legalPlays(state.playerHand, led).find(c => c.instanceId === instanceId);
      if (!card) return;
      const showsVoid = led !== null && card.card.suit !== led.suit && !state.playerVoids.includes(led.suit);
      set({
        playerHand: state.playerHand.filter(c => c.instanceId !== instanceId),
        playerVoids: showsVoid ? [...state.playerVoids, led.suit] : state.playerVoids,
      });
      afterPlay({ ...state.trick, playerCard: card }, 'police_turn');
    },

    runPoliceTurn: () => {
      const state = get();
      if (state.phase !== 'police_turn') return;
      const choice = policeChoice({
        hand: state.policeHand,
        led: ledCard(state.trick),
        trump: currentTrump(state),
        played: state.played.map(c => c.card),
        playerVoids: state.playerVoids,
      });
      set({ policeHand: state.policeHand.filter(c => c.instanceId !== choice.instanceId) });
      afterPlay({ ...state.trick, policeCard: choice }, 'player_turn');
    },

    collectTrick: () => {
      const state = get();
      const { trick } = state;
      if (state.phase !== 'trick_complete' || !trick.winner || !trick.playerCard || !trick.policeCard) return;
      const playerWon = trick.winner === 'player';
      const trumpWin = playerWon && trick.playerCard.card.suit === currentTrump(state);
      const playerTricks = state.playerTricks + (playerWon ? (trumpWin && state.nitroActive ? 2 : 1) : 0);
      const policeTricks = state.policeTricks + (playerWon ? 0 : 1);
      const outOfCards = state.playerHand.length === 0 || state.policeHand.length === 0;
      const phase =
        playerTricks >= CHASE_TRICKS_TO_ESCAPE
          ? 'won'
          : policeTricks >= CHASE_TRICKS_TO_CATCH || outOfCards
            ? 'lost'
            : playerWon
              ? 'player_turn'
              : 'police_turn';
      const trickNumber = state.trickNumber + 1;
      const routeChanges = stretchOf(trickNumber - state.routeDelay) !== stretchOf(routeTrick(state));
      const swapped = state.fingersActive && routeChanges
        ? fingersSwap(state.playerHand, state.hidden, trumpForTrick(state.route, trickNumber - state.routeDelay))
        : { playerHand: state.playerHand, hidden: state.hidden };
      set({
        phase,
        ...swapped,
        played: [...state.played, trick.playerCard, trick.policeCard],
        playerTricks,
        policeTricks,
        trumpWins: state.trumpWins + (trumpWin ? 1 : 0),
        trickNumber,
        trick: openTrick(trick.winner),
      });
    },

    // Wheels' Scanner Radio: the current suit holds for one more trick
    activateScannerRadio: () => {
      const state = get();
      if (!state.radioReady || state.phase === 'won' || state.phase === 'lost' || !routeChangesNext(state)) return false;
      set({ routeDelay: state.routeDelay + 1, radioReady: false });
      return true;
    },
  };
});
