import { Card, Rank } from '../types/card';
import { PokerHand } from '../types/jewelCases';

export const POKER_HAND_ORDER: PokerHand[] = [
  'nothing',
  'pair',
  'two-pair',
  'three-kind',
  'straight',
  'flush',
  'full-house',
  'four-kind',
  'straight-flush',
  'five-kind',
  'royal-flush',
];

export const POKER_HAND_LABELS: Record<PokerHand, string> = {
  nothing: 'Nothing',
  pair: 'Pair',
  'two-pair': 'Two Pair',
  'three-kind': 'Three of a Kind',
  straight: 'Straight',
  flush: 'Flush',
  'full-house': 'Full House',
  'four-kind': 'Four of a Kind',
  'straight-flush': 'Straight Flush',
  'five-kind': 'Five of a Kind',
  'royal-flush': 'Royal Flush',
};

// Gold per case; tune with the sim
export const JEWEL_PAYTABLE: Record<PokerHand, number> = {
  nothing: 60,
  pair: 190,
  'two-pair': 375,
  'three-kind': 550,
  straight: 800,
  flush: 1000,
  'full-house': 1250,
  'four-kind': 1900,
  'straight-flush': 3000,
  'five-kind': 3500,
  'royal-flush': 6000,
};

// The Appraiser (job modifier): Two Pair pays like a Pair
export function jewelHandGold(hand: PokerHand, appraiser = false): number {
  return JEWEL_PAYTABLE[appraiser && hand === 'two-pair' ? 'pair' : hand];
}

const RANK_VALUE: Record<Rank, number> = {
  A: 14, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, J: 11, Q: 12, K: 13,
};

export function handRankIndex(hand: PokerHand): number {
  return POKER_HAND_ORDER.indexOf(hand);
}

function split(cards: Card[], deucesWild: boolean) {
  const wilds = deucesWild ? cards.filter(c => c.rank === '2').length : 0;
  const natural = deucesWild ? cards.filter(c => c.rank !== '2') : cards;
  return { wilds, natural };
}

// Distinct natural ranks fit inside some 5-long window (Ace counts high or low)
function fitsWindow(values: number[], minInWindow: number): boolean {
  const withLowAce = values.flatMap(v => (v === 14 ? [14, 1] : [v]));
  for (let low = 1; low <= 10; low++) {
    const inWindow = new Set(withLowAce.filter(v => v >= low && v <= low + 4));
    if (inWindow.size >= minInWindow) return true;
  }
  return false;
}

export function evaluateHand(cards: Card[], deucesWild = false): PokerHand {
  const { wilds, natural } = split(cards, deucesWild);
  const counts = new Map<number, number>();
  for (const c of natural) counts.set(RANK_VALUE[c.rank], (counts.get(RANK_VALUE[c.rank]) ?? 0) + 1);
  const sorted = [...counts.values()].sort((a, b) => b - a);
  const c1 = sorted[0] ?? 0;
  const c2 = sorted[1] ?? 0;
  const values = [...counts.keys()];
  const distinct = values.length === natural.length;
  const oneSuit = natural.every(c => c.suit === natural[0]?.suit);
  const straight = distinct && fitsWindow(values, natural.length);
  const royal = distinct && values.every(v => v >= 10);

  if (c1 + wilds >= 5) return 'five-kind';
  if (oneSuit && straight && royal) return 'royal-flush';
  if (oneSuit && straight) return 'straight-flush';
  if (c1 + wilds >= 4) return 'four-kind';
  if ((wilds === 0 && c1 === 3 && c2 === 2) || (wilds === 1 && c1 === 2 && c2 === 2)) return 'full-house';
  if (oneSuit) return 'flush';
  if (straight) return 'straight';
  if (c1 + wilds >= 3) return 'three-kind';
  if (wilds === 0 && c1 === 2 && c2 === 2) return 'two-pair';
  if (c1 + wilds >= 2) return 'pair';
  return 'nothing';
}

// Four cards toward a straight or a flush
export function isNearMiss(cards: Card[], deucesWild = false): boolean {
  const { wilds, natural } = split(cards, deucesWild);
  const suitCounts = new Map<string, number>();
  for (const c of natural) suitCounts.set(c.suit, (suitCounts.get(c.suit) ?? 0) + 1);
  if (Math.max(0, ...suitCounts.values()) + wilds >= 4) return true;
  const values = [...new Set(natural.map(c => RANK_VALUE[c.rank]))];
  return fitsWindow(values, Math.max(0, 4 - wilds));
}
