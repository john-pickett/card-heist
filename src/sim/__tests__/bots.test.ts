import { useEscapeStore } from '../../store/escapeStore';
import { Card, Rank } from '../../types/card';
import { canSolve, findCombos } from '../act1Bot';
import { findMelds, meldType, projectCaught, usefulness } from '../act3Bot';

function card(rank: Rank, suit: Card['suit'] = 'spades'): Card {
  return { rank, suit, id: `${rank}-${suit}` };
}

function sneakCard(rank: Rank, n: number) {
  return { card: card(rank), instanceId: `c${n}` };
}

describe('act1Bot helpers', () => {
  test('findCombos returns distinct value combos of 2 and 3 cards', () => {
    const hand = [sneakCard('2', 1), sneakCard('3', 2), sneakCard('5', 3), sneakCard('5', 4), sneakCard('8', 5)];
    const combos = findCombos(hand, 10).map(c => c.map(x => x.card.rank).sort().join('+'));
    expect(combos).toEqual(['2+8', '5+5', '2+3+5']);
  });

  test('canSolve respects disjoint card use across areas', () => {
    expect(canSolve([2, 3, 4, 6], [5, 10])).toBe(true);
    expect(canSolve([2, 3, 4, 6], [5, 9])).toBe(false);
    expect(canSolve([1], [])).toBe(true);
  });
});

describe('act3Bot helpers', () => {
  test('meldType recognises sets and runs', () => {
    expect(meldType([card('7'), card('7', 'hearts'), card('7', 'clubs')])).toBe('set');
    expect(meldType([card('J'), card('Q', 'hearts'), card('10'), card('K')])).toBe('run');
    expect(meldType([card('Q'), card('K'), card('A')])).toBeNull();
    expect(meldType([card('2'), card('3')])).toBeNull();
  });

  test('findMelds finds 3- and 4-card melds', () => {
    const hand = [card('4'), card('5'), card('6'), card('7'), card('K')].map(c => ({ card: c }));
    const sizes = findMelds(hand).map(m => m.length).sort();
    expect(sizes).toEqual([3, 3, 4]);
  });

  test('usefulness rewards pairs and near ranks', () => {
    const hand = [card('5'), card('5', 'hearts'), card('6'), card('K')];
    expect(usefulness(hand[0], hand)).toBe(3.5);
    expect(usefulness(hand[3], hand)).toBe(0);
  });

  test('projectCaught accounts for auto-move and alert moves', () => {
    useEscapeStore.setState({ playerPosition: 5, policePosition: 7, policeAlertLevel: 0, turnsPlayed: 1, smokeBombActive: false });
    expect(projectCaught(0, false)).toBe(false);
    useEscapeStore.setState({ playerPosition: 5, policePosition: 6, policeAlertLevel: 0, turnsPlayed: 1 });
    expect(projectCaught(0, false)).toBe(true);
    expect(projectCaught(0, true)).toBe(false);
    useEscapeStore.setState({ playerPosition: 5, policePosition: 7, policeAlertLevel: 2, turnsPlayed: 2 });
    expect(projectCaught(0, false)).toBe(true);
    expect(projectCaught(1, false)).toBe(false);
  });
});
