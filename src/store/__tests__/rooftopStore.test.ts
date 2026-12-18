import {
  ROOFTOP_ALERT_THRESHOLD,
  ROOFTOP_EXIT_POSITION,
  ROOFTOP_HAND_SIZE,
  ROOFTOP_MIN_PLAYABLE,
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
    lastPoliceAction: null,
    spiderActive: false,
    fingersActive: false,
    fireEscapeActive: false,
    fireEscapeReady: false,
    wildCardActive: false,
    stuckDraw: false,
    markedDeckActive: false,
    markedChoice: null,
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

  test('the opening hand always holds several cards that play on the starter', () => {
    for (let i = 0; i < 100; i++) {
      s().initGame();
      const starter = s().discard[0].card;
      expect(s().playerHand.filter(x => canPlayOn(x.card, starter, starter.suit)).length).toBeGreaterThanOrEqual(ROOFTOP_MIN_PLAYABLE);
    }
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

  test('crew and perks turn on from the heist setup, and the perks are used up', () => {
    useCrewStore.setState({ activeHeistCrew: ['spider', 'fingers'] });
    useInventoryStore.setState({ items: [{ itemId: 'fire-escape', quantity: 1 }, { itemId: 'wild-card', quantity: 1 }] });
    s().initGame(['fire-escape', 'wild-card']);
    expect(s()).toMatchObject({ spiderActive: true, fingersActive: true, fireEscapeActive: true, fireEscapeReady: true, wildCardActive: true });
    expect(useInventoryStore.getState().items).toHaveLength(0);
  });

  test('Wild Card opens the run with a wild 8 in your hand', () => {
    useCrewStore.setState({ activeHeistCrew: [] });
    useInventoryStore.setState({ items: [{ itemId: 'wild-card', quantity: 1 }] });
    s().initGame(['wild-card']);
    expect(s().playerHand).toHaveLength(ROOFTOP_HAND_SIZE + 1);
    expect(s().playerHand.at(-1)!.card.rank).toBe('8');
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

  test('reaching the exit or emptying your hand wins', () => {
    resetStore({ playerPosition: 2, policePosition: 5 });
    expect(s().escapeGap).toBeNull();
    s().playCard(idOf('4h'));
    expect(s().phase).toBe('won');
    expect(s().escapeGap).toBe(3);
    resetStore({ playerHand: cards('4h') });
    s().playCard(idOf('4h'));
    expect(s()).toMatchObject({ phase: 'won', playerPosition: ROOFTOP_EXIT_POSITION });
  });

  test('a full hand played without a draw reaches the exit on its last card', () => {
    expect(ROOFTOP_PLAYER_START - ROOFTOP_EXIT_POSITION).toBe(ROOFTOP_HAND_SIZE);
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

  describe('second draw in a row with no play', () => {
    const stuck = (overrides = {}) =>
      resetStore({ playerHand: cards('Kc 2s'), deck: cards('2c 3c 7h 5c'), stuckDraw: true, alertLevel: 1, ...overrides });

    test('gives a card that plays, keeps your turn and still raises the alert', () => {
      resetStore({ playerHand: cards('Kc 2s'), policeHand: cards('Ks'), deck: cards('3c Jc 4c 7h 5c') });
      s().drawCard();
      expect(s()).toMatchObject({ phase: 'police_turn', stuckDraw: true });
      s().runPoliceTurn();
      s().drawCard();
      expect(s().playerHand.at(-1)!.card).toMatchObject({ rank: '7', suit: 'hearts' });
      expect(s()).toMatchObject({ phase: 'player_turn', stuckDraw: false, alertMoves: 1, cardsDrawn: 2 });
      s().playCard(idOf('7h'));
      expect(s()).toMatchObject({ phase: 'police_turn', playerPosition: ROOFTOP_PLAYER_START - 1, turnsPlayed: 2 });
    });

    test('does nothing extra if you can play by then', () => {
      stuck({ playerHand: cards('4h Kc') });
      s().drawCard();
      expect(s().playerHand.at(-1)!.card.rank).toBe('2');
      expect(s()).toMatchObject({ phase: 'police_turn', stuckDraw: false });
    });

    test('drawing while holding a play does not count toward it, and a play resets it', () => {
      s().drawCard();
      expect(s().stuckDraw).toBe(false);
      resetStore({ stuckDraw: true });
      s().playCard(idOf('4h'));
      expect(s().stuckDraw).toBe(false);
    });

    test('takes the play from the pile when the deck has none', () => {
      stuck({ deck: cards('2c 3c'), discard: cards('6h 5c 9h') });
      s().drawCard();
      expect(s().playerHand.at(-1)!.card).toMatchObject({ rank: '6', suit: 'hearts' });
      expect(s().phase).toBe('player_turn');
      expect(s().discard).toHaveLength(1);
      expect(s().deck).toHaveLength(3);
    });

    test('Marked Deck offers the play, and keeping it keeps your turn', () => {
      stuck({ markedDeckActive: true });
      s().drawCard();
      const choice = s().markedChoice!;
      expect(choice[0].card.rank).toBe('7');
      s().keepMarkedCard(choice[0].instanceId);
      expect(s().phase).toBe('player_turn');
    });

    test('the alert can still catch you', () => {
      stuck({ policePosition: ROOFTOP_PLAYER_START + 1 });
      s().drawCard();
      expect(s().phase).toBe('lost');
    });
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

    test('police who empty their hand draw a fresh card', () => {
      resetStore({ phase: 'police_turn', policeHand: cards('Jh') });
      s().runPoliceTurn();
      expect(s().policeHand).toHaveLength(1);
    });
  });

  describe('Fire Escape', () => {
    test('the first time you have no play, the fire escape draws one card you can play: quiet, and your turn stays', () => {
      resetStore({ fireEscapeActive: true, fireEscapeReady: true, playerHand: cards('Kc 2s'), deck: cards('2c 3c 7h 5c') });
      s().drawCard();
      expect(s().playerHand.map(x => x.card.rank)).toEqual(['K', '2', '7']);
      expect(s().deck.map(x => x.card.rank)).toEqual(['2', '3', '5']);
      expect(s()).toMatchObject({ phase: 'player_turn', alertLevel: 0, cardsDrawn: 1, fireEscapeReady: false });
    });

    test('with no play left in the deck, the fire escape finds one in the pile', () => {
      resetStore({ fireEscapeActive: true, fireEscapeReady: true, playerHand: cards('Kc'), deck: cards('2c 3c'), discard: cards('4h 5h 9h') });
      s().drawCard();
      const drawn = s().playerHand[s().playerHand.length - 1].card;
      expect(drawn.suit).toBe('hearts');
      expect(s()).toMatchObject({ phase: 'player_turn', cardsDrawn: 1, fireEscapeReady: false });
    });

    test('it waits while you still hold a play, and fires only once', () => {
      resetStore({ fireEscapeActive: true, fireEscapeReady: true });
      s().drawCard();
      expect(s()).toMatchObject({ fireEscapeReady: true, alertLevel: 1, phase: 'police_turn' });
      resetStore({ fireEscapeActive: true, fireEscapeReady: false, playerHand: cards('Kc') });
      s().drawCard();
      expect(s()).toMatchObject({ alertLevel: 1, phase: 'police_turn' });
    });
  });
});
