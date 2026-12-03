import {
  Act1VariantId,
  Act2VariantId,
  Act3VariantId,
  HeistLocation,
  LocationId,
  RunConfig,
} from '../types/location';

export const ACT1_VARIANTS: Act1VariantId[] = ['sneak-in', 'showroom', 'disguise', 'tripwires'];
export const ACT2_VARIANTS: Act2VariantId[] = ['crack-the-vaults', 'jewel-cases', 'tumblers', 'combination'];
export const ACT3_VARIANTS: Act3VariantId[] = ['escape', 'rooftop-run', 'the-chase', 'sewer-tunnels'];

export const BUILT_VARIANTS: ReadonlySet<string> = new Set(['sneak-in', 'crack-the-vaults', 'escape']);

export const LOCATIONS: HeistLocation[] = [
  {
    id: 'bank',
    name: 'The Bank',
    notorietyLevel: 1,
    entryFee: 0,
    payoutMultiplier: 1,
    variantPool: { act1: ['sneak-in'], act2: ['crack-the-vaults'], act3: ['escape'] },
  },
  {
    id: 'jewelry',
    name: 'Ashgrove Fine Jewelers',
    notorietyLevel: 4,
    entryFee: 300,
    payoutMultiplier: 1.6,
    variantPool: { act1: ['showroom'], act2: ['jewel-cases'], act3: ['rooftop-run'] },
  },
  {
    id: 'casino',
    name: 'The Golden Meridian',
    notorietyLevel: 8,
    entryFee: 1_000,
    payoutMultiplier: 2.5,
    variantPool: { act1: ['disguise'], act2: ['tumblers'], act3: ['the-chase'] },
  },
  {
    id: 'museum',
    name: 'The Halloway Museum of Art',
    notorietyLevel: 13,
    entryFee: 2_500,
    payoutMultiplier: 4,
    variantPool: { act1: ['tripwires'], act2: ['combination'], act3: ['sewer-tunnels'] },
  },
  {
    id: 'mint',
    name: 'The Mint',
    notorietyLevel: 20,
    entryFee: 6_000,
    payoutMultiplier: 6,
    variantPool: { act1: ACT1_VARIANTS, act2: ACT2_VARIANTS, act3: ACT3_VARIANTS },
  },
];

export const LOCATION_IDS: LocationId[] = LOCATIONS.map(l => l.id);

export function getLocation(id: LocationId): HeistLocation {
  const location = LOCATIONS.find(l => l.id === id);
  if (!location) throw new Error(`Unknown location: ${id}`);
  return location;
}

function playablePool<T extends string>(pool: T[]): T[] {
  return pool.filter(v => BUILT_VARIANTS.has(v));
}

export function isLocationPlayable(id: LocationId): boolean {
  const { variantPool } = getLocation(id);
  return (
    playablePool(variantPool.act1).length > 0
    && playablePool(variantPool.act2).length > 0
    && playablePool(variantPool.act3).length > 0
  );
}

export function buildRunConfig(locationId: LocationId, random: () => number = Math.random): RunConfig {
  if (!isLocationPlayable(locationId)) throw new Error(`Location not playable yet: ${locationId}`);
  const { variantPool } = getLocation(locationId);
  const pick = <T extends string>(pool: T[]): T => {
    const playable = playablePool(pool);
    return playable[Math.floor(random() * playable.length)];
  };
  return {
    locationId,
    act1: pick(variantPool.act1),
    act2: pick(variantPool.act2),
    act3: pick(variantPool.act3),
  };
}

export const BANK_RUN: RunConfig = buildRunConfig('bank');
