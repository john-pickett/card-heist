import { DISGUISE_GRID_SIZE } from '../constants/casinoBalance';
import { disguiseRemainingMs, useDisguiseStore } from '../store/disguiseStore';
import { Card, Rank } from '../types/card';
import { columnCells, rowCells, scoreLine } from '../utils/disguiseRules';
import { SimClock } from './clock';
import { DisguiseProfile } from './profiles';
import { jitter } from './rng';

export interface DisguiseBotResult {
  completed: boolean;
  timedOut: boolean;
  score: number;
  elapsedMs: number | null;
}

const N = DISGUISE_GRID_SIZE;
const store = () => useDisguiseStore.getState();

const RANK_ORDER: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const rankIndex = (rank: Rank) => RANK_ORDER.indexOf(rank) + 1;

// How much each extra card in a one-suit or straight-ready line is worth on the way to five
const FLUSH_DRAW = [0, 0.5, 2, 5, 10];
const STRAIGHT_DRAW = [0, 0.3, 1.2, 3, 6];
const RANK_DRAW: Record<string, number> = { '2': 1.5, '3': 3, '2,2': 3 };

const straightValues = (c: Card) => (c.rank === 'A' ? [1, 14] : [rankIndex(c.rank)]);

function straightReady(cards: Card[]): boolean {
  if (new Set(cards.map(c => c.rank)).size !== cards.length) return false;
  for (let low = 1; low <= 10; low++) {
    if (cards.every(c => straightValues(c).some(v => v >= low && v <= low + 4))) return true;
  }
  return false;
}

// What a partial line looks worth: what it already makes plus what it could still become
export function lineEstimate(cards: Card[]): number {
  if (cards.length === N) return scoreLine(cards).points;
  if (cards.length === 0) return 0;
  const free = N - cards.length;
  const counts = new Map<Rank, number>();
  for (const c of cards) counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1);
  const pattern = [...counts.values()].filter(n => n > 1).sort((a, b) => b - a);
  const made =
    pattern[0] === 4 ? 50 : pattern[0] === 3 && pattern[1] === 2 ? 25 : pattern[0] === 3 ? 10 : pattern.length === 2 ? 5 : pattern[0] === 2 ? 2 : 0;
  const rankLine = made + (RANK_DRAW[pattern.join(',')] ?? 0) * free;
  const flushLine = cards.every(c => c.suit === cards[0].suit) ? FLUSH_DRAW[cards.length] : 0;
  const straightLine = straightReady(cards) ? STRAIGHT_DRAW[cards.length] : 0;
  return Math.max(rankLine, flushLine, straightLine, flushLine + straightLine * 0.5);
}

function lineCards(grid: (Card | null)[], cells: number[]): Card[] {
  return cells.map(i => grid[i]).filter((c): c is Card => c !== null);
}

function placementGain(grid: (Card | null)[], cell: number, card: Card): number {
  const row = rowCells(Math.floor(cell / N));
  const column = columnCells(cell % N);
  let gain = 0;
  for (const cells of [row, column]) {
    const before = lineCards(grid, cells);
    gain += lineEstimate([...before, card]) - lineEstimate(before);
  }
  return gain;
}

function chooseCell(profile: DisguiseProfile): number {
  const { grid, current } = store();
  const cards = grid.map(c => c?.card ?? null);
  const empty = cards.flatMap((c, i) => (c === null ? [i] : []));
  if (profile.strategy === 'random' || Math.random() < profile.mistakeChance) {
    return empty[Math.floor(Math.random() * empty.length)];
  }
  let best = empty[0];
  let bestGain = -Infinity;
  for (const cell of empty) {
    const gain = placementGain(cards, cell, current!.card);
    if (gain > bestGain) {
      best = cell;
      bestGain = gain;
    }
  }
  return best;
}

export function playDisguise(profile: DisguiseProfile, clock: SimClock): DisguiseBotResult {
  while (store().phase === 'idle' || store().phase === 'playing') {
    clock.advance(jitter(profile.placeMs));
    if (store().phase === 'playing' && disguiseRemainingMs(store(), clock.now()) <= 0) {
      store().timeoutGame();
      break;
    }
    store().placeCard(chooseCell(profile));
  }
  const { phase, score, startTime, endTime } = store();
  return {
    completed: phase === 'done',
    timedOut: phase === 'timeout',
    score,
    elapsedMs: phase === 'done' && startTime !== null && endTime !== null ? endTime - startTime : null,
  };
}
