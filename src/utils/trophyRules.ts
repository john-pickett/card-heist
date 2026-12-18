import { CARD_BACKS, TROPHY_PIECES } from '../data/cosmetics';
import { LOCATION_IDS } from '../data/locations';
import { featureReleased, isLocationReleased } from '../constants/release';
import { HeistRecord } from '../types/history';
import { CardBackId, LocationTrophy } from '../types/hideout';
import { LocationId } from '../types/location';

// Every location in ladder order, with its wins and best winning haul (a first win earns the trophy)
export function locationTrophies(records: readonly HeistRecord[]): LocationTrophy[] {
  return LOCATION_IDS.map(locationId => {
    const won = records.filter(r => r.won && r.locationId === locationId);
    return { locationId, wins: won.length, bestHaul: won.reduce((best, r) => Math.max(best, r.totalGold), 0) };
  });
}

export function canBuyTrophy(locationId: LocationId, owned: readonly LocationId[], records: readonly HeistRecord[]): boolean {
  if (!featureReleased('trophyRoom')) return false;
  return !owned.includes(locationId) && records.some(r => r.won && r.locationId === locationId);
}

export const SHELF_REWARD_BACK: CardBackId = 'collectors-mark';

// Every released location's display piece is on the shelf
export function shelfComplete(owned: readonly LocationId[]): boolean {
  if (!featureReleased('trophyRoom')) return false;
  return TROPHY_PIECES.filter(p => isLocationReleased(p.locationId)).every(p => owned.includes(p.locationId));
}

// The shelf in ladder order: every piece on display, then the released ones still to buy
export function shelfRow(owned: readonly LocationId[]): { locationId: LocationId; icon: string; displayed: boolean }[] {
  return TROPHY_PIECES
    .filter(p => owned.includes(p.locationId) || isLocationReleased(p.locationId))
    .map(p => ({ locationId: p.locationId, icon: p.icon, displayed: owned.includes(p.locationId) }));
}

export function cardBackOwned(id: CardBackId, owned: readonly CardBackId[]): boolean {
  return id === 'classic' || owned.includes(id);
}

export interface CosmeticOffer {
  kind: 'trophy' | 'card-back';
  id: LocationId | CardBackId;
  cost: number;
}

// Everything in the Trophy Room that can be bought right now, cheapest first
export function cosmeticsForSale(params: {
  trophies: readonly LocationId[];
  cardBacks: readonly CardBackId[];
  records: readonly HeistRecord[];
}): CosmeticOffer[] {
  if (!featureReleased('trophyRoom')) return [];
  const trophies: CosmeticOffer[] = TROPHY_PIECES
    .filter(p => canBuyTrophy(p.locationId, params.trophies, params.records))
    .map(p => ({ kind: 'trophy', id: p.locationId, cost: p.cost }));
  const backs: CosmeticOffer[] = CARD_BACKS
    .filter(b => !b.shelfReward && !cardBackOwned(b.id, params.cardBacks))
    .map(b => ({ kind: 'card-back', id: b.id, cost: b.cost }));
  return [...trophies, ...backs].sort((a, b) => a.cost - b.cost);
}
