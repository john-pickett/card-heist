// Starting values for the Jewelry Store games; tune with `npm run sim -- --location jewelry`

// The Showroom (Act 1)
export const SHOWROOM_PAIRS = 8;
export const SHOWROOM_TIME_MS = 105_000;
export const SHOWROOM_ALARM_LIMIT = 10;
export const SHOWROOM_KNUCKLES_KNOWN = 6;
export const SHOWROOM_MAGPIE_PREVIEW_MS = 3_000;
// Penlight: every card shows face up for this long when the deal lands, before the first flip
export const SHOWROOM_PENLIGHT_MS = 2_000;
export const SHOWROOM_BONUS_TIERS: { maxSec: number; bonus: number }[] = [
  { maxSec: 25, bonus: 500 },
  { maxSec: 40, bonus: 400 },
  { maxSec: 60, bonus: 250 },
  { maxSec: 80, bonus: 150 },
  { maxSec: Number.POSITIVE_INFINITY, bonus: 100 },
];
export const SHOWROOM_FAST_MS = 40_000;

// Jewel Cases (Act 2)
export const JEWEL_CASE_COUNT = 3;
export const JEWEL_HAND_SIZE = 5;
// Every case is dealt at least a pair; this share of them is dealt at least three of a kind
export const JEWEL_TRIPS_DEAL_CHANCE = 0.55;
export const JEWEL_BISHOP_MULTIPLIER = 2.5;
// A Deadlock close call (one card short of a straight or flush) pays as this hand
export const DEADLOCK_PAYS_AS = 'two-pair' as const;

// Rooftop Run (Act 3)
export const ROOFTOP_EXIT_POSITION = 1;
export const ROOFTOP_PLAYER_START = 9;
export const ROOFTOP_POLICE_START = 11;
export const ROOFTOP_HAND_SIZE = 7;
export const ROOFTOP_ALERT_THRESHOLD = 2;
export const ROOFTOP_FIRE_ESCAPE_MAX_DRAW = 6;
