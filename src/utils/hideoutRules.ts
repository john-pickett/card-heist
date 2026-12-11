import { getGear } from '../data/crewGear';
import { getHideoutRoom } from '../data/hideoutRooms';
import { MARKET_ITEMS } from '../data/marketItems';
import { CrewShift, GearId, HideoutRoomId, HideoutRoomTier, WorkshopDrop } from '../types/hideout';
import { blackMarketOpen, itemForSale } from './marketRules';
import { featureReleased } from '../constants/release';

export const BENCH_PACK_SIZE = 5;
export const BENCH_PACK_PAID = 4;
export const SALVAGE_CHANCE = 0.25;

export const WORKSHOP_BENCH = 1;
export const WORKSHOP_SUPPLIER = 2;
export const WORKSHOP_SALVAGE = 3;
export const BUNK_COTS = 1;
export const BUNK_ROTATION = 2;
export const BUNK_THIRD = 3;
export const PLANNING_CASING = 1;
export const PLANNING_BLUEPRINTS = 2;
export const PLANNING_CONTACT = 3;
export const ARMORY_CAGE = 1;

export type RoomTiers = Partial<Record<HideoutRoomId, number>>;

// With Hideout Rooms held back from the release, no room counts as built, so none of their effects apply
export function roomTier(tiers: RoomTiers, id: HideoutRoomId): number {
  if (!featureReleased('hideoutRooms')) return 0;
  return tiers[id] ?? 0;
}

export function roomOpen(id: HideoutRoomId, notorietyLevel: number): boolean {
  if (!featureReleased('hideoutRooms')) return false;
  return notorietyLevel >= getHideoutRoom(id).notorietyLevel;
}

// The tier the room can buy next, or null once it's finished
export function nextRoomTier(tiers: RoomTiers, id: HideoutRoomId): HideoutRoomTier | null {
  return getHideoutRoom(id).tiers[roomTier(tiers, id)] ?? null;
}

export function crewShift(tiers: RoomTiers): CrewShift {
  const bunk = roomTier(tiers, 'bunk-room');
  return {
    maxCrew: bunk >= BUNK_THIRD ? 3 : 2,
    maxStreak: bunk >= BUNK_ROTATION ? 3 : 2,
    restHeists: bunk >= BUNK_COTS ? 1 : 2,
  };
}

export function casingReportsOpen(tiers: RoomTiers): boolean {
  return roomTier(tiers, 'planning-room') >= PLANNING_CASING;
}

export function blueprintsOpen(tiers: RoomTiers): boolean {
  return roomTier(tiers, 'planning-room') >= PLANNING_BLUEPRINTS;
}

export function insideContactOpen(tiers: RoomTiers): boolean {
  return roomTier(tiers, 'planning-room') >= PLANNING_CONTACT;
}

export function benchOpen(tiers: RoomTiers): boolean {
  return roomTier(tiers, 'workshop') >= WORKSHOP_BENCH;
}

export function benchPackPrice(unitPrice: number): number {
  return unitPrice * BENCH_PACK_PAID;
}

// Items the Supplier can leave: on sale now and played in a game, so never job items
export function supplierPool(notorietyLevel: number): string[] {
  if (!blackMarketOpen(notorietyLevel)) return [];
  return MARKET_ITEMS
    .filter(i => !i.locationIds && i.cost !== null && itemForSale(i, notorietyLevel))
    .map(i => i.id);
}

// Items to add to the inventory after a heist: the Supplier's drop and whatever Salvage brings back
export function workshopReturns(params: {
  tiers: RoomTiers;
  notorietyLevel: number;
  won: boolean;
  usedItems: Record<string, number>;
  random?: () => number;
}): WorkshopDrop {
  const { tiers, notorietyLevel, won, usedItems, random = Math.random } = params;
  const tier = roomTier(tiers, 'workshop');
  const drop: WorkshopDrop = { supplied: null, salvaged: [] };
  if (tier >= WORKSHOP_SUPPLIER) {
    const pool = supplierPool(notorietyLevel);
    if (pool.length) drop.supplied = pool[Math.floor(random() * pool.length)];
  }
  if (tier >= WORKSHOP_SALVAGE && won) {
    for (const [itemId, qty] of Object.entries(usedItems)) {
      for (let i = 0; i < qty; i++) if (random() < SALVAGE_CHANCE) drop.salvaged.push(itemId);
    }
  }
  return drop;
}

// Items used up between two inventory counts
export function itemsUsed(before: Record<string, number>, after: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, qty] of Object.entries(before)) {
    const used = qty - (after[id] ?? 0);
    if (used > 0) out[id] = used;
  }
  return out;
}

const itemTitle = (id: string) => MARKET_ITEMS.find(i => i.id === id)?.title ?? id;

export function workshopDropText({ supplied, salvaged }: WorkshopDrop): string {
  const parts: string[] = [];
  if (supplied) parts.push(`the Supplier left ${itemTitle(supplied)}`);
  if (salvaged.length) parts.push(`salvaged ${salvaged.map(itemTitle).join(', ')}`);
  return parts.join('; ');
}

export function armoryOpen(tiers: RoomTiers): boolean {
  return roomTier(tiers, 'armory') >= ARMORY_CAGE;
}

// Gear works only when it's owned and its crew member is on tonight's job
export function gearOnJob(ownedGear: GearId[], crewIds: readonly string[], id: GearId): boolean {
  if (!featureReleased('hideoutRooms')) return false;
  return ownedGear.includes(id) && crewIds.includes(getGear(id).crewId);
}

export function canBuyGear(params: { tiers: RoomTiers; ownedGear: GearId[]; hiredCrew: readonly string[]; id: GearId }): boolean {
  const { tiers, ownedGear, hiredCrew, id } = params;
  return armoryOpen(tiers) && !ownedGear.includes(id) && hiredCrew.includes(getGear(id).crewId);
}
