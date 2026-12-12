import {
  SEWER_MOVES_PER_POLICE_SECTION,
  SEWER_POLICE_START_GAP,
  SEWER_RAT_KING_MOVES_PER_SECTION,
  SEWER_SMOKE_BOMB_MOVES,
} from '../../constants/museumBalance';
import { seedGlobalRandom } from '../../sim/rng';
import { Rank, Suit } from '../../types/card';
import { SewerBoard, SewerCard, SewerMove } from '../../types/sewerTunnels';
import { homeCount, SEWER_TOTAL_CARDS } from '../../utils/sewerRules';
import { useInventoryStore } from '../inventoryStore';
import { policeGap, useSewerTunnelsStore } from '../sewerTunnelsStore';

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

// Spades and hearts are home to 2; the rest are still out
const BOARD = () => board(['8s 7d 3s', '4c 3h', '6d 5c', 'Ac 8h', '7s', '2c 6h'], [null, null, null], { spades: 2, hearts: 2 });

function resetStore(overrides = {}) {
  useSewerTunnelsStore.setState({
    phase: 'playing',
    board: BOARD(),
    policeSteps: 0,
    movesPerSection: SEWER_MOVES_PER_POLICE_SECTION,
    bonusSections: 0,
    movesMade: 0,
    closestGap: SEWER_POLICE_START_GAP + 1,
    smokeMovesLeft: 0,
    smokeBombActive: false,
    ratBaitActive: false,
    ratBaitReady: false,
    ratKingActive: false,
    fingersActive: false,
    ...overrides,
  });
}

const s = () => useSewerTunnelsStore.getState();
const toCell = (index: number): SewerMove => ({ from: { kind: 'column', index }, to: { kind: 'cell', index: 0 }, count: 1 });
const cardsInPlay = (b: SewerBoard) => b.columns.flat().length + b.cells.filter(x => x !== null).length;

describe('sewerTunnelsStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useInventoryStore.setState({ items: [] });
    resetStore();
  });

  test('initGame deals the whole short deck with three free cells and the normal police pace', () => {
    const restore = seedGlobalRandom(3);
    s().initGame();
    restore();
    expect(s().board.cells).toHaveLength(3);
    expect(cardsInPlay(s().board) + homeCount(s().board)).toBe(SEWER_TOTAL_CARDS);
    expect(s()).toMatchObject({ phase: 'playing', policeSteps: 0, movesMade: 0, movesPerSection: SEWER_MOVES_PER_POLICE_SECTION });
    expect(s().closestGap).toBe(policeGap(s()));
  });

  test('Smoke Bomb hides the first moves from the police and is used up; without it packed nothing changes', () => {
    s().initGame([], ['smoke-bomb']);
    expect(s().smokeMovesLeft).toBe(0);
    useInventoryStore.setState({ items: [{ itemId: 'smoke-bomb', quantity: 1 }] });
    s().initGame([], ['smoke-bomb']);
    expect(s()).toMatchObject({ smokeBombActive: true, smokeMovesLeft: SEWER_SMOKE_BOMB_MOVES });
    expect(useInventoryStore.getState().items.find(e => e.itemId === 'smoke-bomb')).toBeUndefined();
  });

  test('Rat Bait is packed ready and used up', () => {
    useInventoryStore.setState({ items: [{ itemId: 'rat-bait', quantity: 1 }] });
    s().initGame([], ['rat-bait']);
    expect(s()).toMatchObject({ ratBaitActive: true, ratBaitReady: true });
    expect(useInventoryStore.getState().items.find(e => e.itemId === 'rat-bait')).toBeUndefined();
  });

  test('Rat King slows the police and Fingers is recorded', () => {
    s().initGame(['rat-king', 'fingers']);
    expect(s()).toMatchObject({ ratKingActive: true, fingersActive: true, movesPerSection: SEWER_RAT_KING_MOVES_PER_SECTION });
  });

  test('an illegal move changes nothing', () => {
    const before = s().board;
    expect(s().makeMove({ from: { kind: 'column', index: 0 }, to: { kind: 'column', index: 1 }, count: 1 })).toBe(false);
    expect(s().board).toBe(before);
    expect(s().policeSteps).toBe(0);
  });

  test('a move counts for the police and anything freed goes home on its own', () => {
    // 3s on top of column 0 goes home by hand: free
    expect(s().makeMove({ from: { kind: 'column', index: 0 }, to: { kind: 'foundation' }, count: 1 })).toBe(true);
    expect(s().policeSteps).toBe(0);
    expect(s().board.foundations.spades).toBe(3);
    // 8h to a free cell counts, and frees the Ac, which goes home on its own
    expect(s().makeMove(toCell(3))).toBe(true);
    expect(s()).toMatchObject({ policeSteps: 1, movesMade: 1 });
    expect(s().board.foundations.clubs).toBe(1);
  });

  test('getting caught ends the run', () => {
    resetStore({ policeSteps: SEWER_MOVES_PER_POLICE_SECTION * (SEWER_POLICE_START_GAP + 1) - 1 });
    s().makeMove(toCell(4));
    expect(s().phase).toBe('lost');
    expect(s().closestGap).toBeLessThanOrEqual(0);
  });

  test('getting every card home wins', () => {
    resetStore({ board: board(['8s', '8h'], [null, null, null], { spades: 7, hearts: 7, diamonds: 8, clubs: 8 }) });
    s().makeMove({ from: { kind: 'column', index: 0 }, to: { kind: 'foundation' }, count: 1 });
    expect(s().phase).toBe('won');
  });

  test('a running Smoke Bomb keeps moves off the police count', () => {
    resetStore({ smokeBombActive: true, smokeMovesLeft: SEWER_SMOKE_BOMB_MOVES });
    s().makeMove(toCell(4));
    expect(s()).toMatchObject({ policeSteps: 0, smokeMovesLeft: SEWER_SMOKE_BOMB_MOVES - 1 });
  });

  test('Rat Bait fires the first time the police close to within a section, then never again', () => {
    // One more counted move puts the police one section behind
    resetStore({ ratBaitActive: true, ratBaitReady: true, policeSteps: 8 });
    s().makeMove(toCell(4));
    expect(policeGap(s())).toBe(SEWER_POLICE_START_GAP);
    expect(s().ratBaitReady).toBe(false);
    expect(s().phase).toBe('playing');
    s().makeMove({ from: { kind: 'cell', index: 0 }, to: { kind: 'column', index: 4 }, count: 1 });
    resetStore({ ratBaitActive: true, ratBaitReady: false, policeSteps: 8 });
    s().makeMove(toCell(4));
    expect(policeGap(s())).toBe(1);
  });

  test('Rat Bait waits while the police are still far off', () => {
    resetStore({ ratBaitActive: true, ratBaitReady: true });
    s().makeMove(toCell(4));
    expect(s()).toMatchObject({ ratBaitReady: true, policeSteps: 1 });
  });

  test('nothing works once the run is over', () => {
    resetStore({ phase: 'lost', policeSteps: 5 });
    expect(s().makeMove(toCell(4))).toBe(false);
  });
});
