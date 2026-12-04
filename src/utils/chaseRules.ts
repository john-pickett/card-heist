import { CHASE_TRICKS_PER_ROUTE } from '../constants/casinoBalance';
import { Card, Rank, Suit } from '../types/card';

type Held = { card: Card };

// Aces are high in a trick
const RANK_VALUE: Record<Rank, number> = {
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};

export const rankValue = (card: Card): number => RANK_VALUE[card.rank];

export function trumpForTrick(route: Suit[], trickNumber: number): Suit {
  const stretch = Math.floor((trickNumber - 1) / CHASE_TRICKS_PER_ROUTE);
  return route[Math.min(route.length - 1, stretch)];
}

export function legalPlays<T extends Held>(hand: T[], led: Card | null): T[] {
  if (!led) return hand;
  const following = hand.filter(c => c.card.suit === led.suit);
  return following.length > 0 ? following : hand;
}

// Whether `challenger`, played after `current`, takes the trick from it
export function beats(challenger: Card, current: Card, trump: Suit): boolean {
  if (challenger.suit === current.suit) return rankValue(challenger) > rankValue(current);
  return challenger.suit === trump;
}

export function followerWins(led: Card, follow: Card, trump: Suit): boolean {
  return beats(follow, led, trump);
}

const byRank = <T extends Held>(a: T, b: T) => rankValue(a.card) - rankValue(b.card);
const lowest = <T extends Held>(cards: T[]): T => [...cards].sort(byRank)[0];
const highest = <T extends Held>(cards: T[]): T => [...cards].sort(byRank)[cards.length - 1];

const RANKS = Object.keys(RANK_VALUE) as Rank[];

// No higher card of its suit is still out of sight; `known` holds card ids already seen
export function isTopCard(card: Card, known: Set<string>): boolean {
  return RANKS.every(rank => RANK_VALUE[rank] <= rankValue(card) || known.has(`${rank}-${card.suit}`));
}

export interface PoliceView<T extends Held> {
  hand: T[];
  led: Card | null;
  trump: Suit;
  played: Card[];
  playerVoids: Suit[];
}

// Deterministic so players can learn its habits: win cheaply, cash sure winners, keep away from your voids
export function policeChoice<T extends Held>(view: PoliceView<T>): T {
  const { hand, led, trump, played, playerVoids } = view;
  if (led) {
    const legal = legalPlays(hand, led);
    const winners = legal.filter(c => beats(c.card, led, trump));
    if (winners.length > 0) return lowest(winners);
    if (legal.some(c => c.card.suit === led.suit)) return lowest(legal);
    // Can't follow or win: shed from the shortest side suit to open a void for later
    const offTrump = legal.filter(c => c.card.suit !== trump);
    if (offTrump.length === 0) return lowest(legal);
    const suitCount = (suit: Suit) => offTrump.filter(c => c.card.suit === suit).length;
    return [...offTrump].sort((a, b) => suitCount(a.card.suit) - suitCount(b.card.suit) || byRank(a, b))[0];
  }

  const known = new Set([...hand.map(c => c.card.id), ...played.map(c => c.id)]);
  const sureWinners = hand.filter(c => isTopCard(c.card, known));
  const safeCash = sureWinners.filter(c => c.card.suit !== trump && !playerVoids.includes(c.card.suit));
  if (safeCash.length > 0) return highest(safeCash);
  const trumpWinners = sureWinners.filter(c => c.card.suit === trump);
  if (trumpWinners.length > 0) return highest(trumpWinners);

  const bySuit = new Map<Suit, T[]>();
  for (const c of hand) {
    if (c.card.suit === trump || playerVoids.includes(c.card.suit)) continue;
    bySuit.set(c.card.suit, [...(bySuit.get(c.card.suit) ?? []), c]);
  }
  const longest = [...bySuit.values()].sort((a, b) => b.length - a.length)[0];
  return lowest(longest ?? hand);
}
