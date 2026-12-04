// Starting values for the Casino games; tune with the Chase harness (scripts/sim/casino.ts) until the Casino is live

// The Chase (Act 3)
export const CHASE_HAND_SIZE = 10;
// The police carry more cards, so they have more choices and more trumps
export const CHASE_POLICE_HAND_SIZE = 12;
export const CHASE_TRICKS_TO_ESCAPE = 6;
export const CHASE_TRICKS_TO_CATCH = 5;
export const CHASE_TRICKS_PER_ROUTE = 3;

// Tumblers (Act 2): each safe's ladder is the bag after each right call; the last step cracks it
export const TUMBLER_SAFES: { name: string; ladder: number[] }[] = [
  { name: 'Table Bank', ladder: [225, 485, 845] },
  { name: 'Count Room', ladder: [180, 405, 730, 1170] },
  { name: 'Cage Vault', ladder: [145, 325, 585, 975, 1540] },
];
