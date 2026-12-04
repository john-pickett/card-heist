import {
  CHASE_HAND_SIZE,
  CHASE_SCANNER_CARDS,
  CHASE_POLICE_HAND_SIZE,
  CHASE_TRICKS_TO_CATCH,
  CHASE_TRICKS_TO_ESCAPE,
} from '../../constants/casinoBalance';
import { Rank, Suit } from '../../types/card';
import { ChaseCard, ChaseTrick } from '../../types/chase';
import { currentTrump, fakePlatesOptions, nextTrump, useChaseStore } from '../chaseStore';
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
    fingersActive: false,
    wheelsActive: false,
    scannedIds: [],
    smokeBombArmed: false,
    lastTrickSmoked: false,
    replayBannedId: null,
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

    test('Smoke Bomb wipes out the next trick the police win, once', () => {
      expect(s().activateSmokeBomb()).toBe(true);
      expect(s().activateSmokeBomb()).toBe(false);
      playOut('5h');
      s().collectTrick();
      expect(s().policeTricks).toBe(0);
      expect(s().lastTrickSmoked).toBe(true);
      expect(s().smokeBombArmed).toBe(false);
      expect(s().phase).toBe('police_turn');
    });

    test('False Trail takes back a police trick', () => {
      expect(s().activateFalseTrail()).toBe(false);
      resetStore({ policeTricks: 2 });
      expect(s().activateFalseTrail()).toBe(true);
      expect(s().policeTricks).toBe(1);
    });

    test('Ex Machina is a free trick and can finish the chase', () => {
      resetStore({ playerTricks: CHASE_TRICKS_TO_ESCAPE - 1 });
      expect(s().activateExMachina()).toBe(true);
      expect(s().phase).toBe('won');
      expect(s().activateExMachina()).toBe(false);
    });

    test('the Police Scanner reveals cards still unseen in the police hand', () => {
      expect(s().activateScanner()).toBe(true);
      expect(s().scannedIds).toHaveLength(CHASE_SCANNER_CARDS);
      expect(s().activateScanner()).toBe(true);
      expect(s().scannedIds).toHaveLength(4);
      expect(s().activateScanner()).toBe(false);
    });

    test('Shortcut picks the next route from the suits still to come', () => {
      expect(nextTrump(s())).toBe('hearts');
      expect(s().activateShortcut('spades')).toBe(false);
      expect(s().activateShortcut('clubs')).toBe(true);
      expect(s().route).toEqual(['spades', 'clubs', 'diamonds', 'hearts']);
      resetStore({ trickNumber: 10 });
      expect(nextTrump(s())).toBeNull();
      expect(s().activateShortcut('clubs')).toBe(false);
    });

    test('Fake Plates replays a trick the police led, with a different card', () => {
      resetStore({ trick: { ...openTrick('police'), policeCard: c('7d') } });
      s().playCard(idOf('9c'));
      expect(s().trick.winner).toBe('police');
      expect(s().activateFakePlates()).toBe(true);
      expect(s().phase).toBe('player_turn');
      expect(label(s().trick.policeCard)).toBe('7d');
      expect(s().playerHand).toHaveLength(4);
      s().playCard(idOf('9c'));
      expect(s().phase).toBe('player_turn');
      s().playCard(idOf('2s'));
      expect(s().trick.winner).toBe('player');
      expect(s().replayBannedId).toBeNull();
    });

    test('Fake Plates replays a trick you led, and the police answer again', () => {
      playOut('5h');
      expect(s().trick.winner).toBe('police');
      expect(s().activateFakePlates()).toBe(true);
      expect(s().trick).toEqual(openTrick('player'));
      expect(s().policeHand).toHaveLength(4);
      expect(s().playerHand).toHaveLength(4);
    });

    test('Fake Plates needs a lost trick and another legal card', () => {
      resetStore({ trick: { ...openTrick('police'), policeCard: c('Kd') }, playerHand: cards('2s 9c') });
      s().playCard(idOf('2s'));
      expect(fakePlatesOptions(s())).toEqual([]);
      expect(s().activateFakePlates()).toBe(false);

      resetStore({ trick: { ...openTrick('police'), policeCard: c('Kh') }, playerHand: cards('2h 9c') });
      s().playCard(idOf('2h'));
      expect(s().trick.winner).toBe('police');
      expect(s().activateFakePlates()).toBe(false);
    });
  });
});
