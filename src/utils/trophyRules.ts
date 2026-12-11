import { CARD_BACKS, TROPHY_PIECES } from '../data/cosmetics';
import { LOCATION_IDS } from '../data/locations';
import { featureReleased } from '../constants/release';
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
    .filter(b => !cardBackOwned(b.id, params.cardBacks))
    .map(b => ({ kind: 'card-back', id: b.id, cost: b.cost }));
  return [...trophies, ...backs].sort((a, b) => a.cost - b.cost);
}
