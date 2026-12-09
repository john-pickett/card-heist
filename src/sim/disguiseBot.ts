import { DISGUISE_GRID_SIZE } from '../constants/casinoBalance';
import { disguiseRemainingMs, useDisguiseStore } from '../store/disguiseStore';
import { useInventoryStore } from '../store/inventoryStore';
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
  toolsUsed: string[];
}

// Second Look throws back a card that helps no line this much
const SECOND_LOOK_BELOW = 0.5;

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

function bestCellFor(card: Card): { cell: number; gain: number } {
  const cards = store().grid.map(c => c?.card ?? null);
  const empty = cards.flatMap((c, i) => (c === null ? [i] : []));
  let best = { cell: empty[0], gain: -Infinity };
  for (const cell of empty) {
    const gain = placementGain(cards, cell, card);
    if (gain > best.gain) best = { cell, gain };
  }
  return best;
}

function bestCell(): { cell: number; gain: number } {
  return bestCellFor(store().current!.card);
}

function chooseCell(profile: DisguiseProfile): number {
  if (profile.strategy === 'random' || Math.random() < profile.mistakeChance) {
    const empty = store().grid.flatMap((c, i) => (c === null ? [i] : []));
    return empty[Math.floor(Math.random() * empty.length)];
  }
  return bestCell().cell;
}

const owns = (id: string) => useInventoryStore.getState().items.some(e => e.itemId === id && e.quantity > 0);

// Rehearsal and Forged Papers are left alone: this bot places one card at a time and never plans ahead
export function playDisguise(profile: DisguiseProfile, clock: SimClock): DisguiseBotResult {
  const toolsUsed: string[] = [];
  const useTool = (id: string, apply: () => boolean) => {
    if (owns(id) && apply()) {
      useInventoryStore.getState().removeItem(id);
      toolsUsed.push(id);
    }
  };
  // Every line is alike before the deal, so the lanyard goes on the first row
  if (store().lanyardPending) store().chooseLanyardLine({ kind: 'row', index: 0 });

  while (store().phase === 'idle' || store().phase === 'playing') {
    clock.advance(jitter(profile.placeMs));
    const s = store();
    if (s.freezeUntilMs !== null && clock.now() >= s.freezeUntilMs) store().endTimeFreeze();
    if (store().phase === 'playing') {
      const cellsLeft = store().grid.filter(c => c === null).length;
      const needMs = cellsLeft * profile.placeMs;
      if (disguiseRemainingMs(store(), clock.now()) < needMs) {
        if (store().freezeUntilMs === null) useTool('time-freeze', () => store().activateTimeFreeze());
        if (disguiseRemainingMs(store(), clock.now()) < needMs) useTool('false-alarm', () => store().activateFalseAlarm());
      }
      if (store().freezeUntilMs === null && disguiseRemainingMs(store(), clock.now()) <= 0) {
        store().timeoutGame();
        break;
      }
    }
    if (profile.strategy !== 'random' && store().grid.some(c => c === null) && bestCell().gain < SECOND_LOOK_BELOW) {
      useTool('second-look', () => store().activateSecondLook());
    }
    store().placeCard(chooseCell(profile));
    // Velvet's Sleight Glove sends a weak next card to the bottom of the shoe
    const after = store();
    if (after.gloveReady && profile.strategy !== 'random' && after.deck.length > 1 && after.grid.filter(c => c === null).length > 1
      && bestCellFor(after.deck[0].card).gain < SECOND_LOOK_BELOW) {
      store().activateSleightGlove();
    }
  }
  const { phase, score, startTime, endTime } = store();
  return {
    completed: phase === 'done',
    timedOut: phase === 'timeout',
    score,
    elapsedMs: phase === 'done' && startTime !== null && endTime !== null ? endTime - startTime : null,
    toolsUsed,
  };
}
