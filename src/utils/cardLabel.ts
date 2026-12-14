import { Card } from '../types/card';

// Names a card by rank and suit (10H, QS): clip replays find cards by it, and it doubles as their testID
export const cardLabel = (card: Card) => `${card.rank}${card.suit[0].toUpperCase()}`;
