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
}

export interface HeistLocation {
  id: LocationId;
  name: string;
  notorietyLevel: number;
  entryFee: number;
  payoutMultiplier: number;
  // One entry = fixed game for that act; several = rolled per heist (The Mint)
  variantPool: {
    act1: Act1VariantId[];
    act2: Act2VariantId[];
    act3: Act3VariantId[];
  };
}
