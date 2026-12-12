import { create } from 'zustand';
import {
  SEWER_FINGERS_MAX_DEALS,
  SEWER_FREE_CELLS,
  SEWER_MOVES_PER_POLICE_SECTION,
  SEWER_RAT_KING_MOVES_PER_SECTION,
  SEWER_SMOKE_BOMB_MOVES,
  SEWER_SOLVER_NODE_LIMIT,
} from '../constants/museumBalance';
import { SewerBoard, SewerTunnelsActions, SewerTunnelsState } from '../types/sewerTunnels';
import {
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
  smokeBombActive: false,
  ratBaitActive: false,
  ratBaitReady: false,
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
    const usePerk = (id: string) => {
      const active = selectedPerkIds.includes(id) && owns(id);
      if (active) useInventoryStore.getState().removeItem(id);
      return active;
    };
    const smokeBombActive = usePerk('smoke-bomb');
    const ratBaitActive = usePerk('rat-bait');
    const ratKingActive = activeCrewIds.includes('rat-king');
    const fingersActive = activeCrewIds.includes('fingers');
    const cellCount = SEWER_FREE_CELLS;
    const movesPerSection = ratKingActive ? SEWER_RAT_KING_MOVES_PER_SECTION : SEWER_MOVES_PER_POLICE_SECTION;
    // Flooded Tunnel: the police start with a head start of a few moves
    const policeSteps = modifierActive('flooded-tunnel') ? FLOODED_TUNNEL_POLICE_MOVES : 0;
    const smokeMovesLeft = smokeBombActive ? SEWER_SMOKE_BOMB_MOVES : 0;
    const race: SewerRace = { policeSteps, bonusSections: 0, smokeMovesLeft, movesPerSection };
    const board = fingersActive ? fingersDeal(cellCount, race) : dealSewer(cellCount);
    set({
      ...INITIAL_STATE,
      board,
      movesPerSection,
      policeSteps,
      smokeMovesLeft,
      phase: settle(board, race),
      closestGap: policeGap({ ...race, board }),
      smokeBombActive,
      ratBaitActive,
      ratBaitReady: ratBaitActive,
      ratKingActive,
      fingersActive,
    });
  },

  makeMove: move => {
    const state = get();
    if (state.phase !== 'playing' || !isLegalMove(state.board, move)) return false;
    const board = playMove(state.board, move);
    let race = stepRace(raceOf(state), move);
    // Rat Bait: the first time the police close to within a section, they drop back to their starting distance
    const baited = state.ratBaitReady && !hasEscaped(board, race.bonusSections) && policeGap({ ...race, board }) <= 1;
    if (baited) race = { ...race, policeSteps: playerSection(board, race.bonusSections) * race.movesPerSection };
    set({
      board,
      policeSteps: race.policeSteps,
      smokeMovesLeft: race.smokeMovesLeft,
      movesMade: state.movesMade + (countsForPolice(move) ? 1 : 0),
      closestGap: Math.min(state.closestGap, policeGap({ ...race, board })),
      ratBaitReady: state.ratBaitReady && !baited,
      phase: settle(board, race),
    });
    return true;
  },
}));
