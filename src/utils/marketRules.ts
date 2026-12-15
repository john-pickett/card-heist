import { getLocation, LOCATIONS, openLocations } from '../data/locations';
import { BLACK_MARKET_LEVEL, MARKET_TIER_LEVELS } from '../data/marketItems';
import { GameVariantId, MarketItemDefinition, MarketTierId } from '../types/market';
import { ActVariants, LocationId } from '../types/location';
import { featureReleased } from '../constants/release';

// Assumes the Hideout: perks are offered only for a run already at an open location, or by the Workshop inside it
export function playableVariants(notorietyLevel: number): Set<GameVariantId> {
  const out = new Set<GameVariantId>();
  for (const id of openLocations(notorietyLevel, true)) poolOf(id).forEach(v => out.add(v));
  return out;
}

export function itemInMarket(item: Pick<MarketItemDefinition, 'variants'>, notorietyLevel: number): boolean {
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
  item: Pick<MarketItemDefinition, 'variants' | 'premiumTierId'>,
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

// The one location an item is made for; null for items that work at the Bank or in several places
export function itemHomeLocation(item: Pick<MarketItemDefinition, 'variants'>): LocationId | null {
  const homes = LOCATIONS.filter(l => l.id !== 'mint' && item.variants.some(v => poolOf(l.id).includes(v))).map(l => l.id);
  return homes.length === 1 ? homes[0] : null;
}

// Base × the multiplier of the cheapest location the item works at, rounded to 25.
// Every perk keeps its base price while location pricing is held back from the release
export const PERK_PRICE_ROUNDING = 25;

export function itemPriceMultiplier(item: Pick<MarketItemDefinition, 'variants'>): number {
  const homes = LOCATIONS.filter(l => l.id !== 'mint' && item.variants.some(v => poolOf(l.id).includes(v)));
  return homes.length ? Math.min(...homes.map(l => l.payoutMultiplier)) : 1;
}

export function perkPrice(item: Pick<MarketItemDefinition, 'cost' | 'variants'>): number | null {
  if (item.cost === null) return null;
  if (!featureReleased('locationPerkPrices')) return item.cost;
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

// The Notary's offer: up to `slots` perks for tonight's games, never two for the same act while another act
// has one to offer, and never a perk already packed
export function notaryOffer(
  candidates: MarketItemDefinition[],
  packedIds: string[],
  slots: number,
  random: () => number = Math.random,
): MarketItemDefinition[] {
  const pool = shuffled(candidates.filter(item => !packedIds.includes(item.id)), random);
  const offer: MarketItemDefinition[] = [];
  for (const item of pool) {
    if (offer.length >= slots) break;
    if (!offer.some(o => o.act === item.act)) offer.push(item);
  }
  for (const item of pool) {
    if (offer.length >= slots) break;
    if (!offer.includes(item)) offer.push(item);
  }
  return offer;
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
