import { getLocation, LOCATIONS, openLocations } from '../data/locations';
import { GameVariantId, MarketItemDefinition } from '../types/market';
import { LocationId } from '../types/location';

export function playableVariants(notorietyLevel: number): Set<GameVariantId> {
  const out = new Set<GameVariantId>();
  for (const id of openLocations(notorietyLevel)) poolOf(id).forEach(v => out.add(v));
  return out;
}

export function itemInMarket(item: Pick<MarketItemDefinition, 'variants'>, notorietyLevel: number): boolean {
  const playable = playableVariants(notorietyLevel);
  return item.variants.some(v => playable.has(v));
}

export function itemWorksIn(item: Pick<MarketItemDefinition, 'variants'>, variant: GameVariantId): boolean {
  return item.variants.includes(variant);
}

function poolOf(id: LocationId): GameVariantId[] {
  const { act1, act2, act3 } = getLocation(id).variantPool;
  return [...act1, ...act2, ...act3];
}

// The one location an item is made for; null for items that work at the Bank or in several places
export function itemHomeLocation(item: Pick<MarketItemDefinition, 'variants'>): LocationId | null {
  const homes = LOCATIONS.filter(l => l.id !== 'mint' && item.variants.some(v => poolOf(l.id).includes(v))).map(l => l.id);
  return homes.length === 1 && homes[0] !== 'bank' ? homes[0] : null;
}
