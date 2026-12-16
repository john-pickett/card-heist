import { HaulTier } from '../types/celebration';

// A winning haul against the median of the player's recent wins, best tier first
export const HAUL_TIER_RATIOS: { tier: HaulTier; ratio: number }[] = [
  { tier: 'legendary', ratio: 3 },
  { tier: 'big', ratio: 2 },
  { tier: 'nice', ratio: 1.4 },
];
// Wins needed before hauls are compared at all
export const HAUL_TIER_MIN_WINS = 3;

export const HAUL_TIER_COINS: Record<HaulTier, number> = { nice: 12, big: 24, legendary: 40 };
export const RECORD_COINS = 18;

// Game Over's gold count-up: each line counts, then holds so it can be read
export const COUNT_STEP_MS = 450;
export const COUNT_HOLD_MS = 300;

export const COIN_BURST_MS = 1250;

export const GETAWAY_SCENE_MS = 2200;
// The winning move lands on the table before the scene covers it
export const GETAWAY_DELAY_MS = 800;
// On a close call the police sting plays first, and the win fanfare comes in over the escape
export const CLOSE_CALL_FANFARE_DELAY_MS = 900;
export const QUIET_WIN_VOLUME = 0.35;
// How long a celebration plays before the level-up card covers it
export const LEVEL_UP_DELAY_MS = 1400;
// Taps this soon after a celebration opens were meant for the table
export const CELEBRATION_TAP_GUARD_MS = 600;
