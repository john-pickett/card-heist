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
// Bishop: the richest vault cracked within par pays this many times its loot
export const COMBINATION_BISHOP_MULTIPLIER = 2;
// Smudge Powder: this many ranks that aren't in the code are crossed off one vault's dial
export const COMBINATION_SMUDGE_RANKS = 3;

// Tripwires (Act 1): TriPeaks against a clock that starts on the first tap
export const TRIPWIRES_TIME_MS = 90_000;
export const TRIPWIRES_CARD_POINTS = 10;
export const TRIPWIRES_SENSOR_POINTS = 50;
// A chain of n clears without drawing adds this × (n − 2), from n = 3
export const TRIPWIRES_CHAIN_POINTS = 5;
// Clearing all 28 cards adds this per second left on the clock
export const TRIPWIRES_CLEAR_POINTS_PER_SECOND = 2;
// Every score from here up grades Excellent on the bridge
export const TRIPWIRES_EXCELLENT_SCORE = 460;
// All three sensors with this much time left earns the fast break-in Notoriety bonus
export const TRIPWIRES_FAST_LEFT_MS = 30_000;
// Bonus by entry score, once at least one sensor is down. The tiers above 460 leave room for crew and perks to pay
export const TRIPWIRES_BONUS_TIERS: { minScore: number; bonus: number }[] = [
  { minScore: 700, bonus: 850 },
  { minScore: 640, bonus: 750 },
  { minScore: 580, bonus: 650 },
  { minScore: 520, bonus: 575 },
  { minScore: 460, bonus: 500 },
  { minScore: 390, bonus: 475 },
  { minScore: 330, bonus: 450 },
  { minScore: 280, bonus: 400 },
  { minScore: 220, bonus: 300 },
  { minScore: 0, bonus: 150 },
];

// Tripwires perks and crew
export const TRIPWIRES_FALSE_ALARM_MS = 60_000;
export const TRIPWIRES_TIME_FREEZE_MS = 15_000;
// Bypass Loop: a card this many ranks away also clears
export const TRIPWIRES_BYPASS_REACH = 2;
// Lacey knows where the gaps are: each sensor is worth this many times its points
export const TRIPWIRES_LACEY_SENSOR_MULTIPLIER = 2;
