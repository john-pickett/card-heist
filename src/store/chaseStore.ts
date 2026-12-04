import { create } from 'zustand';
import { CHASE_HAND_SIZE, CHASE_POLICE_HAND_SIZE, CHASE_TRICKS_TO_CATCH, CHASE_TRICKS_TO_ESCAPE } from '../constants/casinoBalance';
import { createDeck, shuffleDeck } from '../data/deck';
import { Card, Suit } from '../types/card';
import { ChaseActions, ChaseCard, ChaseSide, ChaseState, ChaseTrick } from '../types/chase';
import { followerWins, legalPlays, policeChoice, trumpForTrick } from '../utils/chaseRules';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

let instanceCounter = 0;
const toInstance = (card: Card): ChaseCard => ({ instanceId: `ch-${++instanceCounter}`, card });

const openTrick = (leader: ChaseSide): ChaseTrick => ({ leader, playerCard: null, policeCard: null, winner: null });

export const currentTrump = (state: Pick<ChaseState, 'route' | 'trickNumber'>): Suit =>
  trumpForTrick(state.route, state.trickNumber);

export const ledCard = (trick: ChaseTrick): Card | null =>
  (trick.leader === 'player' ? trick.playerCard : trick.policeCard)?.card ?? null;

function trickWinner(trick: ChaseTrick, trump: Suit): ChaseSide {
  const lead = trick.leader === 'player' ? trick.playerCard! : trick.policeCard!;
  const follow = trick.leader === 'player' ? trick.policeCard! : trick.playerCard!;
  const follower: ChaseSide = trick.leader === 'player' ? 'police' : 'player';
  return followerWins(lead.card, follow.card, trump) ? follower : trick.leader;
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

    initGame: () => {
      const deck = shuffleDeck(createDeck()).map(toInstance);
      set({
        ...INITIAL_STATE,
        playerHand: deck.slice(0, CHASE_HAND_SIZE),
        policeHand: deck.slice(CHASE_HAND_SIZE, CHASE_HAND_SIZE + CHASE_POLICE_HAND_SIZE),
        hidden: deck.slice(CHASE_HAND_SIZE + CHASE_POLICE_HAND_SIZE),
        route: shuffleDeck(SUITS),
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
      const playerTricks = state.playerTricks + (playerWon ? 1 : 0);
      const policeTricks = state.policeTricks + (playerWon ? 0 : 1);
      const trumpWin = playerWon && trick.playerCard.card.suit === currentTrump(state);
      const outOfCards = state.playerHand.length === 0 || state.policeHand.length === 0;
      const phase =
        playerTricks >= CHASE_TRICKS_TO_ESCAPE
          ? 'won'
          : policeTricks >= CHASE_TRICKS_TO_CATCH || outOfCards
            ? 'lost'
            : playerWon
              ? 'player_turn'
              : 'police_turn';
      set({
        phase,
        played: [...state.played, trick.playerCard, trick.policeCard],
        playerTricks,
        policeTricks,
        trumpWins: state.trumpWins + (trumpWin ? 1 : 0),
        trickNumber: state.trickNumber + 1,
        trick: openTrick(trick.winner),
      });
    },
  };
});
