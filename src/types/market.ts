import { Act1VariantId, Act2VariantId, Act3VariantId, LocationId } from './location';

// 'The Job' items are used on a location's Job Board card, before the heist
export type MarketAct = 'The Job' | 'Act One' | 'Act Two' | 'Act Three';
export type GameVariantId = Act1VariantId | Act2VariantId | Act3VariantId;
export type MarketTierId = 'tier1' | 'tier2';

export interface MarketItemDefinition {
  id: string;
  act: MarketAct;
  icon: string;
  title: string;
  flavor: string;
  effect: string;
  cost: number | null;
  premiumTierId?: MarketTierId;
  type: 'perk' | 'tool';
  // Games the item works in; shown in the market once one of them can be played
  variants: GameVariantId[];
  // Job items: the locations whose job they work on; shown in the market once one is open
  locationIds?: LocationId[];
}
