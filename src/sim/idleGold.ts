import { crewMembers } from '../data/crew';
import { CREW_GEAR } from '../data/crewGear';
import { HIDEOUT_ROOMS } from '../data/hideoutRooms';
import { HeistRecord } from '../types/history';
import { CardBackId } from '../types/hideout';
import { LocationId } from '../types/location';
import { crewMeetLevel, crewMet, HIDEOUT_LEVEL, hideoutOpen, hideoutPrice } from '../utils/crewRules';
import { canBuyGear, nextRoomTier, RoomTiers, roomOpen } from '../utils/hideoutRules';
import { cosmeticsForSale } from '../utils/trophyRules';

// Banked gold is idle when it is more than this many times the cheapest thing left to buy
export const IDLE_GOLD_FACTOR = 3;

export interface AccountSnapshot {
  level: number;
  bankedGold: number;
  hideoutOwned: boolean;
  hiredCrew: readonly string[];
  roomTiers: RoomTiers;
  ownedGear: Parameters<typeof canBuyGear>[0]['ownedGear'];
  trophies: readonly LocationId[];
  cardBacks: readonly CardBackId[];
  records: readonly HeistRecord[];
}

// Prices of every permanent purchase the player could make right now; perks are consumables and never run out, so they're left out.
// Without cosmetics this is the core sinks only: crew, room tiers and gear
export function purchasePricesOnOffer(a: Omit<AccountSnapshot, 'bankedGold'>, includeCosmetics = true): number[] {
  if (!hideoutOpen(a.level)) return [];
  if (!a.hideoutOwned) return [hideoutPrice()];
  const crew = crewMembers.filter(m => crewMet(m, a.level, a.hideoutOwned) && !a.hiredCrew.includes(m.id)).map(m => m.cost);
  const rooms = HIDEOUT_ROOMS.filter(r => roomOpen(r.id, a.level)).flatMap(r => {
    const tier = nextRoomTier(a.roomTiers, r.id);
    return tier ? [tier.cost] : [];
  });
  const gear = CREW_GEAR.filter(g => canBuyGear({ tiers: a.roomTiers, ownedGear: a.ownedGear, hiredCrew: a.hiredCrew, id: g.id })).map(g => g.cost);
  const cosmetics = includeCosmetics
    ? cosmeticsForSale({ trophies: a.trophies, cardBacks: a.cardBacks, records: a.records }).map(o => o.cost)
    : [];
  return [...crew, ...rooms, ...gear, ...cosmetics];
}

// The level at which the last crew member or room becomes buyable
export const LAST_PURCHASE_LEVEL = Math.max(
  HIDEOUT_LEVEL,
  ...HIDEOUT_ROOMS.map(r => r.notorietyLevel),
  ...crewMembers.map(m => crewMeetLevel(m)),
);

// With nothing on offer, gold counts as idle only once nothing is still waiting on a Notoriety level
export function goldIsIdle(a: AccountSnapshot, includeCosmetics = true): boolean {
  const prices = purchasePricesOnOffer(a, includeCosmetics);
  if (prices.length === 0) return a.level >= LAST_PURCHASE_LEVEL && a.bankedGold > 0;
  return a.bankedGold > IDLE_GOLD_FACTOR * Math.min(...prices);
}
