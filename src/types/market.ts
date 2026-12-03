import { Act1VariantId, Act2VariantId, Act3VariantId } from './location';

export type MarketAct = 'Act One' | 'Act Two' | 'Act Three';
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
}
