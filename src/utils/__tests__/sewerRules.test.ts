import {
  SEWER_FINGERS_ACE_DEPTH,
  SEWER_MOVES_PER_POLICE_SECTION,
  SEWER_POLICE_START_GAP,
} from '../../constants/museumBalance';
import { seedGlobalRandom } from '../../sim/rng';
import { Rank, Suit } from '../../types/card';
import { SewerBoard, SewerCard, SewerMove } from '../../types/sewerTunnels';
import {
  autoHome,
  boardKey,
  canStack,
  dealSewer,
  hasEscaped,
  homeCount,
  isCaught,
  isLegalMove,
  legalTargets,
  legalMoves,
  maxMoveSize,
  movableRun,
  playMove,
  policeSection,
  searchSewer,
  SewerRace,
  SEWER_TOTAL_CARDS,
  solveSewer,
  stepRace,
} from '../sewerRules';

const SUIT: Record<string, Suit> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
let n = 0;
function c(spec: string): SewerCard {
  const rank = spec.slice(0, -1) as Rank;
  const suit = SUIT[spec.slice(-1)];
  return { instanceId: `t-${++n}-${spec}`, card: { rank, suit, id: `${rank}-${suit}` } };
}
const col = (spec: string) => (spec ? spec.split(' ').map(c) : []);

function board(columns: string[], cells: (string | null)[] = [null, null, null], home: Partial<Record<Suit, number>> = {}): SewerBoard {
  return {
    columns: columns.map(col),
    cells: cells.map(x => (x ? c(x) : null)),
    foundations: { spades: 0, hearts: 0, diamonds: 0, clubs: 0, ...home },
  };
}

const race = (overrides: Partial<SewerRace> = {}): SewerRace => ({
  policeSteps: 0,
  bonusSections: 0,
  smokeMovesLeft: 0,
  movesPerSection: SEWER_MOVES_PER_POLICE_SECTION,
  ...overrides,
});

const fromCol = (index: number, count = 1) => ({ kind: 'column' as const, index, count });
const move = (from: { kind: 'column' | 'cell'; index: number; count?: number }, to: SewerMove['to']): SewerMove => ({
  from: { kind: from.kind, index: from.index },
  to,
  count: from.count ?? 1,
});

const allHome = { spades: 8, hearts: 8, diamonds: 8, clubs: 8 };

describe('sewerRules', () => {
  test('a card stacks on one rank higher of the other color', () => {
    expect(canStack(c('5h').card, c('6s').card)).toBe(true);
    expect(canStack(c('5h').card, c('6d').card)).toBe(false);
    expect(canStack(c('5h').card, c('7s').card)).toBe(false);
  });

  test('the dealt deck is the 32 cards A–8 in six columns, with free cells and nothing home except what was freed', () => {
    const restore = seedGlobalRandom(7);
    const b = dealSewer(3);
    restore();
    const cards = [...b.columns.flat(), ...b.cells.filter((x): x is SewerCard => x !== null)];
    expect(b.columns).toHaveLength(6);
    expect(b.cells).toHaveLength(3);
    expect(cards.length + homeCount(b)).toBe(SEWER_TOTAL_CARDS);
    expect(new Set(cards.map(x => x.card.id)).size).toBe(cards.length);
    expect(cards.every(x => ['A', '2', '3', '4', '5', '6', '7', '8'].includes(x.card.rank))).toBe(true);
  });

  test('Fingers deals: no ace sits under more than the allowed number of other cards', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const restore = seedGlobalRandom(seed);
      const b = dealSewer(3, true);
      restore();
      for (const column of b.columns) {
        column.forEach((x, i) => {
          if (x.card.rank !== 'A') return;
          const above = column.slice(i + 1).filter(y => y.card.rank !== 'A').length;
          expect(above).toBeLessThanOrEqual(SEWER_FINGERS_ACE_DEPTH);
        });
      }
    }
  });

  test('movable runs and how many cards can move at once', () => {
    expect(movableRun(col('2s 8d 7c 6h'))).toBe(3);
    expect(movableRun(col('6h 6s'))).toBe(1);
    expect(movableRun([])).toBe(0);
    const b = board(['8s', '', '7h', ''], [null, '8d', null]);
    expect(maxMoveSize(b, false)).toBe(3 * 4);
    expect(maxMoveSize(b, true)).toBe(3 * 2);
  });

  test('legal moves to a foundation, a free cell and a column', () => {
    const b = board(['3c 2h', '5s Ad', '3s'], [null, '4c', null], { hearts: 1 });
    expect(isLegalMove(b, move(fromCol(0), { kind: 'foundation' }))).toBe(true);
    expect(isLegalMove(b, move(fromCol(1), { kind: 'foundation' }))).toBe(true);
    expect(isLegalMove(b, move(fromCol(2), { kind: 'foundation' }))).toBe(false);
    expect(isLegalMove(b, move(fromCol(2), { kind: 'cell', index: 0 }))).toBe(true);
    expect(isLegalMove(b, move(fromCol(2), { kind: 'cell', index: 1 }))).toBe(false);
    expect(isLegalMove(b, move({ kind: 'cell', index: 1 }, { kind: 'cell', index: 0 }))).toBe(false);
    expect(isLegalMove(b, move(fromCol(0), { kind: 'column', index: 2 }))).toBe(true);
    expect(isLegalMove(b, move(fromCol(0), { kind: 'column', index: 0 }))).toBe(false);
  });

  test('a run is limited by the free cells and empty columns', () => {
    // Two free cells and a second empty column: (2 + 1) × 2 = 6
    const run = board(['8s 7h 6c 5h 4s', '', '', '2d'], [null, null, '8d']);
    expect(isLegalMove(run, move(fromCol(0, 4), { kind: 'column', index: 1 }))).toBe(true);
    // One free cell and only the target empty: 2
    const tight = board(['8s 7h 6c 5h 4s', '', 'Ad', '2d'], [null, '8d', '8c']);
    expect(isLegalMove(tight, move(fromCol(0, 2), { kind: 'column', index: 1 }))).toBe(true);
    expect(isLegalMove(tight, move(fromCol(0, 3), { kind: 'column', index: 1 }))).toBe(false);
    const full = board(['8s 7h 6c 5h 4s', '', 'Ad', '2d'], ['8d', '8c', '7d']);
    expect(isLegalMove(full, move(fromCol(0, 2), { kind: 'column', index: 1 }))).toBe(false);
    expect(isLegalMove(full, move(fromCol(0, 1), { kind: 'column', index: 1 }))).toBe(true);
  });

  test('a card goes home on its own only once nothing could still need it', () => {
    const blocked = autoHome(board(['3h'], [null, null, null], { hearts: 2, spades: 1, clubs: 1 }));
    expect(blocked.foundations.hearts).toBe(2);
    const safe = autoHome(board(['3h'], [null, null, null], { hearts: 2, spades: 2, clubs: 2 }));
    expect(safe.foundations.hearts).toBe(3);
    const chain = autoHome(board(['2h Ah', 'As'], ['2s', null, null]));
    expect(chain.foundations).toMatchObject({ hearts: 2, spades: 2 });
  });

  test('legal moves skip repeats of empty spots and moving a whole column into an empty one', () => {
    const b = board(['5h 4s', '', '', '6c'], [null, null, null]);
    const moves = legalMoves(b);
    expect(moves.filter(m => m.to.kind === 'column' && m.to.index === 2)).toHaveLength(0);
    expect(moves.filter(m => m.to.kind === 'cell' && m.to.index !== 0)).toHaveLength(0);
    expect(moves.some(m => m.from.kind === 'column' && m.from.index === 3 && m.to.kind === 'column' && m.to.index === 1)).toBe(false);
    expect(moves.some(m => m.from.kind === 'column' && m.from.index === 0 && m.count === 1 && m.to.kind === 'column' && m.to.index === 1)).toBe(true);
  });

  test('the race: police sections, getting caught and escaping', () => {
    expect(policeSection(0)).toBe(-SEWER_POLICE_START_GAP);
    expect(policeSection(SEWER_MOVES_PER_POLICE_SECTION * SEWER_POLICE_START_GAP)).toBe(0);
    const start = board(['5s'], [null, null, null]);
    expect(isCaught(start, race({ policeSteps: SEWER_MOVES_PER_POLICE_SECTION * SEWER_POLICE_START_GAP - 1 }))).toBe(false);
    expect(isCaught(start, race({ policeSteps: SEWER_MOVES_PER_POLICE_SECTION * SEWER_POLICE_START_GAP }))).toBe(true);
    expect(isCaught(start, race({ policeSteps: 99, movesPerSection: 100 }))).toBe(false);
    const out = board([], [null, null, null], allHome);
    expect(hasEscaped(out, 0)).toBe(true);
    expect(isCaught(out, race({ policeSteps: 999 }))).toBe(false);
    expect(hasEscaped(start, 8)).toBe(true);
  });

  test('sending a card home is free, and Smoke Bomb moves are free', () => {
    const toCell = move(fromCol(0), { kind: 'cell', index: 0 });
    const home = move(fromCol(0), { kind: 'foundation' });
    expect(stepRace(race(), home).policeSteps).toBe(0);
    expect(stepRace(race(), toCell).policeSteps).toBe(1);
    expect(stepRace(race({ smokeMovesLeft: 2 }), toCell)).toMatchObject({ policeSteps: 0, smokeMovesLeft: 1 });
  });

  test('the board key ignores the order of columns and cells', () => {
    const a = board(['5s 4h', '3c'], ['2d', null, null]);
    const b = board(['3c', '5s 4h'], [null, null, '2d']);
    expect(boardKey(a)).toBe(boardKey(b));
  });

  test('the solver finds a way out, and every move it gives is legal', () => {
    const start = board(['8s 7s 6s 5s 4s 3s 2s', '8h 7h 6h 5h 4h 3h 2h As', '8d 7d 6d 5d 4d 3d 2d Ad', '8c 7c 6c 5c 4c 3c Ac 2c', 'Ah', ''], [null, null, null]);
    const plan = solveSewer(autoHome(start), race(), 5_000);
    expect(plan).not.toBeNull();
    let b = autoHome(start);
    for (const m of plan!) {
      expect(isLegalMove(b, m)).toBe(true);
      b = playMove(b, m);
    }
    expect(homeCount(b)).toBe(SEWER_TOTAL_CARDS);
  });

  test('with the police one move away, the search reports no way out', () => {
    const start = board(['As 2s', 'Ah 2h'], [null, null, null]);
    const steps = SEWER_MOVES_PER_POLICE_SECTION * SEWER_POLICE_START_GAP - 1;
    const result = searchSewer(start, race({ policeSteps: steps }), 1_000);
    expect(result.escapes).toBe(false);
  });

  test('most fresh deals can be escaped by a full search', () => {
    let found = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const restore = seedGlobalRandom(seed);
      if (solveSewer(dealSewer(3), race(), 20_000)) found++;
      restore();
    }
    expect(found).toBeGreaterThanOrEqual(17);
  });

  test('legal targets for a selected card: home, empty cells and columns it stacks on', () => {
    const b = board(['3s 2h', '3c', '', '4d'], [null, '7s', null], { hearts: 1 });
    const targets = legalTargets(b, { kind: 'column', index: 0 }, 1);
    expect(targets).toEqual(
      expect.arrayContaining([{ kind: 'foundation' }, { kind: 'cell', index: 0 }, { kind: 'column', index: 1 }, { kind: 'column', index: 2 }]),
    );
    expect(targets).not.toContainEqual({ kind: 'cell', index: 1 });
    expect(targets).not.toContainEqual({ kind: 'column', index: 3 });
    expect(legalTargets(b, { kind: 'column', index: 0 }, 2)).toEqual([{ kind: 'column', index: 2 }, { kind: 'column', index: 3 }]);
  });
});
