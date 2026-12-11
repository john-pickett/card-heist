import { getLocation, LOCATIONS, openLocations } from '../data/locations';
import { BLACK_MARKET_LEVEL, MARKET_TIER_LEVELS } from '../data/marketItems';
import { GameVariantId, MarketItemDefinition, MarketTierId } from '../types/market';
import { ActVariants, LocationId } from '../types/location';
import { featureReleased } from '../constants/release';

export function playableVariants(notorietyLevel: number): Set<GameVariantId> {
  const out = new Set<GameVariantId>();
  for (const id of openLocations(notorietyLevel)) poolOf(id).forEach(v => out.add(v));
  return out;
}

export function itemInMarket(item: Pick<MarketItemDefinition, 'variants' | 'locationIds'>, notorietyLevel: number): boolean {
  if (item.locationIds) return item.locationIds.some(id => openLocations(notorietyLevel).includes(id));
  const playable = playableVariants(notorietyLevel);
  return item.variants.some(v => playable.has(v));
}

// Saves that paid the old entry fee or unlocked a tier with gold keep their access
export function blackMarketOpen(notorietyLevel: number, legacyEntryPaid = false): boolean {
  return legacyEntryPaid || notorietyLevel >= BLACK_MARKET_LEVEL;
}

export function marketTierOpen(tierId: MarketTierId, notorietyLevel: number, legacyUnlockedTiers: string[] = []): boolean {
  return legacyUnlockedTiers.includes(tierId) || notorietyLevel >= MARKET_TIER_LEVELS[tierId];
}

export function itemForSale(
  item: Pick<MarketItemDefinition, 'variants' | 'premiumTierId' | 'locationIds'>,
  notorietyLevel: number,
  legacyUnlockedTiers: string[] = [],
): boolean {
  if (!itemInMarket(item, notorietyLevel)) return false;
  return !item.premiumTierId || marketTierOpen(item.premiumTierId, notorietyLevel, legacyUnlockedTiers);
}

export function itemWorksIn(item: Pick<MarketItemDefinition, 'variants'>, variant: GameVariantId): boolean {
  return item.variants.includes(variant);
}

function poolOf(id: LocationId): GameVariantId[] {
  const { act1, act2, act3 } = getLocation(id).variantPool;
  return [...act1, ...act2, ...act3];
}

// Locations the market can be filtered by: open ones, minus the Mint, which plays every game
export function marketFilterLocations(notorietyLevel: number): LocationId[] {
  return openLocations(notorietyLevel).filter(id => id !== 'mint');
}

// An empty selection means no filter
export function itemMatchesLocations(item: Pick<MarketItemDefinition, 'variants'>, locationIds: LocationId[]): boolean {
  if (locationIds.length === 0) return true;
  return locationIds.some(id => item.variants.some(v => poolOf(id).includes(v)));
}

// The one location an item is made for; null for items that work at the Bank or in several places
export function itemHomeLocation(item: Pick<MarketItemDefinition, 'variants'>): LocationId | null {
  const homes = LOCATIONS.filter(l => l.id !== 'mint' && item.variants.some(v => poolOf(l.id).includes(v))).map(l => l.id);
  return homes.length === 1 ? homes[0] : null;
}

// Base × the multiplier of the cheapest location the item works at, rounded to 25. Job items keep their price,
// and every perk keeps its base price while location pricing is held back from the release
export const PERK_PRICE_ROUNDING = 25;

export function itemPriceMultiplier(item: Pick<MarketItemDefinition, 'variants'>): number {
  const homes = LOCATIONS.filter(l => l.id !== 'mint' && item.variants.some(v => poolOf(l.id).includes(v)));
  return homes.length ? Math.min(...homes.map(l => l.payoutMultiplier)) : 1;
}

export function perkPrice(item: Pick<MarketItemDefinition, 'cost' | 'variants' | 'locationIds'>): number | null {
  if (item.cost === null) return null;
  if (item.locationIds || !featureReleased('locationPerkPrices')) return item.cost;
  const scaled = item.cost * itemPriceMultiplier(item);
  return Math.max(PERK_PRICE_ROUNDING, Math.round(scaled / PERK_PRICE_ROUNDING) * PERK_PRICE_ROUNDING);
}

// Items on sale today that work in one of this run's games, for the pre-heist shop
export function heistShopItems(
  items: MarketItemDefinition[],
  run: ActVariants,
  notorietyLevel: number,
  legacyEntryPaid = false,
  legacyUnlockedTiers: string[] = [],
): MarketItemDefinition[] {
  if (!blackMarketOpen(notorietyLevel, legacyEntryPaid)) return [];
  const runVariants: GameVariantId[] = [run.act1, run.act2, run.act3];
  return items.filter(
    item => item.cost !== null
      && itemForSale(item, notorietyLevel, legacyUnlockedTiers)
      && item.variants.some(v => runVariants.includes(v)),
  );
}
