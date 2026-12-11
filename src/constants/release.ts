import { LocationId } from '../types/location';

// What this release ships. Everything else is built on main but held back.
export const RELEASED_LOCATIONS: readonly LocationId[] = ['bank', 'jewelry'];

export interface ReleaseFeatures {
  // Hideout Rooms, including the Armory and its crew gear
  hideoutRooms: boolean;
  trophyRoom: boolean;
  bankroll: boolean;
  practiceTable: boolean;
  // Perks priced by the item's location; off = every perk at its base price
  locationPerkPrices: boolean;
  // The Hideout is handed over free at its level; off = it costs HIDEOUT_PRICE once its level is reached
  freeHideout: boolean;
  // The Ledger as a Hideout room; off = it opens from Settings
  ledgerInHideout: boolean;
}

export const RELEASE_FEATURES: ReleaseFeatures = {
  hideoutRooms: false,
  trophyRoom: false,
  bankroll: false,
  practiceTable: false,
  locationPerkPrices: false,
  freeHideout: false,
  ledgerInHideout: false,
};

const FULL_GAME_FEATURES: ReleaseFeatures = {
  hideoutRooms: true,
  trophyRoom: true,
  bankroll: true,
  practiceTable: true,
  locationPerkPrices: true,
  freeHideout: true,
  ledgerInHideout: true,
};

const ALL_LOCATIONS: readonly LocationId[] = ['bank', 'jewelry', 'casino', 'museum', 'mint'];

let locationsOverride: readonly LocationId[] | null = null;
let featuresOverride: ReleaseFeatures | null = null;

export function isLocationReleased(id: LocationId): boolean {
  return (locationsOverride ?? RELEASED_LOCATIONS).includes(id);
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
