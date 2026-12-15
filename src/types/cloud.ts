import { CrewMemberId } from './crew';
import { CardBackId, GearId, HideoutRoomId, WorkshopDrop } from './hideout';
import { HeistRecord } from './history';
import { LocationId, MintJob } from './location';
import { TipState } from './tip';

// Everything that follows a player to a new phone. Sound, What's New and the tutorials stay on the device
export interface SaveData {
  history: { records: HeistRecord[]; lifetimeGold: number; spentGold: number; unlockedPremiumTiers: string[] };
  inventory: { items: { itemId: string; quantity: number }[] };
  crew: {
    unlockedIds: CrewMemberId[];
    consecutiveHeists: Record<string, number>;
    restHeistsRemaining: Record<string, number>;
    lastHeistCrew: CrewMemberId[];
    introsSeen: CrewMemberId[];
  };
  notoriety: {
    xp: number;
    rewardedLevel: number;
    backfilled: boolean;
    ladderReworked: boolean;
    returningPlayer: boolean;
    callingCardSeen: boolean;
    lastPageSeen: boolean;
    locationIntrosSeen: LocationId[];
  };
  obols: { balance: number; earnedTotal: number; purchasedTotal: number; spentTotal: number; transactions: Record<string, number> };
  hideout: {
    roomTiers: Partial<Record<HideoutRoomId, number>>;
    ownedGear: GearId[];
    lastDrop: WorkshopDrop | null;
    trophies: LocationId[];
    cardBacks: CardBackId[];
    cardBack: CardBackId;
  };
  tip: TipState;
  mint: { job: MintJob | null; rerolls: number; rerollGold: number; fixerCalled: boolean; scouted: boolean };
  story: { blackMarketIntroSeen: boolean; hideoutIntroSeen: boolean; crewLetterSeen: boolean; hideoutLetterSeen: boolean };
}

export interface CloudSave {
  // Bumped when an older app could no longer read the save
  schema: number;
  savedAt: number;
  // IDs of the latest writes, so a phone that never heard back can tell its write landed
  writes: string[];
  data: SaveData;
}

// The numbers that go up and down, as they stood when this phone and the cloud last agreed
export interface SaveCounters {
  lifetimeGold: number;
  spentGold: number;
  xp: number;
  obols: SaveData['obols'];
  items: Record<string, number>;
}

export interface CloudLink {
  userId: string;
  version: number;
  // The local savedAt that matches the cloud copy
  syncedAt: number;
  base: SaveCounters;
  writes: string[];
  // Writes sent but not confirmed
  pending: { id: string; counters: SaveCounters }[];
}

export type SyncState = 'off' | 'syncing' | 'synced' | 'error' | 'choose' | 'update-app';

export interface SaveSummary {
  level: number;
  heists: number;
  gold: number;
  savedAt: number;
}

export interface SaveChoice {
  phone: SaveSummary;
  cloud: SaveSummary;
}
