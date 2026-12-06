// Starting values for the Museum games; tune with the Museum harness (scripts/sim/museum.ts) until the Museum is live
import { Rank } from '../types/card';

// Sewer Tunnels (Act 3): a short-deck FreeCell against a police move count
export const SEWER_RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8'];
export const SEWER_COLUMNS = 6;
export const SEWER_FREE_CELLS = 3;
export const SEWER_CARDS_PER_SECTION = 4;
export const SEWER_SECTIONS = 8;
// The police start this many sections behind and move one section per this many moves
export const SEWER_POLICE_START_GAP = 3;
export const SEWER_MOVES_PER_POLICE_SECTION = 3;
// A clean escape for Notoriety: the police never got closer than this many sections
export const SEWER_CLEAN_GAP = 2;

// Sewer Tunnels perks and crew
export const SEWER_STORM_DRAIN_CELLS = 4;
export const SEWER_FLASHLIGHT_UNDO = 3;
export const SEWER_SMOKE_BOMB_MOVES = 4;
// Rat King knows the tunnels: the police need this many moves per section
export const SEWER_RAT_KING_MOVES_PER_SECTION = 4;
// Fingers: no ace is dealt under more than this many other cards
export const SEWER_FINGERS_ACE_DEPTH = 2;
export const SEWER_FINGERS_MAX_DEALS = 20;
export const SEWER_SOLVER_NODE_LIMIT = 20_000;

// The Combination (Act 2): three coded vaults cracked from one shared pool of guesses
export const COMBINATION_GUESS_POOL = 16;
// Each vault pays its full value if cracked within par, then one step less per extra guess, down to a floor
export const COMBINATION_VAULTS: {
  name: string;
  slots: number;
  dial: Rank[];
  par: number;
  value: number;
  step: number;
  floor: number;
}[] = [
  { name: 'Gallery Safe', slots: 3, dial: ['A', '2', '3', '4', '5', '6'], par: 3, value: 320, step: 110, floor: 60 },
  { name: "Curator's Safe", slots: 4, dial: ['2', '3', '4', '5', '6', '7'], par: 3, value: 520, step: 180, floor: 100 },
  { name: 'East Wing Vault', slots: 4, dial: ['6', '7', '8', '9', '10', 'J', 'Q', 'K'], par: 4, value: 860, step: 300, floor: 160 },
];
// Smudge Powder: this many ranks that aren't in the code are crossed off one vault's dial
export const COMBINATION_SMUDGE_RANKS = 3;
