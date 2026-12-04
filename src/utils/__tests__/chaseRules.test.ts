import { Card, Rank, Suit } from '../../types/card';
import { beats, followerWins, isTopCard, legalPlays, policeChoice, rankValue, trumpForTrick } from '../chaseRules';

const SUIT: Record<string, Suit> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
function card(spec: string): Card {
  const rank = spec.slice(0, -1) as Rank;
  const suit = SUIT[spec.slice(-1)];
  return { rank, suit, id: `${rank}-${suit}` };
}
const held = (spec: string) => (spec ? spec.split(' ').map(s => ({ card: card(s) })) : []);
const ids = (cards: { card: Card }[]) => cards.map(c => `${c.card.rank}${c.card.suit[0]}`);

const choose = (hand: string, opts: { led?: string; trump?: Suit; played?: string; playerVoids?: Suit[] } = {}) => {
  const choice = policeChoice({
    hand: held(hand),
    led: opts.led ? card(opts.led) : null,
    trump: opts.trump ?? 'spades',
    played: opts.played ? opts.played.split(' ').map(card) : [],
    playerVoids: opts.playerVoids ?? [],
  });
  return `${choice.card.rank}${choice.card.suit[0]}`;
};

describe('chase rules', () => {
  test('aces are high', () => {
    expect(rankValue(card('Ah'))).toBeGreaterThan(rankValue(card('Kh')));
    expect(rankValue(card('2h'))).toBe(2);
  });

  test('the route changes every three tricks and holds on its last suit', () => {
    const route: Suit[] = ['hearts', 'clubs', 'spades', 'diamonds'];
    expect([1, 3, 4, 6, 7, 9, 10, 12].map(t => trumpForTrick(route, t))).toEqual([
      'hearts',
      'hearts',
      'clubs',
      'clubs',
      'spades',
      'spades',
      'diamonds',
      'diamonds',
    ]);
  });

  test('you must follow suit when you can', () => {
    expect(ids(legalPlays(held('2h 9h Ks'), card('5h')))).toEqual(['2h', '9h']);
    expect(ids(legalPlays(held('Ks 3c'), card('5h')))).toEqual(['Ks', '3c']);
    expect(ids(legalPlays(held('Ks 3c'), null))).toEqual(['Ks', '3c']);
  });

  test('higher of the led suit wins, trump beats any side suit, off-suit loses', () => {
    expect(beats(card('9h'), card('5h'), 'spades')).toBe(true);
    expect(beats(card('4h'), card('5h'), 'spades')).toBe(false);
    expect(beats(card('2s'), card('Ah'), 'spades')).toBe(true);
    expect(beats(card('Ac'), card('2h'), 'spades')).toBe(false);
    expect(followerWins(card('Kh'), card('3s'), 'spades')).toBe(true);
  });

  test('a top card has nothing higher out of sight', () => {
    expect(isTopCard(card('Ah'), new Set())).toBe(true);
    expect(isTopCard(card('Kh'), new Set())).toBe(false);
    expect(isTopCard(card('Kh'), new Set(['A-hearts']))).toBe(true);
    expect(isTopCard(card('Qh'), new Set(['A-hearts']))).toBe(false);
  });
});

describe('police AI', () => {
  test('wins as cheaply as it can when following', () => {
    expect(choose('3h 9h Kh', { led: '7h' })).toBe('9h');
  });

  test('throws its lowest card of the suit when it cannot win', () => {
    expect(choose('3h 5h', { led: 'Qh' })).toBe('3h');
  });

  test('trumps in with its lowest trump when void in the led suit', () => {
    expect(choose('Ks 4s 2c', { led: 'Ah', trump: 'spades' })).toBe('4s');
  });

  test('without a trump it sheds from its shortest side suit', () => {
    expect(choose('2c 3c 9d', { led: 'Ah', trump: 'spades' })).toBe('9d');
  });

  test('leads its highest sure winner outside trump', () => {
    expect(choose('Ah Kc 5d', { trump: 'spades', played: 'Ac' })).toBe('Ah');
  });

  test('keeps sure winners away from suits you have shown void in', () => {
    expect(choose('Ah 4d 7d', { trump: 'spades', playerVoids: ['hearts'] })).toBe('4d');
  });

  test('cashes a top trump when no side-suit winner is safe', () => {
    expect(choose('As 6d 4c', { trump: 'spades' })).toBe('As');
  });

  test('otherwise leads low from its longest side suit', () => {
    expect(choose('Qd 5d 9d Kc 3s', { trump: 'spades' })).toBe('5d');
  });
});
