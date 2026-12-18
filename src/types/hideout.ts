import { CrewMemberId } from './crew';
import { LocationId } from './location';

export type HideoutRoomId = 'workshop' | 'bunk-room' | 'planning-room' | 'armory';

export type GearId =
  | 'signet-ring'
  | 'gold-watch'
  | 'field-notebook'
  | 'pocket-mirror'
  | 'velvet-tray'
  | 'grappling-line'
  | 'lucky-coin'
  | 'sleight-glove'
  | 'tension-wrench'
  | 'second-ear'
  | 'scanner-radio'
  | 'marked-deck';

export interface GearPiece {
  id: GearId;
  crewId: CrewMemberId;
  name: string;
  icon: string;
  effect: string;
  cost: number;
}

export interface HideoutRoomTier {
  name: string;
  effect: string;
  cost: number;
}

export interface HideoutRoom {
  id: HideoutRoomId;
  name: string;
  flavor: string;
  notorietyLevel: number;
  tiers: HideoutRoomTier[];
}

export interface WorkshopDrop {
  supplied: string | null;
  salvaged: string[];
}

export interface CrewShift {
  maxCrew: number;
  maxStreak: number;
  restHeists: number;
}

export type CardBackId = 'classic' | 'pinstripe' | 'bank-note' | 'houndstooth' | 'gilded' | 'black-velvet' | 'collectors-mark';

export interface CardBackDesign {
  id: CardBackId;
  name: string;
  glyph: string;
  // Alternate glyphs fade in a checkerboard; otherwise every glyph is drawn the same
  checker: boolean;
  cost: number;
  // Never sold: given when every released location's display piece is on the shelf
  shelfReward?: boolean;
}

// A display piece for the Trophy Room shelf; one per location, bought after the first win there
export interface TrophyPiece {
  locationId: LocationId;
  name: string;
  icon: string;
  flavor: string;
  cost: number;
}

export interface LocationTrophy {
  locationId: LocationId;
  wins: number;
  bestHaul: number;
}
