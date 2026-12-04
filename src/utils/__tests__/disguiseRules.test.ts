import { DISGUISE_BONUS_TIERS, DISGUISE_PASS_SCORE } from '../../constants/casinoBalance';
import { Card, Rank, Suit } from '../../types/card';
import { columnCells, disguiseBaseBonus, passesDisguise, rowCells, scoreGrid, scoreLine } from '../disguiseRules';

const SUIT: Record<string, Suit> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
function card(spec: string): Card {
  const rank = spec.slice(0, -1) as Rank;
  const suit = SUIT[spec.slice(-1)];
  return { rank, suit, id: `${rank}-${suit}` };
}
const line = (spec: string) => spec.split(' ').map(card);

describe('disguise rules', () => {
  test('lines score with American Poker Squares points', () => {
    expect(scoreLine(line('2s 7h 9d Jc Kc'))).toEqual({ hand: 'nothing', points: 0 });
    expect(scoreLine(line('2s 2h 9d Jc Kc')).points).toBe(2);
    expect(scoreLine(line('2s 2h 9d 9c Kc')).points).toBe(5);
    expect(scoreLine(line('2s 2h 2d 9c Kc')).points).toBe(10);
    expect(scoreLine(line('5s 6h 7d 8c 9c')).points).toBe(15);
    expect(scoreLine(line('2h 6h 9h Jh Kh')).points).toBe(20);
    expect(scoreLine(line('2s 2h 2d 9c 9h')).points).toBe(25);
    expect(scoreLine(line('2s 2h 2d 2c 9h')).points).toBe(50);
    expect(scoreLine(line('5h 6h 7h 8h 9h')).points).toBe(75);
    expect(scoreLine(line('10s Js Qs Ks As')).points).toBe(100);
  });

  test('rows and columns cover the grid', () => {
    expect(rowCells(1)).toEqual([5, 6, 7, 8, 9]);
    expect(columnCells(2)).toEqual([2, 7, 12, 17, 22]);
  });

  test('only full rows and columns score', () => {
    const grid: (Card | null)[] = new Array(25).fill(null);
    line('2s 2h 2d 9c 9h').forEach((c, i) => (grid[i] = c));
    expect(scoreGrid(grid)).toEqual([{ kind: 'row', index: 0, hand: 'full-house', points: 25 }]);
  });

  test('a full grid scores all ten lines', () => {
    const deal = line('2s 3s 4s 5s 6s 2h 3h 4h 5h 6h 2d 3d 4d 5d 6d 2c 3c 4c 5c 6c 7s 8s 9s 10s Js');
    const lines = scoreGrid(deal);
    expect(lines).toHaveLength(10);
    expect(lines.filter(l => l.kind === 'row').map(l => l.hand)).toEqual([
      'straight-flush',
      'straight-flush',
      'straight-flush',
      'straight-flush',
      'straight-flush',
    ]);
    expect(lines.filter(l => l.kind === 'column').map(l => l.hand)).toEqual(Array(5).fill('four-kind'));
  });

  test('the guard waves you through at the pass score', () => {
    expect(passesDisguise(DISGUISE_PASS_SCORE)).toBe(true);
    expect(passesDisguise(DISGUISE_PASS_SCORE - 1)).toBe(false);
  });

  test('the bonus climbs with points over the pass line, and spotted or timed out pays nothing', () => {
    const lowest = DISGUISE_BONUS_TIERS[DISGUISE_BONUS_TIERS.length - 1];
    expect(disguiseBaseBonus(DISGUISE_PASS_SCORE - 1, false)).toBe(0);
    expect(disguiseBaseBonus(DISGUISE_PASS_SCORE, false)).toBe(lowest.bonus);
    expect(disguiseBaseBonus(DISGUISE_PASS_SCORE + 500, false)).toBe(DISGUISE_BONUS_TIERS[0].bonus);
    expect(disguiseBaseBonus(DISGUISE_PASS_SCORE + 500, true)).toBe(0);
    const bonuses = DISGUISE_BONUS_TIERS.map(t => disguiseBaseBonus(DISGUISE_PASS_SCORE + t.minOver, false));
    expect(bonuses).toEqual(DISGUISE_BONUS_TIERS.map(t => t.bonus));
  });
});
