import { LocationId } from '../types/location';

// What this release ships. Everything else is built on main but held back.
export const RELEASED_LOCATIONS: readonly LocationId[] = ['bank', 'jewelry', 'casino'];

export interface ReleaseFeatures {
  // Hideout Rooms, including the Armory and its crew gear
  hideoutRooms: boolean;
  trophyRoom: boolean;
  bankroll: boolean;
  practiceTable: boolean;
  // Perks priced by the item's location; off = every perk at its base price
  locationPerkPrices: boolean;
  // The Ledger as a Hideout room; off = it opens from Settings
  ledgerInHideout: boolean;
}

export const RELEASE_FEATURES: ReleaseFeatures = {
  hideoutRooms: true,
  trophyRoom: true,
  bankroll: false,
  practiceTable: true,
  locationPerkPrices: false,
  ledgerInHideout: true,
};

const FULL_GAME_FEATURES: ReleaseFeatures = {
  hideoutRooms: true,
  trophyRoom: true,
  bankroll: true,
  practiceTable: true,
  locationPerkPrices: true,
  ledgerInHideout: true,
};

const ALL_LOCATIONS: readonly LocationId[] = ['bank', 'jewelry', 'casino', 'museum', 'mint'];

// Dev builds start with every location open, held-back ones included, whatever the save's level or Hideout.
// Turn off to test the real unlocks in a dev build.
const DEV_UNLOCK_LOCATIONS = true;
// The same for crew: hiring opens at once and nobody is an empty chair
const DEV_UNLOCK_CREW = true;

// ?clip= replays stay on the real rules: the recorder expects Start Heist to go straight to the Bank
function devUnlocksAllowed(): boolean {
  if (!__DEV__) return false;
  return typeof document === 'undefined' || !new URLSearchParams(window.location.search).has('clip');
}

export function devUnlocksLocations(): boolean {
  return DEV_UNLOCK_LOCATIONS && devUnlocksAllowed();
}

export function devUnlocksCrew(): boolean {
  return DEV_UNLOCK_CREW && devUnlocksAllowed();
}

let locationsOverride: readonly LocationId[] | null = null;
let featuresOverride: ReleaseFeatures | null = null;

export function isLocationReleased(id: LocationId): boolean {
  return devUnlocksLocations() || (locationsOverride ?? RELEASED_LOCATIONS).includes(id);
}

export function featureReleased(feature: keyof ReleaseFeatures): boolean {
  return (featuresOverride ?? RELEASE_FEATURES)[feature];
}

// For the sim and tests: play the whole game built on main, every location and feature
export function releaseFullGame(): void {
  locationsOverride = ALL_LOCATIONS;
  featuresOverride = FULL_GAME_FEATURES;
}

export function restoreRelease(): void {
  locationsOverride = null;
  featuresOverride = null;
}
