import { create } from 'zustand';
import {
  SEWER_FINGERS_MAX_DEALS,
  SEWER_FLASHLIGHT_UNDO,
  SEWER_FREE_CELLS,
  SEWER_MOVES_PER_POLICE_SECTION,
  SEWER_RAT_KING_MOVES_PER_SECTION,
  SEWER_SMOKE_BOMB_MOVES,
  SEWER_SOLVER_NODE_LIMIT,
  SEWER_STORM_DRAIN_CELLS,
} from '../constants/museumBalance';
import { SewerBoard, SewerTunnelsActions, SewerTunnelsState } from '../types/sewerTunnels';
import {
  autoHome,
  countsForPolice,
  dealSewer,
  hasEscaped,
  isCaught,
  isLegalMove,
  legalMoves,
  playMove,
  playerSection,
  policeSection,
  SewerRace,
  solveSewer,
  stepRace,
} from '../utils/sewerRules';
import { useInventoryStore } from './inventoryStore';
import { modifierActive } from './jobStore';
import { FLOODED_TUNNEL_POLICE_MOVES } from '../constants/modifierBalance';

const emptyBoard = (): SewerBoard => ({
  columns: [],
  cells: [],
  foundations: { spades: 0, hearts: 0, diamonds: 0, clubs: 0 },
});

const INITIAL_STATE: SewerTunnelsState = {
  phase: 'playing',
  board: emptyBoard(),
  policeSteps: 0,
  movesPerSection: SEWER_MOVES_PER_POLICE_SECTION,
  bonusSections: 0,
  movesMade: 0,
  closestGap: 0,
  smokeMovesLeft: 0,
  history: [],
  stormDrainActive: false,
  ratKingActive: false,
  fingersActive: false,
};

type RaceState = Pick<SewerTunnelsState, 'policeSteps' | 'bonusSections' | 'smokeMovesLeft' | 'movesPerSection'>;

export const raceOf = (state: RaceState): SewerRace => ({
  policeSteps: state.policeSteps,
  bonusSections: state.bonusSections,
  smokeMovesLeft: state.smokeMovesLeft,
  movesPerSection: state.movesPerSection,
});

// Sections between you and the police
export const policeGap = (state: RaceState & Pick<SewerTunnelsState, 'board'>): number =>
  playerSection(state.board, state.bonusSections) - policeSection(state.policeSteps, state.movesPerSection);

// Fingers: the aces come near the top, and the deal is redone until the solver finds a way out
function fingersDeal(cellCount: number, race: SewerRace): SewerBoard {
  let board = dealSewer(cellCount, true);
  for (let i = 1; i < SEWER_FINGERS_MAX_DEALS; i++) {
    if (solveSewer(board, race, SEWER_SOLVER_NODE_LIMIT)) return board;
    board = dealSewer(cellCount, true);
  }
  return board;
}

// The phase after the board or the race changes
function settle(board: SewerBoard, race: SewerRace): SewerTunnelsState['phase'] {
  if (hasEscaped(board, race.bonusSections)) return 'won';
  if (isCaught(board, race)) return 'lost';
  return legalMoves(board).length === 0 ? 'lost' : 'playing';
}

export const useSewerTunnelsStore = create<SewerTunnelsState & SewerTunnelsActions>((set, get) => ({
  ...INITIAL_STATE,

  initGame: (activeCrewIds = [], selectedPerkIds = []) => {
    const owns = (id: string) => useInventoryStore.getState().items.some(e => e.itemId === id && e.quantity > 0);
    const stormDrainActive = selectedPerkIds.includes('storm-drain-map') && owns('storm-drain-map');
    if (stormDrainActive) useInventoryStore.getState().removeItem('storm-drain-map');
    const ratKingActive = activeCrewIds.includes('rat-king');
    const fingersActive = activeCrewIds.includes('fingers');
    const cellCount = stormDrainActive ? SEWER_STORM_DRAIN_CELLS : SEWER_FREE_CELLS;
    const movesPerSection = ratKingActive ? SEWER_RAT_KING_MOVES_PER_SECTION : SEWER_MOVES_PER_POLICE_SECTION;
    // Flooded Tunnel: the police start with a head start of a few moves
    const policeSteps = modifierActive('flooded-tunnel') ? FLOODED_TUNNEL_POLICE_MOVES : 0;
    const race: SewerRace = { policeSteps, bonusSections: 0, smokeMovesLeft: 0, movesPerSection };
    const board = fingersActive ? fingersDeal(cellCount, race) : dealSewer(cellCount);
    set({
      ...INITIAL_STATE,
      board,
      movesPerSection,
      policeSteps,
      phase: settle(board, race),
      closestGap: policeGap({ ...race, board }),
      stormDrainActive,
      ratKingActive,
      fingersActive,
    });
  },

  makeMove: move => {
    const state = get();
    if (state.phase !== 'playing' || !isLegalMove(state.board, move)) return false;
    const board = playMove(state.board, move);
    const race = stepRace(raceOf(state), move);
    const snapshot = {
      board: state.board,
      policeSteps: state.policeSteps,
      smokeMovesLeft: state.smokeMovesLeft,
      movesMade: state.movesMade,
    };
    set({
      board,
      policeSteps: race.policeSteps,
      smokeMovesLeft: race.smokeMovesLeft,
      movesMade: state.movesMade + (countsForPolice(move) ? 1 : 0),
      closestGap: Math.min(state.closestGap, policeGap({ ...race, board })),
      history: [...state.history, snapshot].slice(-SEWER_FLASHLIGHT_UNDO),
      phase: settle(board, race),
    });
    return true;
  },

  // Undo up to the last three moves, and the police give them back
  activateFlashlight: () => {
    const { phase, history } = get();
    if (phase !== 'playing' || history.length === 0) return false;
    set({ ...history[0], history: [] });
    return true;
  },

  // The police take a wrong turn and drop back to where they started, relative to you
  activateRatBait: () => {
    const state = get();
    if (state.phase !== 'playing') return false;
    const target = playerSection(state.board, state.bonusSections) * state.movesPerSection;
    if (state.policeSteps <= target) return false;
    set({ policeSteps: target });
    return true;
  },

  // Pull a buried card out of its column into an empty free cell. Free, and clears the undo history
  activateCrowbar: instanceId => {
    const state = get();
    const cellIndex = state.board.cells.findIndex(c => c === null);
    if (state.phase !== 'playing' || cellIndex === -1) return false;
    const columnIndex = state.board.columns.findIndex(c => c.slice(0, -1).some(x => x.instanceId === instanceId));
    if (columnIndex === -1) return false;
    const card = state.board.columns[columnIndex].find(x => x.instanceId === instanceId)!;
    const cells = [...state.board.cells];
    cells[cellIndex] = card;
    const board = autoHome({
      ...state.board,
      columns: state.board.columns.map((c, i) => (i === columnIndex ? c.filter(x => x !== card) : c)),
      cells,
    });
    set({ board, history: [], phase: settle(board, raceOf(state)) });
    return true;
  },

  activateFalseTrail: () => {
    const { phase, policeSteps, movesPerSection } = get();
    if (phase !== 'playing' || policeSteps === 0) return false;
    set({ policeSteps: policeSteps - movesPerSection });
    return true;
  },

  activateSmokeBomb: () => {
    const { phase, smokeMovesLeft } = get();
    if (phase !== 'playing' || smokeMovesLeft > 0) return false;
    set({ smokeMovesLeft: SEWER_SMOKE_BOMB_MOVES });
    return true;
  },

  activateExMachina: () => {
    const state = get();
    if (state.phase !== 'playing') return false;
    const bonusSections = state.bonusSections + 1;
    set({ bonusSections, phase: settle(state.board, { ...raceOf(state), bonusSections }) });
    return true;
  },
}));
