export type HideoutRoomId = 'workshop' | 'bunk-room' | 'planning-room';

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
