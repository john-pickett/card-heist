import {
  CHASE_HAND_SIZE, CHASE_MIN_HIGH_CARDS,
  CHASE_POLICE_HAND_SIZE,
  CHASE_TRICKS_TO_CATCH,
  CHASE_TRICKS_TO_ESCAPE,
} from '../../constants/casinoBalance';
import { Rank, Suit } from '../../types/card';
import { ChaseCard, ChaseTrick } from '../../types/chase';
import { currentTrump, nextTrump, useChaseStore } from '../chaseStore';
import { useInventoryStore } from '../inventoryStore';

const SUIT: Record<string, Suit> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
let n = 0;
function c(spec: string): ChaseCard {
  const rank = spec.slice(0, -1) as Rank;
  const suit = SUIT[spec.slice(-1)];
  return { instanceId: `t-${++n}-${spec}`, card: { rank, suit, id: `${rank}-${suit}` } };
}
const cards = (spec: string) => (spec ? spec.split(' ').map(c) : []);
const openTrick = (leader: ChaseTrick['leader']): ChaseTrick => ({ leader, playerCard: null, policeCard: null, winner: null });

function resetStore(overrides = {}) {
  useChaseStore.setState({
    phase: 'player_turn',
    playerHand: cards('Ah 5h 9c 2s'),
    policeHand: cards('Kh 3h 7d 4s'),
    hidden: cards('2c 3c'),
    route: ['spades', 'hearts', 'diamonds', 'clubs'],
    trickNumber: 1,
    trick: openTrick('player'),
    played: [],
    playerTricks: 0,
    policeTricks: 0,
    trumpWins: 0,
    playerVoids: [],
    nitroActive: false,
    headStartActive: false,
    fingersActive: false,
    wheelsActive: false,
    ...overrides,
  });
}

const s = () => useChaseStore.getState();
const idOf = (spec: string) => s().playerHand.find(x => `${x.card.rank}${x.card.suit[0]}` === spec)!.instanceId;
const label = (x: ChaseCard | null) => (x ? `${x.card.rank}${x.card.suit[0]}` : null);

describe('chaseStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useInventoryStore.setState({ items: [] });
    resetStore();
  });

  test('initGame deals both hands, hides the rest, shuffles the route and lets the police lead', () => {
    s().initGame();
    expect(s().playerHand).toHaveLength(CHASE_HAND_SIZE);
    expect(s().policeHand).toHaveLength(CHASE_POLICE_HAND_SIZE);
    expect(s().hidden).toHaveLength(52 - CHASE_HAND_SIZE - CHASE_POLICE_HAND_SIZE);
    expect([...s().route].sort()).toEqual(['clubs', 'diamonds', 'hearts', 'spades']);
    expect(s().phase).toBe('police_turn');
    expect(s().trick.leader).toBe('police');
    expect(s().trickNumber).toBe(1);
  });

  test('the opening hand always holds plenty of high cards', () => {
    for (let i = 0; i < 200; i++) {
      s().initGame();
      const high = s().playerHand.filter(x => ['J', 'Q', 'K', 'A'].includes(x.card.rank));
      expect(high.length).toBeGreaterThanOrEqual(CHASE_MIN_HIGH_CARDS);
      const all = [...s().playerHand, ...s().policeHand, ...s().hidden].map(x => x.card.id);
      expect(new Set(all).size).toBe(52);
    }
  });

  test('leading a card hands the turn to the police', () => {
    s().playCard(idOf('9c'));
    expect(label(s().trick.playerCard)).toBe('9c');
    expect(s().playerHand).toHaveLength(3);
    expect(s().phase).toBe('police_turn');
  });

  test('ignores plays out of turn', () => {
    resetStore({ phase: 'police_turn' });
    s().playCard(idOf('9c'));
    expect(s().trick.playerCard).toBeNull();
  });

  test('you must follow the led suit when you can', () => {
    resetStore({ phase: 'player_turn', trick: { ...openTrick('police'), policeCard: c('Kh') } });
    s().playCard(idOf('9c'));
    expect(s().trick.playerCard).toBeNull();
    s().playCard(idOf('Ah'));
    expect(label(s().trick.playerCard)).toBe('Ah');
  });

  test('the police answer and the trick waits on the table for collectTrick', () => {
    s().playCard(idOf('5h'));
    s().runPoliceTurn();
    expect(label(s().trick.policeCard)).toBe('Kh');
    expect(s().trick.winner).toBe('police');
    expect(s().phase).toBe('trick_complete');
    expect(s().policeTricks).toBe(0);
  });

  test('collecting a trick scores it and the winner leads the next', () => {
    s().playCard(idOf('5h'));
    s().runPoliceTurn();
    s().collectTrick();
    expect(s().policeTricks).toBe(1);
    expect(s().played).toHaveLength(2);
    expect(s().trickNumber).toBe(2);
    expect(s().trick).toEqual(openTrick('police'));
    expect(s().phase).toBe('police_turn');
  });

  test('a trump win is counted when you take the trick with trump', () => {
    resetStore({ phase: 'player_turn', trick: { ...openTrick('police'), policeCard: c('Kd') }, playerHand: cards('2s 9c') });
    s().playCard(idOf('2s'));
    expect(s().trick.winner).toBe('player');
    s().collectTrick();
    expect(s().playerTricks).toBe(1);
    expect(s().trumpWins).toBe(1);
    expect(s().phase).toBe('player_turn');
  });

  test('the police remember a suit you could not follow', () => {
    resetStore({ phase: 'player_turn', trick: { ...openTrick('police'), policeCard: c('7d') } });
    s().playCard(idOf('9c'));
    expect(s().playerVoids).toEqual(['diamonds']);
  });

  test('the route moves on after every three tricks', () => {
    resetStore({ trickNumber: 3 });
    expect(currentTrump(s())).toBe('spades');
    s().playCard(idOf('Ah'));
    s().runPoliceTurn();
    s().collectTrick();
    expect(currentTrump(s())).toBe('hearts');
  });

  test('reaching the escape count wins the chase', () => {
    resetStore({ playerTricks: CHASE_TRICKS_TO_ESCAPE - 1 });
    s().playCard(idOf('Ah'));
    s().runPoliceTurn();
    s().collectTrick();
    expect(s().phase).toBe('won');
  });

  test('the police catch you when they reach their count', () => {
    resetStore({ policeTricks: CHASE_TRICKS_TO_CATCH - 1 });
    s().playCard(idOf('5h'));
    s().runPoliceTurn();
    s().collectTrick();
    expect(s().phase).toBe('lost');
  });

  test('running out of cards before the exit means you are caught', () => {
    resetStore({ playerHand: cards('Ah'), policeHand: cards('3h') });
    s().playCard(idOf('Ah'));
    s().runPoliceTurn();
    s().collectTrick();
    expect(s().playerTricks).toBe(1);
    expect(s().phase).toBe('lost');
  });

  test('collectTrick does nothing until both cards are down', () => {
    s().playCard(idOf('Ah'));
    s().collectTrick();
    expect(s().phase).toBe('police_turn');
    expect(s().trickNumber).toBe(1);
  });

  describe('perks and crew', () => {
    const playOut = (spec: string) => {
      s().playCard(idOf(spec));
      s().runPoliceTurn();
    };

    test('initGame spends Nitro when selected and reads the crew', () => {
      useInventoryStore.setState({ items: [{ itemId: 'nitro', quantity: 1 }] });
      s().initGame(['wheels', 'fingers'], ['nitro']);
      expect(s().nitroActive && s().wheelsActive && s().fingersActive).toBe(true);
      expect(useInventoryStore.getState().items.find(e => e.itemId === 'nitro')?.quantity ?? 0).toBe(0);
      s().initGame([], ['nitro']);
      expect(s().nitroActive).toBe(false);
    });

    test('with Fingers, the opening hand always holds a trump when one is hidden', () => {
      for (let i = 0; i < 20; i++) {
        s().initGame(['fingers']);
        const trump = currentTrump(s());
        const hiddenTrump = s().hidden.some(x => x.card.suit === trump);
        expect(s().playerHand.some(x => x.card.suit === trump) || !hiddenTrump).toBe(true);
        expect(s().playerHand).toHaveLength(CHASE_HAND_SIZE);
      }
    });

    test('with Fingers, a route change swaps your lowest card for a hidden trump', () => {
      resetStore({ fingersActive: true, trickNumber: 3, playerHand: cards('Ah 9c 8c'), hidden: cards('2c 6h') });
      playOut('Ah');
      s().collectTrick();
      expect(currentTrump(s())).toBe('hearts');
      expect(s().playerHand.map(label).sort()).toEqual(['6h', '9c']);
      expect(s().hidden.map(label).sort()).toEqual(['2c', '8c']);
    });

    test('Fingers does nothing mid-route', () => {
      resetStore({ fingersActive: true, trickNumber: 1, playerHand: cards('Ah 9c 8c'), hidden: cards('2s') });
      playOut('Ah');
      s().collectTrick();
      expect(s().playerHand.map(label).sort()).toEqual(['8c', '9c']);
    });

    test('Nitro counts a trump win twice', () => {
      resetStore({ nitroActive: true, trick: { ...openTrick('police'), policeCard: c('Kd') }, playerHand: cards('2s 9c') });
      s().playCard(idOf('2s'));
      s().collectTrick();
      expect(s().playerTricks).toBe(2);
    });

    test('Head Start opens the Chase with one trick already won and is used up', () => {
      useInventoryStore.setState({ items: [{ itemId: 'head-start', quantity: 1 }] });
      s().initGame([], ['head-start']);
      expect(s()).toMatchObject({ headStartActive: true, playerTricks: 1, policeTricks: 0, trickNumber: 1 });
      expect(useInventoryStore.getState().items.find(e => e.itemId === 'head-start')).toBeUndefined();
      s().initGame([], ['head-start']);
      expect(s()).toMatchObject({ headStartActive: false, playerTricks: 0 });
    });

    test('a Head Start trick counts toward the escape', () => {
      resetStore({ headStartActive: true, playerTricks: CHASE_TRICKS_TO_ESCAPE - 1, trick: { ...openTrick('police'), policeCard: c('3h') } });
      s().playCard(idOf('Ah'));
      s().collectTrick();
      expect(s().phase).toBe('won');
    });
  });
});
