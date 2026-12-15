import { JobModifierId } from './jobModifier';

export type LocationId = 'bank' | 'jewelry' | 'casino' | 'museum' | 'mint';

export type Act1VariantId = 'sneak-in' | 'showroom' | 'disguise' | 'tripwires';
export type Act2VariantId = 'crack-the-vaults' | 'jewel-cases' | 'tumblers' | 'combination';
export type Act3VariantId = 'escape' | 'rooftop-run' | 'the-chase' | 'sewer-tunnels';

export interface ActVariants {
  act1: Act1VariantId;
  act2: Act2VariantId;
  act3: Act3VariantId;
}

export interface RunConfig extends ActVariants {
  locationId: LocationId;
  // Job modifiers rolled for this run; absent when there are none
  modifiers?: JobModifierId[];
  // Gold staked on a Bankrolled job; absent on a normal one
  bankroll?: number;
}

// Tonight's Mint job: the three games and the modifier, seen before the fee is paid
export interface MintJob extends ActVariants {
  modifier: JobModifierId;
}

export type LocationStatus = 'open' | 'locked' | 'coming-soon' | 'needs-hideout';

export interface HeistLocation {
  id: LocationId;
  name: string;
  notorietyLevel: number;
  entryFee: number;
  payoutMultiplier: number;
  riskStars: number;
  // Opens only once the Hideout is bought, whatever the player's level
  needsHideout?: boolean;
  tagline: string;
  // One entry = fixed game for that act; several = rolled per heist (The Mint)
  variantPool: {
    act1: Act1VariantId[];
    act2: Act2VariantId[];
    act3: Act3VariantId[];
  };
}
