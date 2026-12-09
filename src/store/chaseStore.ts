import { create } from 'zustand';
import {
  CHASE_HAND_SIZE,
  CHASE_POLICE_HAND_SIZE,
  CHASE_SCANNER_CARDS,
  CHASE_TRICKS_PER_ROUTE,
  CHASE_TRICKS_TO_CATCH,
  CHASE_TRICKS_TO_ESCAPE,
} from '../constants/casinoBalance';
import { createDeck, shuffleDeck } from '../data/deck';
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

// Cards Fake Plates could replay the lost trick with
export function fakePlatesOptions(state: Pick<ChaseState, 'phase' | 'trick' | 'playerHand'>): ChaseCard[] {
  const { phase, trick, playerHand } = state;
  if (phase !== 'trick_complete' || trick.winner !== 'police' || !trick.playerCard) return [];
  const hand = [...playerHand, trick.playerCard];
  const led = trick.leader === 'police' ? trick.policeCard?.card ?? null : null;
  return legalPlays(hand, led).filter(c => c.instanceId !== trick.playerCard!.instanceId);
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
  fingersActive: false,
  wheelsActive: false,
  radioReady: false,
  routeDelay: 0,
  scannedIds: [],
  smokeBombArmed: false,
  lastTrickSmoked: false,
  replayBannedId: null,
};

const inPlay = (phase: ChaseState['phase']) => phase === 'player_turn' || phase === 'police_turn';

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
      const nitroActive = selectedPerkIds.includes('nitro') && owns('nitro');
      if (nitroActive) useInventoryStore.getState().removeItem('nitro');
      const fingersActive = activeCrewIds.includes('fingers');
      const deck = shuffleDeck(createDeck()).map(toInstance);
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
        nitroActive,
        fingersActive,
        wheelsActive: activeCrewIds.includes('wheels'),
        radioReady: activeCrewIds.includes('wheels') && gearActive('scanner-radio', activeCrewIds),
      });
    },

    playCard: instanceId => {
      const state = get();
      if (state.phase !== 'player_turn' || instanceId === state.replayBannedId) return;
      const led = ledCard(state.trick);
      const card = legalPlays(state.playerHand, led).find(c => c.instanceId === instanceId);
      if (!card) return;
      const showsVoid = led !== null && card.card.suit !== led.suit && !state.playerVoids.includes(led.suit);
      set({
        playerHand: state.playerHand.filter(c => c.instanceId !== instanceId),
        playerVoids: showsVoid ? [...state.playerVoids, led.suit] : state.playerVoids,
        replayBannedId: null,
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
      const smoked = !playerWon && state.smokeBombArmed;
      const playerTricks = state.playerTricks + (playerWon ? (trumpWin && state.nitroActive ? 2 : 1) : 0);
      const policeTricks = state.policeTricks + (playerWon || smoked ? 0 : 1);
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
        smokeBombArmed: state.smokeBombArmed && !smoked,
        lastTrickSmoked: smoked,
      });
    },

    activateScanner: () => {
      const { phase, policeHand, scannedIds } = get();
      const unseen = policeHand.filter(c => !scannedIds.includes(c.instanceId));
      if (phase === 'won' || phase === 'lost' || unseen.length === 0) return false;
      const picked = shuffleDeck(unseen).slice(0, CHASE_SCANNER_CARDS).map(c => c.instanceId);
      set({ scannedIds: [...scannedIds, ...picked] });
      return true;
    },

    // The chosen suit trades places with whatever was due next on the route
    activateShortcut: suit => {
      const state = get();
      const next = stretchOf(routeTrick(state)) + 1;
      if (state.phase === 'won' || state.phase === 'lost' || next >= state.route.length) return false;
      const at = state.route.indexOf(suit);
      if (at < next) return false;
      const route = [...state.route];
      [route[next], route[at]] = [route[at], route[next]];
      set({ route });
      return true;
    },

    // Rewind a lost trick: your card goes back to your hand and you must play another
    activateFakePlates: () => {
      const state = get();
      if (fakePlatesOptions(state).length === 0) return false;
      const { trick } = state;
      const playerCard = trick.playerCard!;
      const policeLed = trick.leader === 'police';
      set({
        playerHand: [...state.playerHand, playerCard],
        policeHand: policeLed ? state.policeHand : [...state.policeHand, trick.policeCard!],
        trick: policeLed ? { ...trick, playerCard: null, winner: null } : openTrick('player'),
        phase: 'player_turn',
        replayBannedId: playerCard.instanceId,
      });
      return true;
    },

    activateFalseTrail: () => {
      const { phase, policeTricks } = get();
      if (!inPlay(phase) || policeTricks === 0) return false;
      set({ policeTricks: policeTricks - 1 });
      return true;
    },

    activateSmokeBomb: () => {
      const { phase, smokeBombArmed } = get();
      if (!inPlay(phase) || smokeBombArmed) return false;
      set({ smokeBombArmed: true });
      return true;
    },

    // Wheels' Scanner Radio: the current suit holds for one more trick
    activateScannerRadio: () => {
      const state = get();
      if (!state.radioReady || state.phase === 'won' || state.phase === 'lost' || !routeChangesNext(state)) return false;
      set({ routeDelay: state.routeDelay + 1, radioReady: false });
      return true;
    },

    activateExMachina: () => {
      const { phase, playerTricks } = get();
      if (!inPlay(phase)) return false;
      const next = playerTricks + 1;
      set({ playerTricks: next, ...(next >= CHASE_TRICKS_TO_ESCAPE ? { phase: 'won' as const } : {}) });
      return true;
    },
  };
});
