import {
  SEWER_FLASHLIGHT_UNDO,
  SEWER_MOVES_PER_POLICE_SECTION,
  SEWER_POLICE_START_GAP,
  SEWER_RAT_KING_MOVES_PER_SECTION,
  SEWER_SMOKE_BOMB_MOVES,
  SEWER_STORM_DRAIN_CELLS,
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
    history: [],
    stormDrainActive: false,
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

  test('Storm Drain Map adds a fourth free cell and is used up; without it in the bag nothing changes', () => {
    s().initGame([], ['storm-drain-map']);
    expect(s().board.cells).toHaveLength(3);
    useInventoryStore.setState({ items: [{ itemId: 'storm-drain-map', quantity: 1 }] });
    s().initGame([], ['storm-drain-map']);
    expect(s().board.cells).toHaveLength(SEWER_STORM_DRAIN_CELLS);
    expect(s().stormDrainActive).toBe(true);
    expect(useInventoryStore.getState().items.find(e => e.itemId === 'storm-drain-map')?.quantity ?? 0).toBe(0);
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

  test('Smoke Bomb: the next moves are free for the police', () => {
    expect(s().activateSmokeBomb()).toBe(true);
    expect(s().activateSmokeBomb()).toBe(false);
    s().makeMove(toCell(4));
    expect(s()).toMatchObject({ policeSteps: 0, smokeMovesLeft: SEWER_SMOKE_BOMB_MOVES - 1 });
  });

  test('Flashlight undoes the last few moves and gives the police their moves back', () => {
    expect(s().activateFlashlight()).toBe(false);
    const start = s().board;
    s().makeMove(toCell(4));
    s().makeMove({ from: { kind: 'column', index: 1 }, to: { kind: 'cell', index: 1 }, count: 1 });
    expect(s().policeSteps).toBe(2);
    expect(s().activateFlashlight()).toBe(true);
    expect(s().board).toBe(start);
    expect(s()).toMatchObject({ policeSteps: 0, movesMade: 0, history: [] });
  });

  test('Flashlight only reaches back a limited number of moves', () => {
    const moves: SewerMove[] = [
      toCell(4),
      { from: { kind: 'cell', index: 0 }, to: { kind: 'column', index: 4 }, count: 1 },
      toCell(4),
      { from: { kind: 'cell', index: 0 }, to: { kind: 'column', index: 4 }, count: 1 },
    ];
    for (const m of moves) expect(s().makeMove(m)).toBe(true);
    expect(s().history).toHaveLength(SEWER_FLASHLIGHT_UNDO);
    s().activateFlashlight();
    expect(s().movesMade).toBe(moves.length - SEWER_FLASHLIGHT_UNDO);
  });

  test('Rat Bait sends the police back to their starting distance, only when they are closer', () => {
    expect(s().activateRatBait()).toBe(false);
    resetStore({ policeSteps: 7 });
    expect(s().activateRatBait()).toBe(true);
    expect(policeGap(s())).toBe(SEWER_POLICE_START_GAP);
  });

  test('False Trail pushes the police back one section once they have moved', () => {
    expect(s().activateFalseTrail()).toBe(false);
    resetStore({ policeSteps: 5 });
    expect(s().activateFalseTrail()).toBe(true);
    expect(s().policeSteps).toBe(5 - SEWER_MOVES_PER_POLICE_SECTION);
  });

  test('Crowbar pulls a buried card into a free cell without counting as a move', () => {
    const buried = s().board.columns[3][0];
    expect(s().activateCrowbar(s().board.columns[4][0].instanceId)).toBe(false);
    expect(s().activateCrowbar(buried.instanceId)).toBe(true);
    // The Ac lands in a cell and goes straight home
    expect(s().board.foundations.clubs).toBe(1);
    expect(s().board.columns[3].map(x => x.card.id)).toEqual(['8-hearts']);
    expect(s().policeSteps).toBe(0);
  });

  test('Crowbar needs an empty free cell', () => {
    resetStore({ board: { ...BOARD(), cells: [c('8d'), c('8c'), c('7c')] } });
    expect(s().activateCrowbar(s().board.columns[0][0].instanceId)).toBe(false);
  });

  test('Ex Machina clears a section, and the last one wins', () => {
    expect(s().activateExMachina()).toBe(true);
    expect(s().bonusSections).toBe(1);
    resetStore({ bonusSections: 7 });
    s().activateExMachina();
    expect(s().phase).toBe('won');
  });

  test('nothing works once the run is over', () => {
    resetStore({ phase: 'lost', policeSteps: 5, history: [{ board: BOARD(), policeSteps: 0, smokeMovesLeft: 0, movesMade: 0 }] });
    expect(s().makeMove(toCell(4))).toBe(false);
    expect(s().activateFlashlight()).toBe(false);
    expect(s().activateRatBait()).toBe(false);
    expect(s().activateFalseTrail()).toBe(false);
    expect(s().activateSmokeBomb()).toBe(false);
    expect(s().activateExMachina()).toBe(false);
  });
});
