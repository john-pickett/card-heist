import { JEWEL_CASE_COUNT, JEWEL_HAND_SIZE } from '../../constants/jewelryBalance';
import { Rank, Suit } from '../../types/card';
import { JewelCard, JewelCase } from '../../types/jewelCases';
import { evaluateHand, handRankIndex, isNearMiss, JEWEL_PAYTABLE } from '../../utils/pokerHands';
import { useCrewStore } from '../crewStore';
import { useInventoryStore } from '../inventoryStore';
import { scoreCase, useJewelCasesStore } from '../jewelCasesStore';

const SUIT: Record<string, Suit> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
let n = 0;
function cards(spec: string): JewelCard[] {
  return spec.split(' ').map(t => {
    const rank = t.slice(0, -1) as Rank;
    const suit = SUIT[t.slice(-1)];
    return { instanceId: `t-${++n}`, card: { rank, suit, id: `${rank}-${suit}` } };
  });
}

function jcase(spec: string, overrides: Partial<JewelCase> = {}): JewelCase {
  const hand = spec ? cards(spec) : [];
  return { hand, held: hand.map(() => false), drawsLeft: 1, result: null, nearMissPaid: false, gold: 0, ...overrides };
}

function resetStore(overrides = {}) {
  useJewelCasesStore.setState({
    phase: 'holding',
    deck: cards('Ac Ad Ah 9c 9d 9h 8c 8d 8h 7c 7d 7h 6c 6d 6h'),
    cases: [jcase('Ks Kh 4c 5d Jc'), jcase(''), jcase('')],
    caseIndex: 0,
    pasteSwapActive: false,
    secondDrawActive: false,
    deadlockActive: false,
    ...overrides,
  });
}

const s = () => useJewelCasesStore.getState();

describe('jewelCasesStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useInventoryStore.setState({ items: [] });
    useCrewStore.setState({ activeHeistCrew: [] });
    resetStore();
  });

  test('initGame deals the first case and leaves the rest for later', () => {
    s().initGame();
    expect(s().cases).toHaveLength(JEWEL_CASE_COUNT);
    expect(s().cases[0].hand).toHaveLength(JEWEL_HAND_SIZE);
    expect(s().cases[1].hand).toHaveLength(0);
    expect(s().deck).toHaveLength(52 - JEWEL_HAND_SIZE);
    expect(s()).toMatchObject({ phase: 'holding', caseIndex: 0, pasteSwapActive: false });
  });

  test('every case opens with something to build on', () => {
    let dealt = 0;
    let trips = 0;
    let closeCalls = 0;
    for (let run = 0; run < 1000; run++) {
      s().initGame();
      while (s().phase !== 'done') {
        const { hand } = s().cases[s().caseIndex];
        const cardsInHand = hand.map(c => c.card);
        const rank = handRankIndex(evaluateHand(cardsInHand));
        expect(new Set(hand.map(c => c.instanceId)).size).toBe(JEWEL_HAND_SIZE);
        expect(rank >= handRankIndex('pair') || isNearMiss(cardsInHand)).toBe(true);
        dealt++;
        if (rank >= handRankIndex('three-kind')) trips++;
        if (rank < handRankIndex('pair')) closeCalls++;
        s().draw();
        s().nextCase();
      }
    }
    expect(dealt).toBe(1000 * JEWEL_CASE_COUNT);
    expect(trips / dealt).toBeGreaterThan(0.31);
    expect(closeCalls / dealt).toBeGreaterThan(0.11);
    expect(closeCalls / dealt).toBeLessThan(0.19);
  });

  test('the draw keeps the best of its tries and puts the other cards back', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    resetStore({ cases: [jcase('Ks Kh Kd 4c 5d', { held: [true, true, true, false, false] }), jcase(''), jcase('')], deck: cards('2c 7h Kc') });
    s().draw();
    expect(s().cases[0].result).toBe('four-kind');
    expect(s().deck).toHaveLength(1);
    expect(new Set([...s().cases[0].hand, ...s().deck].map(x => x.card.id)).size).toBe(6);
  });

  test('the fourth of a kind is as likely to be on top of the deck as any other card', () => {
    let trips = 0;
    let onTop = 0;
    for (let i = 0; i < 4000; i++) {
      useJewelCasesStore.getState().initGame([]);
      const { cases, deck } = useJewelCasesStore.getState();
      const ranks = cases[0].hand.map(c => c.card.rank);
      const rank = ranks.find(r => ranks.filter(x => x === r).length === 3);
      if (!rank) continue;
      trips++;
      if (deck.slice(0, 2).some(c => c.card.rank === rank)) onTop++;
    }
    // Two draws from the 47 cards left: 2/47, about 4.3%
    expect(onTop / trips).toBeGreaterThan(0.025);
    expect(onTop / trips).toBeLessThan(0.065);
  });

  test('Paste Swap applies and is used up when selected and owned', () => {
    useInventoryStore.setState({ items: [{ itemId: 'paste-swap', quantity: 1 }] });
    s().initGame(['paste-swap']);
    expect(s().pasteSwapActive).toBe(true);
    expect(useInventoryStore.getState().items).toHaveLength(0);
  });

  test('Deadlock on the crew turns on near-miss pay', () => {
    useCrewStore.setState({ activeHeistCrew: ['deadlock'] });
    s().initGame();
    expect(s().deadlockActive).toBe(true);
  });

  test('toggleHold flips one card at a time', () => {
    s().toggleHold(0);
    s().toggleHold(1);
    s().toggleHold(1);
    expect(s().cases[0].held).toEqual([true, false, false, false, false]);
  });

  test('draw replaces unheld cards from the top and scores the case, holding it on screen', () => {
    // Leaves every shuffle in order, so each try draws the same cards
    jest.spyOn(Math, 'random').mockReturnValue(0.999);
    s().toggleHold(0);
    s().toggleHold(1);
    s().draw();
    const first = s().cases[0];
    expect(first.hand.map(c => c.card.rank)).toEqual(['K', 'K', 'A', 'A', 'A']);
    expect(first.result).toBe('full-house');
    expect(first.gold).toBe(JEWEL_PAYTABLE['full-house']);
    expect(s().phase).toBe('revealed');
    expect(s().caseIndex).toBe(0);
    expect(s().cases[1].hand).toHaveLength(0);
  });

  test('nextCase deals the next hand after a reveal', () => {
    s().toggleHold(0);
    s().toggleHold(1);
    s().draw();
    s().nextCase();
    expect(s().phase).toBe('holding');
    expect(s().caseIndex).toBe(1);
    expect(s().cases[1].hand).toHaveLength(JEWEL_HAND_SIZE);
    expect(s().deck).toHaveLength(15 - 3 - 5);
  });

  test('nothing happens while a case is revealed until nextCase', () => {
    s().draw();
    const deckBefore = s().deck.length;
    s().draw();
    s().toggleHold(0);
    expect(s().deck).toHaveLength(deckBefore);
    expect(s().cases[0].held.every(h => !h)).toBe(true);
  });

  test('nextCase does nothing while holding', () => {
    s().nextCase();
    expect(s().caseIndex).toBe(0);
    expect(s().phase).toBe('holding');
  });

  test('the last case is revealed too, and nextCase then ends the act', () => {
    s().draw();
    s().nextCase();
    s().draw();
    s().nextCase();
    s().draw();
    expect(s().phase).toBe('revealed');
    expect(s().caseIndex).toBe(2);
    s().nextCase();
    expect(s().phase).toBe('done');
    expect(s().cases.every(c => c.result !== null)).toBe(true);
    s().draw();
    expect(s().phase).toBe('done');
  });

  test('Second Draw gives every case two draws', () => {
    useInventoryStore.setState({ items: [{ itemId: 'second-draw', quantity: 1 }] });
    s().initGame(['second-draw']);
    expect(s().secondDrawActive).toBe(true);
    expect(s().cases.every(c => c.drawsLeft === 2)).toBe(true);
    expect(useInventoryStore.getState().items).toHaveLength(0);
  });

  test('a case with two draws keeps its holds for the second', () => {
    resetStore({ cases: [jcase('Ks Kh 4c 5d Jc', { drawsLeft: 2 }), jcase(''), jcase('')] });
    s().toggleHold(0);
    s().toggleHold(1);
    s().draw();
    expect(s().caseIndex).toBe(0);
    expect(s().cases[0].result).toBeNull();
    expect(s().cases[0].held).toEqual([true, true, false, false, false]);
    expect(s().cases[0].hand.slice(0, 2).map(c => c.card.rank)).toEqual(['K', 'K']);
    s().draw();
    expect(s().phase).toBe('revealed');
    expect(s().cases[0].result).not.toBeNull();
  });

  test('nothing to do once done', () => {
    resetStore({ phase: 'done' });
    s().draw();
    s().toggleHold(0);
    expect(s().phase).toBe('done');
    expect(s().cases[0].held.every(h => !h)).toBe(true);
  });
});

describe('scoreCase', () => {
  test('pays the paytable', () => {
    expect(scoreCase(cards('Jc Jd 4h 9s 2c'), false, false)).toEqual({ result: 'pair', nearMissPaid: false, gold: JEWEL_PAYTABLE.pair });
  });

  test('Deadlock pays a busted draw as two pair', () => {
    expect(scoreCase(cards('Ad 9d 7d 4d Kc'), false, true)).toEqual({ result: 'nothing', nearMissPaid: true, gold: JEWEL_PAYTABLE['two-pair'] });
    expect(scoreCase(cards('Ad 9d 7d 4d Kc'), false, false).gold).toBe(JEWEL_PAYTABLE.nothing);
  });

  test('Paste Swap makes deuces wild', () => {
    expect(scoreCase(cards('Jc 2d 4h 9s 6c'), true, false).result).toBe('pair');
  });
});
