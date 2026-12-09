import { CrewMemberId } from './crew';

export type HideoutRoomId = 'workshop' | 'bunk-room' | 'planning-room' | 'armory';

export type GearId =
  | 'signet-ring'
  | 'gold-watch'
  | 'field-notebook'
  | 'pocket-mirror'
  | 'velvet-tray'
  | 'grappling-line'
  | 'lucky-coin'
  | 'sleight-glove';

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
