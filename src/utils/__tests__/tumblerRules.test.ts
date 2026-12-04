import { createDeck } from '../../data/deck';
import { Card, Rank, Suit } from '../../types/card';
import { TumblerSafe } from '../../types/tumblers';
import { betterCall, callOdds, callResult, hiLoValue, safeBag, tumblersScore } from '../tumblerRules';

const card = (rank: Rank, suit: Suit = 'spades'): Card => ({ rank, suit, id: `${rank}-${suit}` });

function safe(overrides: Partial<TumblerSafe> = {}): TumblerSafe {
  return { id: 0, name: 'Test', ladder: [100, 250, 500], clicks: 0, status: 'open', ...overrides };
}

describe('tumbler rules', () => {
  test('aces are low and kings are high', () => {
    expect(hiLoValue(card('A'))).toBe(1);
    expect(hiLoValue(card('K'))).toBe(13);
  });

  test('a call is right, wrong or a tie', () => {
    expect(callResult(card('5'), card('9'), 'higher')).toBe('right');
    expect(callResult(card('5'), card('9'), 'lower')).toBe('wrong');
    expect(callResult(card('5'), card('2'), 'lower')).toBe('right');
    expect(callResult(card('5'), card('5', 'hearts'), 'higher')).toBe('tie');
  });

  test('odds count the cards still unseen', () => {
    const unseen = createDeck().filter(c => c.id !== '7-spades');
    const odds = callOdds(card('7'), unseen);
    expect(odds.higher).toBeCloseTo(24 / 51);
    expect(odds.lower).toBeCloseTo(24 / 51);
    expect(odds.tie).toBeCloseTo(3 / 51);
    expect(callOdds(card('2'), [card('A'), card('K')])).toEqual({ higher: 0.5, lower: 0.5, tie: 0 });
    expect(callOdds(card('2'), [])).toEqual({ higher: 0, lower: 0, tie: 0 });
  });

  test('the better call takes the bigger side', () => {
    expect(betterCall({ higher: 0.8, lower: 0.15, tie: 0.05 })).toBe('higher');
    expect(betterCall({ higher: 0.1, lower: 0.85, tie: 0.05 })).toBe('lower');
  });

  test("a safe's bag is the ladder step it has reached", () => {
    expect(safeBag(safe({ clicks: 0 }))).toBe(0);
    expect(safeBag(safe({ clicks: 2 }))).toBe(250);
  });

  test('banked and cracked safes pay, jammed and open ones do not', () => {
    const safes = [
      safe({ id: 0, clicks: 1, status: 'banked' }),
      safe({ id: 1, clicks: 3, status: 'cracked' }),
      safe({ id: 2, clicks: 2, status: 'jammed' }),
      safe({ id: 3, clicks: 2, status: 'open' }),
    ];
    expect(tumblersScore(safes)).toBe(600);
  });
});
