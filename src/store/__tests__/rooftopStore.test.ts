import {
  ROOFTOP_ALERT_THRESHOLD,
  ROOFTOP_HAND_SIZE,
  ROOFTOP_PLAYER_START,
  ROOFTOP_POLICE_START,
} from '../../constants/jewelryBalance';
import { Rank, Suit } from '../../types/card';
import { RooftopCard } from '../../types/rooftop';
import { useCrewStore } from '../crewStore';
import { useInventoryStore } from '../inventoryStore';
import { canPlayOn, mostHeldSuit, useRooftopStore } from '../rooftopStore';

const SUIT: Record<string, Suit> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
let n = 0;
function c(spec: string): RooftopCard {
  const rank = spec.slice(0, -1) as Rank;
  const suit = SUIT[spec.slice(-1)];
  return { instanceId: `t-${++n}-${spec}`, card: { rank, suit, id: `${rank}-${suit}` } };
}
const cards = (spec: string) => (spec ? spec.split(' ').map(c) : []);

function resetStore(overrides = {}) {
  useRooftopStore.setState({
    phase: 'player_turn',
    deck: cards('2c 3c 4c 5c 6c'),
    discard: cards('9h'),
    activeSuit: 'hearts',
    playerHand: cards('4h 9s 8d Kc'),
    policeHand: cards('Jh Qs'),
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
    fingersActive: false,
    parkourActive: false,
    ...overrides,
  });
}

const s = () => useRooftopStore.getState();
const idOf = (rankSuit: string) => s().playerHand.find(x => `${x.card.rank}${x.card.suit[0]}` === rankSuit)!.instanceId;

describe('rooftop rules', () => {
  test('canPlayOn follows suit, rank, or any 8', () => {
    const top = { rank: '9' as Rank, suit: 'hearts' as Suit, id: '' };
    expect(canPlayOn({ rank: '4', suit: 'hearts', id: '' }, top, 'hearts')).toBe(true);
    expect(canPlayOn({ rank: '9', suit: 'spades', id: '' }, top, 'hearts')).toBe(true);
    expect(canPlayOn({ rank: '8', suit: 'clubs', id: '' }, top, 'hearts')).toBe(true);
    expect(canPlayOn({ rank: 'K', suit: 'clubs', id: '' }, top, 'hearts')).toBe(false);
  });

  test('mostHeldSuit ignores eights', () => {
    expect(mostHeldSuit(cards('8s 8s 2c 3c 4h'), 'hearts')).toBe('clubs');
    expect(mostHeldSuit([], 'hearts')).toBe('hearts');
  });
});

describe('rooftopStore', () => {
  beforeEach(() => {
    useInventoryStore.setState({ items: [] });
    useCrewStore.setState({ activeHeistCrew: [] });
    resetStore();
  });

  test('initGame deals two hands and a non-8 starter', () => {
    s().initGame();
    expect(s().playerHand).toHaveLength(ROOFTOP_HAND_SIZE);
    expect(s().policeHand).toHaveLength(ROOFTOP_HAND_SIZE);
    expect(s().discard).toHaveLength(1);
    expect(s().discard[0].card.rank).not.toBe('8');
    expect(s().activeSuit).toBe(s().discard[0].card.suit);
    expect(s().deck).toHaveLength(52 - ROOFTOP_HAND_SIZE * 2 - 1);
    expect(s()).toMatchObject({ playerPosition: ROOFTOP_PLAYER_START, policePosition: ROOFTOP_POLICE_START, phase: 'player_turn' });
  });

  test('crew and Parkour turn on from the heist setup', () => {
    useCrewStore.setState({ activeHeistCrew: ['spider', 'fingers'] });
    useInventoryStore.setState({ items: [{ itemId: 'parkour', quantity: 1 }] });
    s().initGame(['parkour']);
    expect(s()).toMatchObject({ spiderActive: true, fingersActive: true, parkourActive: true });
    expect(useInventoryStore.getState().items).toHaveLength(0);
  });

  test('a suit match moves one step and hands the turn to the police', () => {
    s().playCard(idOf('4h'));
    expect(s()).toMatchObject({ playerPosition: ROOFTOP_PLAYER_START - 1, phase: 'police_turn', cardsPlayed: 1, activeSuit: 'hearts' });
    expect(s().discard.at(-1)!.card.rank).toBe('4');
  });

  test('an unplayable card is refused', () => {
    s().playCard(idOf('Kc'));
    expect(s()).toMatchObject({ phase: 'player_turn', playerPosition: ROOFTOP_PLAYER_START });
  });

  test('an 8 is wild and names the next suit', () => {
    s().playCard(idOf('8d'), 'clubs');
    expect(s()).toMatchObject({ activeSuit: 'clubs', eightsPlayed: 1 });
  });

  test('Spider: a rank match off-suit covers two steps', () => {
    resetStore({ spiderActive: true });
    s().playCard(idOf('9s'));
    expect(s().playerPosition).toBe(ROOFTOP_PLAYER_START - 2);
    resetStore({ spiderActive: true });
    s().playCard(idOf('4h'));
    expect(s().playerPosition).toBe(ROOFTOP_PLAYER_START - 1);
  });

  test('Parkour: a pair played together moves two steps', () => {
    resetStore({ parkourActive: true, playerHand: cards('4h 4s Kc') });
    s().playPair(idOf('4h'), idOf('4s'));
    expect(s()).toMatchObject({ playerPosition: ROOFTOP_PLAYER_START - 2, activeSuit: 'spades', cardsPlayed: 2 });
  });

  test('pairs need Parkour and a playable first card', () => {
    resetStore({ playerHand: cards('4h 4s') });
    s().playPair(idOf('4h'), idOf('4s'));
    expect(s().cardsPlayed).toBe(0);
    resetStore({ parkourActive: true, playerHand: cards('Kc Ks') });
    s().playPair(idOf('Kc'), idOf('Ks'));
    expect(s().cardsPlayed).toBe(0);
  });

  test('reaching the exit or emptying your hand wins', () => {
    resetStore({ playerPosition: 2 });
    s().playCard(idOf('4h'));
    expect(s().phase).toBe('won');
    resetStore({ playerHand: cards('4h') });
    s().playCard(idOf('4h'));
    expect(s().phase).toBe('won');
  });

  test('drawing raises the alert, and the threshold moves the police', () => {
    s().drawCard();
    expect(s()).toMatchObject({ alertLevel: 1, cardsDrawn: 1, phase: 'police_turn' });
    expect(s().playerHand).toHaveLength(5);
    resetStore({ alertLevel: ROOFTOP_ALERT_THRESHOLD - 1 });
    s().drawCard();
    expect(s()).toMatchObject({ alertLevel: 0, alertMoves: 1, policePosition: ROOFTOP_POLICE_START - 1 });
  });

  test('an alert move onto your roof catches you', () => {
    resetStore({ alertLevel: ROOFTOP_ALERT_THRESHOLD - 1, policePosition: ROOFTOP_PLAYER_START + 1 });
    s().drawCard();
    expect(s().phase).toBe('lost');
  });

  test('Fingers draws a playable card when there is one', () => {
    resetStore({ fingersActive: true, deck: cards('2c 3c 7h 5c') });
    s().drawCard();
    expect(s().playerHand.at(-1)!.card).toMatchObject({ rank: '7', suit: 'hearts' });
  });

  test('the deck refills from the pile, keeping the top card', () => {
    resetStore({ deck: [], discard: cards('2c 3c 9h') });
    s().drawCard();
    expect(s().discard).toHaveLength(1);
    expect(s().discard[0].card.rank).toBe('9');
    expect(s().deck).toHaveLength(1);
  });

  describe('police turn', () => {
    test('police play a card and close one step', () => {
      resetStore({ phase: 'police_turn' });
      s().runPoliceTurn();
      expect(s()).toMatchObject({ phase: 'player_turn', policePosition: ROOFTOP_POLICE_START - 1 });
      expect(s().policeHand).toHaveLength(1);
      expect(s().discard.at(-1)!.card.rank).toBe('J');
    });

    test('police with nothing to play draw and stay put', () => {
      resetStore({ phase: 'police_turn', policeHand: cards('Kc') });
      s().runPoliceTurn();
      expect(s()).toMatchObject({ phase: 'player_turn', policePosition: ROOFTOP_POLICE_START });
      expect(s().policeHand).toHaveLength(2);
    });

    test('police landing on your roof catch you', () => {
      resetStore({ phase: 'police_turn', policePosition: ROOFTOP_PLAYER_START + 1 });
      s().runPoliceTurn();
      expect(s().phase).toBe('lost');
    });

    test('a skipped turn costs the police their move', () => {
      resetStore({ phase: 'police_turn', policeSkipTurns: 1 });
      s().runPoliceTurn();
      expect(s()).toMatchObject({ phase: 'player_turn', policeSkipTurns: 0, policePosition: ROOFTOP_POLICE_START });
    });

    test('police who empty their hand draw a fresh card', () => {
      resetStore({ phase: 'police_turn', policeHand: cards('Jh') });
      s().runPoliceTurn();
      expect(s().policeHand).toHaveLength(1);
    });
  });

  describe('tools', () => {
    test('False Trail pushes the police back, up to where they started', () => {
      resetStore({ policePosition: ROOFTOP_POLICE_START - 1 });
      expect(s().activateFalseTrail()).toBe(true);
      s().activateFalseTrail();
      expect(s().policePosition).toBe(ROOFTOP_POLICE_START);
    });

    test('Smoke Bomb costs the police a turn; Banana Peel also pushes them back', () => {
      resetStore({ policePosition: ROOFTOP_POLICE_START - 2 });
      s().activateSmokeBomb();
      expect(s().policeSkipTurns).toBe(1);
      s().activateBananaPeel();
      expect(s()).toMatchObject({ policeSkipTurns: 2, policePosition: ROOFTOP_POLICE_START - 1 });
    });

    test('Ex Machina moves you a step and can win', () => {
      s().activateExMachina();
      expect(s().playerPosition).toBe(ROOFTOP_PLAYER_START - 1);
      resetStore({ playerPosition: 2 });
      s().activateExMachina();
      expect(s().phase).toBe('won');
    });

    test('Wild Card adds an 8 to your hand', () => {
      s().activateWildCard();
      expect(s().playerHand.at(-1)!.card.rank).toBe('8');
    });

    test('Fire Escape draws until a card can be played, quietly, and keeps your turn', () => {
      resetStore({ deck: cards('2c 3c 7h 5c') });
      s().activateFireEscape();
      expect(s().playerHand.slice(-3).map(c => c.card.rank)).toEqual(['2', '3', '7']);
      expect(s()).toMatchObject({ phase: 'player_turn', alertLevel: 0, cardsDrawn: 3 });
      expect(s().deck).toHaveLength(1);
    });

    test('tools only work on your turn', () => {
      resetStore({ phase: 'police_turn' });
      expect(s().activateWildCard()).toBe(false);
      expect(s().activateFireEscape()).toBe(false);
      expect(s().activateBananaPeel()).toBe(false);
    });
  });
});
