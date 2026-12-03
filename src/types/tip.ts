import { LocationId } from './location';

// A one-night bonus at an older location, paid on top of the haul if the crew escapes
export interface HeistTip {
  locationId: LocationId;
  bonus: number;
}

export interface TipState {
  tip: HeistTip | null;
  // Heists since the last tip resolved, counted only while an older location could get one
  heistsSinceTip: number;
}
