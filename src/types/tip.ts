import { LocationId } from './location';

// A one-night bonus at an older location, paid on top of the haul if the crew escapes
export interface HeistTip {
  locationId: LocationId;
  bonus: number;
}

export interface TipState {
  tip: HeistTip | null;
  // Rolled one heist ahead: goes live after the next heist. Seen only with the Planning Room's Casing Reports
  upcoming?: HeistTip | null;
  // Heists since the last tip resolved, counted only while an older location could get one
  heistsSinceTip: number;
}
