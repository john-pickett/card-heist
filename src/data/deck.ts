import { Card, Rank, Suit } from '../types/card';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function createDeck(): Card[] {
  return SUITS.flatMap(suit =>
    RANKS.map(rank => ({
      suit,
      rank,
      id: `${rank}-${suit}`,
    }))
  );
}

export function shuffleDeck<T>(deck: T[]): T[] {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

const MAX_LUCKY_SHUFFLES = 500;

// Reshuffles until the deal is lucky enough, giving up after a while so a deal always comes
export function shuffleUntil(deck: Card[], isLucky: (shuffled: Card[]) => boolean): Card[] {
  let shuffled = shuffleDeck(deck);
  for (let i = 1; i < MAX_LUCKY_SHUFFLES && !isLucky(shuffled); i++) shuffled = shuffleDeck(deck);
  return shuffled;
}
