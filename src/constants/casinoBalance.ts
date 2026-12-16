// Starting values for the Casino games; tune with the Chase harness (scripts/sim/casino.ts) until the Casino is live

// The Chase (Act 3)
export const CHASE_HAND_SIZE = 10;
// The police carry more cards, so they have more choices and more trumps
export const CHASE_POLICE_HAND_SIZE = 12;
export const CHASE_TRICKS_TO_ESCAPE = 6;
export const CHASE_TRICKS_TO_CATCH = 5;
export const CHASE_TRICKS_PER_ROUTE = 3;
// A clean escape for Notoriety: the police took this many tricks or fewer
export const CHASE_CLEAN_POLICE_TRICKS = 2;

// Tumblers (Act 2): each safe's ladder is the bag after each right call; the last step cracks it
export const TUMBLER_SAFES: { name: string; ladder: number[] }[] = [
  { name: 'Table Bank', ladder: [225, 485, 845] },
  { name: 'Count Room', ladder: [180, 405, 730, 1170] },
  { name: 'Cage Vault', ladder: [145, 325, 585, 975, 1540] },
];

// The Disguise (Act 1): Poker Squares on a 5×5 grid, American scoring
export const DISGUISE_GRID_SIZE = 5;
export const DISGUISE_TIME_MS = 90_000;
// Below this score the guard spots you, which pays like a timeout
export const DISGUISE_PASS_SCORE = 40;
// A disguise this far over the pass line earns the fast break-in Notoriety bonus
export const DISGUISE_SHARP_OVER = 40;
// Bonus by points over the pass line
export const DISGUISE_BONUS_TIERS: { minOver: number; bonus: number }[] = [
  { minOver: 60, bonus: 500 },
  { minOver: 40, bonus: 450 },
  { minOver: 25, bonus: 400 },
  { minOver: 12, bonus: 300 },
  { minOver: 4, bonus: 200 },
  { minOver: 0, bonus: 150 },
];

// Casino perks and crew
export const DISGUISE_KNUCKLES_PREVIEW = 5;
export const DISGUISE_LANYARD_MULTIPLIER = 2;
export const TUMBLER_BISHOP_MULTIPLIER = 2.5;
// Deep Pockets: a safe banked with at least this many clicks moves one step further up its ladder

// Player luck: quiet thumbs on the scale so the Casino deals good hands and good runs
// Chance a call about to jam a safe finds a right card instead
export const TUMBLER_LUCKY_CALL_CHANCE = 0.4;
// The opening Chase hand holds at least this many jacks or better (a fair deal averages about 3)
export const CHASE_MIN_HIGH_CARDS = 4;
// The 25 cards that fill the Disguise grid hold at least this many ranks three or four times over (a fair shoe averages about 4)
export const DISGUISE_MIN_TRIPS = 6;
