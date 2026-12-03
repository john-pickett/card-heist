// Heists after a tip resolves before another can roll
export const TIP_MIN_GAP = 3;
// Chance per heist, once the gap has passed
export const TIP_CHANCE = 0.35;
// Floor: this × the best open location's payout multiplier
export const TIP_GOLD_PER_MULTIPLIER = 950;
// Otherwise this × the median payout of the player's last TIP_PAYOUT_WINDOW heists
export const TIP_RECENT_PAYOUT_MULTIPLIER = 1;
export const TIP_PAYOUT_WINDOW = 10;
export const TIP_ROUNDING = 250;
