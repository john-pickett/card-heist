import { DISGUISE_BONUS_TIERS, DISGUISE_GRID_SIZE, DISGUISE_LANYARD_MULTIPLIER, DISGUISE_PASS_SCORE } from '../constants/casinoBalance';
import { Card } from '../types/card';
import { DisguiseLine, DisguiseLineRef } from '../types/disguise';
import { PokerHand } from '../types/jewelCases';
import { evaluateHand } from './pokerHands';

// American Poker Squares scoring
export const DISGUISE_POINTS: Record<PokerHand, number> = {
  nothing: 0,
  pair: 2,
  'two-pair': 5,
  'three-kind': 10,
  straight: 15,
  flush: 20,
  'full-house': 25,
  'four-kind': 50,
  'straight-flush': 75,
  'five-kind': 0,
  'royal-flush': 100,
};

const N = DISGUISE_GRID_SIZE;

export const rowCells = (row: number): number[] => Array.from({ length: N }, (_, col) => row * N + col);
export const columnCells = (col: number): number[] => Array.from({ length: N }, (_, row) => row * N + col);

export function scoreLine(cards: Card[]): { hand: PokerHand; points: number } {
  const hand = evaluateHand(cards);
  return { hand, points: DISGUISE_POINTS[hand] };
}

// Scores every full row and column; the VIP Lanyard's line scores double
export function scoreGrid(grid: (Card | null)[], lanyard: DisguiseLineRef | null = null): DisguiseLine[] {
  const lines: DisguiseLine[] = [];
  const add = (kind: DisguiseLine['kind'], index: number, cells: number[]) => {
    const cards = cells.map(i => grid[i]);
    if (cards.some(c => c === null)) return;
    const { hand, points } = scoreLine(cards as Card[]);
    const doubled = lanyard?.kind === kind && lanyard.index === index;
    lines.push({ kind, index, hand, points: doubled ? points * DISGUISE_LANYARD_MULTIPLIER : points, ...(doubled ? { doubled } : {}) });
  };
  for (let i = 0; i < N; i++) add('row', i, rowCells(i));
  for (let i = 0; i < N; i++) add('column', i, columnCells(i));
  return lines;
}

export const passesDisguise = (score: number, passScore = DISGUISE_PASS_SCORE): boolean => score >= passScore;

export function disguiseBaseBonus(score: number, timedOut: boolean, passScore = DISGUISE_PASS_SCORE): number {
  if (timedOut || !passesDisguise(score, passScore)) return 0;
  const over = score - passScore;
  return DISGUISE_BONUS_TIERS.find(t => over >= t.minOver)?.bonus ?? 0;
}
