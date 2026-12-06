import { policeGap, raceOf, useSewerTunnelsStore } from '../store/sewerTunnelsStore';
import { useInventoryStore } from '../store/inventoryStore';
import { SewerBoard, SewerMove } from '../types/sewerTunnels';
import {
  blockingCards,
  boardKey,
  countsForPolice,
  homeCount,
  legalMoves,
  movableRun,
  playMove,
  searchSewer,
} from '../utils/sewerRules';
import { SewerProfile } from './profiles';

export interface SewerBotResult {
  won: boolean;
  movesMade: number;
  cardsHome: number;
  // The fewest sections the police were behind you
  closestGap: number;
  // The bot saw a full way out at some point
  solved: boolean;
  toolsUsed: string[];
}

const store = () => useSewerTunnelsStore.getState();
const owns = (id: string) => useInventoryStore.getState().items.some(e => e.itemId === id && e.quantity > 0);

const RESOLVE_EVERY = 6;

function scoreBoard(board: SewerBoard): number {
  const emptyCells = board.cells.filter(c => c === null).length;
  const emptyColumns = board.columns.filter(c => c.length === 0).length;
  const runs = board.columns.reduce((sum, c) => sum + Math.max(0, movableRun(c) - 1), 0);
  return homeCount(board) * 10 + emptyCells * 4 + emptyColumns * 6 + runs - blockingCards(board) * 3;
}

// One move ahead, avoiding positions already seen so the bot doesn't shuffle cards back and forth
function lookaheadMove(board: SewerBoard, seen: Set<string>, mistakeChance: number): SewerMove | null {
  const moves = legalMoves(board);
  if (moves.length === 0) return null;
  const fresh = moves.filter(m => !seen.has(boardKey(playMove(board, m))));
  const pool = fresh.length > 0 ? fresh : moves;
  if (Math.random() < mistakeChance) return pool[Math.floor(Math.random() * pool.length)];
  let best = pool[0];
  let bestScore = -Infinity;
  for (const move of pool) {
    const score = scoreBoard(playMove(board, move)) - (countsForPolice(move) ? 1.5 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return best;
}

// Bounded planning: look searchNodes positions ahead. A full way out is followed to the end;
// otherwise take one step toward the most promising position and look again
function searchMove(nodes: number): { move: SewerMove | null; plan: SewerMove[] | null } {
  const s = store();
  const result = searchSewer(s.board, raceOf(s), nodes);
  if (result.escapes) return { move: result.moves[0] ?? null, plan: result.moves.slice(1) };
  return { move: result.moves[0] ?? null, plan: null };
}

// Flashlight and Crowbar are left alone: the bot doesn't plan around undoing or digging
export function playSewerTunnels(profile: SewerProfile): SewerBotResult {
  const toolsUsed: string[] = [];
  const useTool = (id: string, apply: () => boolean) => {
    if (owns(id) && apply()) {
      useInventoryStore.getState().removeItem(id);
      toolsUsed.push(id);
    }
  };
  useTool('ex-machina', () => store().activateExMachina());
  useTool('smoke-bomb', () => store().activateSmokeBomb());

  const seen = new Set<string>([boardKey(store().board)]);
  let plan: SewerMove[] | null = null;
  let solved = false;

  while (store().phase === 'playing') {
    if (policeGap(store()) <= 1) {
      useTool('rat-bait', () => store().activateRatBait());
      if (policeGap(store()) <= 1) useTool('false-trail', () => store().activateFalseTrail());
    }
    let move: SewerMove | null = null;
    if (plan && plan.length > 0) move = plan.shift()!;
    else if (profile.strategy === 'search') {
      const found = searchMove(profile.searchNodes);
      move = found.move;
      plan = found.plan;
      if (plan) solved = true;
    }
    if (!move || seen.has(boardKey(playMove(store().board, move)))) {
      if (!plan) move = lookaheadMove(store().board, seen, profile.mistakeChance);
    }
    if (!move || !store().makeMove(move)) {
      plan = null;
      const fallback = lookaheadMove(store().board, seen, 0);
      if (!fallback || !store().makeMove(fallback)) break;
    }
    seen.add(boardKey(store().board));
  }

  const s = store();
  return {
    won: s.phase === 'won',
    movesMade: s.movesMade,
    cardsHome: homeCount(s.board),
    closestGap: s.closestGap,
    solved,
    toolsUsed,
  };
}
