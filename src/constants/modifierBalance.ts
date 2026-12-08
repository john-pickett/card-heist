// Job modifiers ("heat"): the Mint rolls one per job. Each one moves an existing number in one game
import { Rank } from '../types/card';

export const SILENT_ALARM_TIME_MS = -80_000;
export const HAIR_TRIGGER_ALARM_START = 2;
export const SHARP_EYES_PASS_RAISE = 8;
export const SHORT_FUSE_DRAW_CUT = 3;
// A second set of these ranks goes into the deck, so more cards are worth 10
export const HEAVY_DOORS_EXTRA_RANKS: Rank[] = ['J', 'Q', 'K'];
export const HEAVY_DOORS_REMOVED_RANKS: Rank[] = ['2', '3', '4', '5'];
export const TRIMMED_DECK_REMOVED_RANKS: Rank[] = ['A', '2', 'Q', 'K'];
export const SHORT_BUDGET_POOL_CUT = 3;
export const DOUBLE_PATROL_ALERT_START = 1;
export const SPOTTER_HAND_CUT = 1;
export const ROADBLOCK_EXTRA_POLICE_CARDS = 3;
export const FLOODED_TUNNEL_POLICE_MOVES = 2;
