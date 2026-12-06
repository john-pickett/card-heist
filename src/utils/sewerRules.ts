import {
  SEWER_CARDS_PER_SECTION,
  SEWER_COLUMNS,
  SEWER_FINGERS_ACE_DEPTH,
  SEWER_MOVES_PER_POLICE_SECTION,
  SEWER_POLICE_START_GAP,
  SEWER_RANKS,
  SEWER_SECTIONS,
} from '../constants/museumBalance';
import { shuffleDeck } from '../data/deck';
import { Card, Suit } from '../types/card';
import { SewerBoard, SewerCard, SewerMove, SewerSource, SewerTarget } from '../types/sewerTunnels';

export const SEWER_SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
export const SEWER_TOTAL_CARDS = SEWER_SUITS.length * SEWER_RANKS.length;

export const sewerRank = (card: Card): number => SEWER_RANKS.indexOf(card.rank) + 1;
const isRed = (suit: Suit) => suit === 'hearts' || suit === 'diamonds';

export const canStack = (moving: Card, onto: Card): boolean =>
  sewerRank(onto) === sewerRank(moving) + 1 && isRed(onto.suit) !== isRed(moving.suit);

let instanceCounter = 0;

const isAce = (c: SewerCard) => c.card.rank === 'A';

// An ace with more than SEWER_FINGERS_ACE_DEPTH other cards on top of it moves up to that depth
function liftAces(column: SewerCard[]): SewerCard[] {
  const result = [...column];
  for (const ace of column.filter(isAce)) {
    const above = result.slice(result.indexOf(ace) + 1).filter(c => !isAce(c)).length;
    if (above <= SEWER_FINGERS_ACE_DEPTH) continue;
    result.splice(result.indexOf(ace), 1);
    result.splice(result.length - SEWER_FINGERS_ACE_DEPTH, 0, ace);
  }
  return result;
}

// Deals the short deck into the columns. Fingers deals the aces near the top
export function dealSewer(cellCount: number, acesNearTop = false): SewerBoard {
  const cards: SewerCard[] = SEWER_SUITS.flatMap(suit =>
    SEWER_RANKS.map(rank => ({
      instanceId: `sw-${++instanceCounter}`,
      card: { suit, rank, id: `${rank}-${suit}` },
    })),
  );
  let columns: SewerCard[][] = Array.from({ length: SEWER_COLUMNS }, () => []);
  shuffleDeck(cards).forEach((card, i) => columns[i % SEWER_COLUMNS].push(card));
  if (acesNearTop) columns = columns.map(liftAces);
  const board: SewerBoard = {
    columns,
    cells: Array.from({ length: cellCount }, () => null),
    foundations: { spades: 0, hearts: 0, diamonds: 0, clubs: 0 },
  };
  return autoHome(board);
}

export const homeCount = (board: SewerBoard): number =>
  SEWER_SUITS.reduce((sum, suit) => sum + board.foundations[suit], 0);

export const playerSection = (board: SewerBoard, bonusSections: number): number =>
  Math.min(SEWER_SECTIONS, Math.floor(homeCount(board) / SEWER_CARDS_PER_SECTION) + bonusSections);

export const policeSection = (policeSteps: number, movesPerSection = SEWER_MOVES_PER_POLICE_SECTION): number =>
  Math.floor(policeSteps / movesPerSection) - SEWER_POLICE_START_GAP;

export const hasEscaped = (board: SewerBoard, bonusSections: number): boolean =>
  homeCount(board) === SEWER_TOTAL_CARDS || playerSection(board, bonusSections) >= SEWER_SECTIONS;

export const isCaught = (board: SewerBoard, race: SewerRace): boolean =>
  !hasEscaped(board, race.bonusSections) &&
  policeSection(race.policeSteps, race.movesPerSection) >= playerSection(board, race.bonusSections);

// Sending a card home is free; every other move counts for the police
export const countsForPolice = (move: SewerMove): boolean => move.to.kind !== 'foundation';

// How many cards on top of a column form a run you can move together
export function movableRun(column: SewerCard[]): number {
  if (column.length === 0) return 0;
  let run = 1;
  for (let i = column.length - 1; i > 0; i--) {
    if (!canStack(column[i].card, column[i - 1].card)) break;
    run++;
  }
  return run;
}

export function maxMoveSize(board: SewerBoard, toEmptyColumn: boolean): number {
  const freeCells = board.cells.filter(c => c === null).length;
  const emptyColumns = board.columns.filter(c => c.length === 0).length - (toEmptyColumn ? 1 : 0);
  return (freeCells + 1) * 2 ** Math.max(0, emptyColumns);
}

function cardsAt(board: SewerBoard, from: SewerSource, count: number): SewerCard[] | null {
  if (count < 1) return null;
  if (from.kind === 'cell') {
    const card = board.cells[from.index];
    return card && count === 1 ? [card] : null;
  }
  const column = board.columns[from.index];
  if (!column || count > movableRun(column)) return null;
  return column.slice(column.length - count);
}

export function isLegalMove(board: SewerBoard, move: SewerMove): boolean {
  const moving = cardsAt(board, move.from, move.count);
  if (!moving) return false;
  const base = moving[0].card;
  const { to } = move;
  switch (to.kind) {
    case 'foundation':
      return move.count === 1 && sewerRank(base) === board.foundations[base.suit] + 1;
    case 'cell':
      return move.from.kind === 'column' && move.count === 1 && board.cells[to.index] === null;
    case 'column': {
      if (move.from.kind === 'column' && move.from.index === to.index) return false;
      const target = board.columns[to.index];
      if (!target) return false;
      if (target.length === 0) return move.count <= maxMoveSize(board, true);
      return canStack(base, target[target.length - 1].card) && move.count <= maxMoveSize(board, false);
    }
  }
}

// Applies a legal move without sending anything home
export function applyMove(board: SewerBoard, move: SewerMove): SewerBoard {
  const columns = board.columns.map(c => [...c]);
  const cells = [...board.cells];
  const foundations = { ...board.foundations };
  let moving: SewerCard[];
  if (move.from.kind === 'cell') {
    moving = [cells[move.from.index]!];
    cells[move.from.index] = null;
  } else {
    const column = columns[move.from.index];
    moving = column.splice(column.length - move.count, move.count);
  }
  const to: SewerTarget = move.to;
  if (to.kind === 'foundation') foundations[moving[0].card.suit] = sewerRank(moving[0].card);
  else if (to.kind === 'cell') cells[to.index] = moving[0];
  else columns[to.index].push(...moving);
  return { columns, cells, foundations };
}

// A card goes home on its own once nothing could still need to stack on it
function safeHome(board: SewerBoard, card: Card): boolean {
  const rank = sewerRank(card);
  if (rank !== board.foundations[card.suit] + 1) return false;
  if (rank <= 2) return true;
  const opposite = SEWER_SUITS.filter(s => isRed(s) !== isRed(card.suit));
  return opposite.every(s => board.foundations[s] >= rank - 1);
}

export function autoHome(board: SewerBoard): SewerBoard {
  let current = board;
  for (;;) {
    const fromColumn = current.columns.findIndex(c => c.length > 0 && safeHome(current, c[c.length - 1].card));
    if (fromColumn !== -1) {
      current = applyMove(current, { from: { kind: 'column', index: fromColumn }, to: { kind: 'foundation' }, count: 1 });
      continue;
    }
    const fromCell = current.cells.findIndex(c => c !== null && safeHome(current, c.card));
    if (fromCell !== -1) {
      current = applyMove(current, { from: { kind: 'cell', index: fromCell }, to: { kind: 'foundation' }, count: 1 });
      continue;
    }
    return current;
  }
}

// A move plus whatever then goes home on its own; the store and the solver both use this
export const playMove = (board: SewerBoard, move: SewerMove): SewerBoard => autoHome(applyMove(board, move));

// Every useful legal move. Only the first empty cell and first empty column are offered, since the rest are the same
export function legalMoves(board: SewerBoard): SewerMove[] {
  const moves: SewerMove[] = [];
  const firstEmptyCell = board.cells.findIndex(c => c === null);
  const firstEmptyColumn = board.columns.findIndex(c => c.length === 0);
  const sources: SewerSource[] = [
    ...board.columns.map((_, index) => ({ kind: 'column' as const, index })),
    ...board.cells.map((_, index) => ({ kind: 'cell' as const, index })),
  ];

  for (const from of sources) {
    const run = from.kind === 'column' ? movableRun(board.columns[from.index]) : board.cells[from.index] ? 1 : 0;
    if (run === 0) continue;
    const add = (move: SewerMove) => {
      if (isLegalMove(board, move)) moves.push(move);
    };
    add({ from, to: { kind: 'foundation' }, count: 1 });
    if (from.kind === 'column' && firstEmptyCell !== -1) add({ from, to: { kind: 'cell', index: firstEmptyCell }, count: 1 });
    board.columns.forEach((target, index) => {
      if (from.kind === 'column' && from.index === index) return;
      if (target.length === 0) {
        if (index !== firstEmptyColumn) return;
        const sourceLength = from.kind === 'column' ? board.columns[from.index].length : 1;
        for (let count = 1; count <= run; count++) {
          // Moving a whole column into an empty one changes nothing
          if (from.kind === 'column' && count === sourceLength) continue;
          add({ from, to: { kind: 'column', index }, count });
        }
        return;
      }
      // The run climbs one rank per card, so only one depth can land on this target
      const count = sewerRank(target[target.length - 1].card) - sewerRank(topCard(board, from));
      if (count >= 1 && count <= run) add({ from, to: { kind: 'column', index }, count });
    });
  }
  return moves;
}

function topCard(board: SewerBoard, from: SewerSource): Card {
  if (from.kind === 'cell') return board.cells[from.index]!.card;
  const column = board.columns[from.index];
  return column[column.length - 1].card;
}

const code = (c: SewerCard) => `${c.card.rank}${c.card.suit[0]}`;

// The same position whatever order the columns and cells are in
export function boardKey(board: SewerBoard): string {
  const columns = board.columns.map(c => c.map(code).join('')).sort().join('|');
  const cells = board.cells.filter((c): c is SewerCard => c !== null).map(code).sort().join('');
  return `${columns}#${cells}`;
}

// Cards sitting above a lower card: each one has to move before that card goes home.
// Above a lower card of its own suit counts double, since that one is certain to be in the way
export function blockingCards(board: SewerBoard): number {
  let blocking = 0;
  for (const column of board.columns) {
    let lowestAny = Infinity;
    const lowestOfSuit: Partial<Record<Suit, number>> = {};
    for (const { card } of column) {
      const rank = sewerRank(card);
      if ((lowestOfSuit[card.suit] ?? Infinity) < rank) blocking += 1;
      else if (lowestAny < rank) blocking += 0.5;
      lowestAny = Math.min(lowestAny, rank);
      lowestOfSuit[card.suit] = Math.min(lowestOfSuit[card.suit] ?? Infinity, rank);
    }
  }
  return blocking;
}

export interface SewerRace {
  policeSteps: number;
  bonusSections: number;
  smokeMovesLeft: number;
  // Moves it takes the police to cover one section (Rat King slows them)
  movesPerSection: number;
}

interface Node {
  board: SewerBoard;
  race: SewerRace;
  move: SewerMove | null;
  parent: Node | null;
  priority: number;
}

export function stepRace(race: SewerRace, move: SewerMove): SewerRace {
  if (!countsForPolice(move)) return race;
  if (race.smokeMovesLeft > 0) return { ...race, smokeMovesLeft: race.smokeMovesLeft - 1 };
  return { ...race, policeSteps: race.policeSteps + 1 };
}

const heuristic = (board: SewerBoard) => (SEWER_TOTAL_CARDS - homeCount(board)) * 0.6 + blockingCards(board);

const pathTo = (node: Node): SewerMove[] => {
  const path: SewerMove[] = [];
  for (let n: Node | null = node; n?.move; n = n.parent) path.unshift(n.move);
  return path;
};

export interface SewerSearch {
  moves: SewerMove[];
  // True when the moves get all the way out; otherwise they lead to the most promising position found
  escapes: boolean;
}

// Best-first search for moves that get out before the police catch up, looking at no more than nodeLimit positions
export function searchSewer(board: SewerBoard, race: SewerRace, nodeLimit: number): SewerSearch {
  const heap = new MinHeap<Node>();
  const bestSteps = new Map<string, number>();
  const root: Node = { board, race, move: null, parent: null, priority: heuristic(board) };
  heap.push(root, root.priority);
  let best = root;
  let bestScore = Infinity;
  let expanded = 0;
  while (heap.size > 0 && expanded < nodeLimit) {
    const node = heap.pop()!;
    if (hasEscaped(node.board, node.race.bonusSections)) return { moves: pathTo(node), escapes: true };
    const score = heuristic(node.board);
    if (node !== root && score < bestScore) {
      best = node;
      bestScore = score;
    }
    expanded++;
    for (const move of legalMoves(node.board)) {
      const next = playMove(node.board, move);
      const race = stepRace(node.race, move);
      if (isCaught(next, race)) continue;
      const key = boardKey(next);
      const steps = race.policeSteps - race.smokeMovesLeft;
      if ((bestSteps.get(key) ?? Infinity) <= steps) continue;
      bestSteps.set(key, steps);
      const priority = steps * 0.5 + heuristic(next) * 2;
      heap.push({ board: next, race, move, parent: node, priority }, priority);
    }
  }
  return { moves: pathTo(best), escapes: false };
}

// A full way out, or null when none was found within the node limit
export function solveSewer(board: SewerBoard, race: SewerRace, nodeLimit: number): SewerMove[] | null {
  const result = searchSewer(board, race, nodeLimit);
  return result.escapes ? result.moves : null;
}

class MinHeap<T> {
  private items: { value: T; priority: number }[] = [];

  get size() {
    return this.items.length;
  }

  push(value: T, priority: number) {
    const items = this.items;
    items.push({ value, priority });
    let i = items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (items[parent].priority <= items[i].priority) break;
      [items[parent], items[i]] = [items[i], items[parent]];
      i = parent;
    }
  }

  pop(): T | undefined {
    const items = this.items;
    if (items.length === 0) return undefined;
    const top = items[0];
    const last = items.pop()!;
    if (items.length > 0) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const left = i * 2 + 1;
        const right = left + 1;
        let smallest = i;
        if (left < items.length && items[left].priority < items[smallest].priority) smallest = left;
        if (right < items.length && items[right].priority < items[smallest].priority) smallest = right;
        if (smallest === i) break;
        [items[smallest], items[i]] = [items[i], items[smallest]];
        i = smallest;
      }
    }
    return top.value;
  }
}

// Every place the selected cards can legally go
export function legalTargets(board: SewerBoard, from: SewerSource, count: number): SewerTarget[] {
  const targets: SewerTarget[] = [
    { kind: 'foundation' },
    ...board.cells.map((_, index) => ({ kind: 'cell' as const, index })),
    ...board.columns.map((_, index) => ({ kind: 'column' as const, index })),
  ];
  return targets.filter(to => isLegalMove(board, { from, to, count }));
}
