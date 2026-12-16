import { HaulTier, LossTier } from '../types/celebration';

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

// Gold left with the police before Game Over commiserates, worst first. Sim losses: the Bank leaves about 350-950,
// the Jewelers 1,250-3,800 and the Casino 1,150-6,000
export const LOSS_TIERS: { tier: LossTier; gold: number }[] = [
  { tier: 'brutal', gold: 4_000 },
  { tier: 'heartbreak', gold: 2_000 },
  { tier: 'sting', gold: 750 },
];

// Game Over's gold count-up: each line counts, then holds so it can be read
export const COUNT_STEP_MS = 450;
export const COUNT_HOLD_MS = 300;

export const LEDGER_ROW_LAND_MS = 160;

export const COIN_BURST_MS = 1250;

// Head start the getaway stamp gets before the gold starts counting
export const GETAWAY_LEAD_MS = 1000;
// On a close call the police sting plays first, and the win fanfare comes in over the escape
export const CLOSE_CALL_FANFARE_DELAY_MS = 900;
export const QUIET_WIN_VOLUME = 0.35;
// How long a celebration plays before the level-up card covers it
export const LEVEL_UP_DELAY_MS = 1400;
// Taps this soon after a celebration opens were meant for the table
export const CELEBRATION_TAP_GUARD_MS = 600;

// What earns an act its stamp
export const SNEAK_IN_HONOR_MS = 15_000;
export const SHOWROOM_HONOR_MISSES = 3;
export const DISGUISE_HONOR_OVER = 80;
export const VAULTS_HONOR_EXACT = 3;
export const TUMBLERS_HONOR_CRACKED = 2;

// Stamps wait for the payout to land, then follow one by one
export const HONOR_LEAD_MS = 600;
export const HONOR_STEP_MS = 500;
export const PERFECT_HEIST_COINS = 40;
