import {
  CHASE_HAND_SIZE,
  CHASE_POLICE_HAND_SIZE,
  CHASE_TRICKS_TO_CATCH,
  CHASE_TRICKS_TO_ESCAPE,
} from '../../constants/casinoBalance';
import { Rank, Suit } from '../../types/card';
import { ChaseCard, ChaseTrick } from '../../types/chase';
import { currentTrump, useChaseStore } from '../chaseStore';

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
    ...overrides,
  });
}

const s = () => useChaseStore.getState();
const idOf = (spec: string) => s().playerHand.find(x => `${x.card.rank}${x.card.suit[0]}` === spec)!.instanceId;
const label = (x: ChaseCard | null) => (x ? `${x.card.rank}${x.card.suit[0]}` : null);

describe('chaseStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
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
});
