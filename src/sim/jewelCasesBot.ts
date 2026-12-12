import { useJewelCasesStore } from '../store/jewelCasesStore';
import { Card, Rank } from '../types/card';
import { evaluateHand, handRankIndex } from '../utils/pokerHands';
import { PokerHand } from '../types/jewelCases';
import { JewelCasesProfile } from './profiles';

export interface JewelCasesBotResult {
  draws: number;
}

const MAX_STEPS = 50;
const HIGH_RANKS: Rank[] = ['J', 'Q', 'K', 'A'];
const RANK_ORDER: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const PAT_HANDS: PokerHand[] = ['straight', 'flush', 'full-house', 'straight-flush', 'five-kind', 'royal-flush'];

const store = () => useJewelCasesStore.getState();

function rankCounts(cards: Card[]): Map<Rank, number> {
  const counts = new Map<Rank, number>();
  for (const c of cards) counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1);
  return counts;
}

function flushDraw(cards: Card[], wild: boolean): boolean[] | null {
  for (const suit of ['spades', 'hearts', 'diamonds', 'clubs'] as const) {
    const keep = cards.map(c => c.suit === suit || (wild && c.rank === '2'));
    if (keep.filter(Boolean).length >= 4) return keep;
  }
  return null;
}

function straightDraw(cards: Card[]): boolean[] | null {
  for (let skip = 0; skip < cards.length; skip++) {
    const rest = cards.filter((_, i) => i !== skip);
    if (new Set(rest.map(c => c.rank)).size === 4 && spansFive(rest)) {
      return cards.map((_, i) => i !== skip);
    }
  }
  return null;
}

function spansFive(cards: Card[]): boolean {
  const values = cards.map(c => RANK_ORDER.indexOf(c.rank) + 1);
  const withHighAce = values.map(v => (v === 1 ? 14 : v));
  const fits = (vs: number[]) => Math.max(...vs) - Math.min(...vs) <= 4;
  return fits(values) || fits(withHighAce);
}

// Hold flags for a hand, by skill
export function chooseHolds(cards: Card[], strategy: JewelCasesProfile['strategy'], wild: boolean): boolean[] {
  const made = evaluateHand(cards, wild);
  const counts = rankCounts(cards);
  const keepRanks = (pred: (rank: Rank, n: number) => boolean) => cards.map(c => pred(c.rank, counts.get(c.rank)!) || (wild && c.rank === '2'));

  if (PAT_HANDS.includes(made)) return cards.map(() => true);
  if (handRankIndex(made) >= handRankIndex('pair')) {
    const paired = keepRanks((rank, n) => n >= 2 && !(wild && rank === '2'));
    if (paired.some(Boolean)) return paired;
  }
  if (strategy === 'pairs-only') return cards.map(c => wild && c.rank === '2');

  const flush = flushDraw(cards, wild);
  if (flush) return flush;
  const straight = straightDraw(cards);
  if (straight) return straight;
  if (strategy === 'sharp') {
    const wilds = cards.map(c => wild && c.rank === '2');
    if (wilds.some(Boolean)) return wilds;
  }
  const high = cards.map(c => HIGH_RANKS.includes(c.rank));
  if (high.filter(Boolean).length <= 2) return high;
  return cards.map(() => false);
}

function applyHolds(holds: boolean[]) {
  const current = store().cases[store().caseIndex];
  holds.forEach((h, i) => {
    if (current.held[i] !== h) store().toggleHold(i);
  });
}

export function playJewelCases(profile: JewelCasesProfile): JewelCasesBotResult {
  let draws = 0;
  for (let step = 0; step < MAX_STEPS && store().phase !== 'done'; step++) {
    if (store().phase === 'revealed') {
      // Morrow's Velvet Tray redraws a case that came out with nothing
      const result = store().cases[store().caseIndex].result;
      if (result !== null && handRankIndex(result) < handRankIndex('pair') && store().activateVelvetTray()) continue;
      store().nextCase();
      continue;
    }
    const { cases, caseIndex, pasteSwapActive } = store();
    const cards = cases[caseIndex].hand.map(c => c.card);
    applyHolds(chooseHolds(cards, profile.strategy, pasteSwapActive));
    store().draw();
    draws++;
  }
  return { draws };
}
