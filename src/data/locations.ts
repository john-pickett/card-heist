import {
  ActVariants,
  Act1VariantId,
  Act2VariantId,
  Act3VariantId,
  HeistLocation,
  LocationId,
  LocationStatus,
  MintJob,
  RunConfig,
} from '../types/location';
import { getJobModifier, rollJobModifier } from './jobModifiers';
import { devUnlocksLocations, isLocationReleased } from '../constants/release';

export const ACT1_VARIANTS: Act1VariantId[] = ['sneak-in', 'showroom', 'disguise', 'tripwires'];
export const ACT2_VARIANTS: Act2VariantId[] = ['crack-the-vaults', 'jewel-cases', 'tumblers', 'combination'];
export const ACT3_VARIANTS: Act3VariantId[] = ['escape', 'rooftop-run', 'the-chase', 'sewer-tunnels'];

export const VARIANT_NAMES: Record<Act1VariantId | Act2VariantId | Act3VariantId, string> = {
  'sneak-in': 'Sneak In',
  showroom: 'The Showroom',
  disguise: 'The Disguise',
  tripwires: 'Tripwires',
  'crack-the-vaults': 'Crack the Vaults',
  'jewel-cases': 'Jewel Cases',
  tumblers: 'Tumblers',
  combination: 'The Combination',
  escape: 'Escape',
  'rooftop-run': 'Rooftop Run',
  'the-chase': 'The Chase',
  'sewer-tunnels': 'Sewer Tunnels',
};

export const BUILT_VARIANTS: ReadonlySet<string> = new Set([
  'sneak-in',
  'crack-the-vaults',
  'escape',
  'showroom',
  'jewel-cases',
  'rooftop-run',
  'disguise',
  'tumblers',
  'the-chase',
  'tripwires',
  'combination',
  'sewer-tunnels',
]);

export const LOCATIONS: HeistLocation[] = [
  {
    id: 'bank',
    name: 'The Bank',
    notorietyLevel: 1,
    entryFee: 0,
    payoutMultiplier: 1,
    riskStars: 1,
    tagline: 'Where every crew starts. Tellers, time locks and a two-car response.',
    variantPool: { act1: ['sneak-in'], act2: ['crack-the-vaults'], act3: ['escape'] },
  },
  {
    id: 'jewelry',
    name: 'Ashgrove Fine Jewelers',
    notorietyLevel: 5,
    entryFee: __DEV__ ? 0 : 300,
    payoutMultiplier: 1.6,
    riskStars: 2,
    tagline: 'Glass cases, a back-room safe and a fence who answers to the wrong people.',
    variantPool: { act1: ['showroom'], act2: ['jewel-cases'], act3: ['rooftop-run'] },
  },
  {
    id: 'casino',
    name: 'The Golden Meridian',
    notorietyLevel: 12,
    entryFee: __DEV__ ? 0 : 1_000,
    payoutMultiplier: 2.75,
    riskStars: 3,
    needsHideout: true,
    tagline: "Vivian Crane's floor. A thousand cameras and a cage full of markers.",
    variantPool: { act1: ['disguise'], act2: ['tumblers'], act3: ['the-chase'] },
  },
  {
    id: 'museum',
    name: 'The Halloway Museum of Art',
    notorietyLevel: 18,
    entryFee: __DEV__ ? 0 : 2_500,
    payoutMultiplier: 4,
    riskStars: 4,
    needsHideout: true,
    tagline: 'Laser grids, old masters and a painting that hides a door.',
    variantPool: { act1: ['tripwires'], act2: ['combination'], act3: ['sewer-tunnels'] },
  },
  {
    id: 'mint',
    name: 'The Mint',
    notorietyLevel: 25,
    entryFee: __DEV__ ? 0 : 4_000,
    payoutMultiplier: 6,
    riskStars: 5,
    needsHideout: true,
    tagline: 'Where the Obols are struck. Nobody sent you. Every job is different.',
    variantPool: { act1: ACT1_VARIANTS, act2: ACT2_VARIANTS, act3: ACT3_VARIANTS },
  },
];

export const LOCATION_IDS: LocationId[] = LOCATIONS.map(l => l.id);

export function getLocation(id: LocationId): HeistLocation {
  const location = LOCATIONS.find(l => l.id === id);
  if (!location) throw new Error(`Unknown location: ${id}`);
  return location;
}

// Every game a location can roll must exist, so the Mint opens only when all of them do
export function isLocationPlayable(id: LocationId): boolean {
  const { variantPool } = getLocation(id);
  return [...variantPool.act1, ...variantPool.act2, ...variantPool.act3].every(v => BUILT_VARIANTS.has(v));
}

// Held-back locations (src/constants/release.ts) show as coming soon once reached; the bigger ones also wait for the Hideout
export function locationStatus(id: LocationId, notorietyLevel: number, hideoutOwned: boolean): LocationStatus {
  if (devUnlocksLocations() && isLocationPlayable(id)) return 'open';
  if (notorietyLevel < getLocation(id).notorietyLevel) return 'locked';
  if (!isLocationPlayable(id) || !isLocationReleased(id)) return 'coming-soon';
  return getLocation(id).needsHideout && !hideoutOwned ? 'needs-hideout' : 'open';
}

export function openLocations(notorietyLevel: number, hideoutOwned: boolean): LocationId[] {
  return LOCATION_IDS.filter(id => locationStatus(id, notorietyLevel, hideoutOwned) === 'open');
}

function pickFrom<T extends string>(pool: T[], random: () => number): T {
  return pool[Math.floor(random() * pool.length)];
}

export function rollMintJob(random: () => number = Math.random): MintJob {
  const acts = { act1: pickFrom(ACT1_VARIANTS, random), act2: pickFrom(ACT2_VARIANTS, random), act3: pickFrom(ACT3_VARIANTS, random) };
  return { ...acts, modifier: rollJobModifier(acts, random) };
}

// Swap one act's game for a different one. A modifier on that act rerolls over the new job
export function scoutMintJob(job: MintJob, act: keyof ActVariants, random: () => number = Math.random): MintJob {
  const pool: string[] = act === 'act1' ? ACT1_VARIANTS : act === 'act2' ? ACT2_VARIANTS : ACT3_VARIANTS;
  const others = pool.filter(v => v !== job[act]);
  const acts = { act1: job.act1, act2: job.act2, act3: job.act3, [act]: pickFrom(others, random) } as ActVariants;
  const heatOnAct = getJobModifier(job.modifier).variant === job[act];
  return { ...acts, modifier: heatOnAct ? rollJobModifier(acts, random) : job.modifier };
}

export function mintRunConfig({ modifier, ...acts }: MintJob): RunConfig {
  return { locationId: 'mint', ...acts, modifiers: [modifier] };
}

// The Mint plays the job it is given (tonight's job), or rolls one
export function buildRunConfig(locationId: LocationId, random: () => number = Math.random, job?: MintJob): RunConfig {
  if (!isLocationPlayable(locationId)) throw new Error(`Location not playable yet: ${locationId}`);
  if (locationId === 'mint') return mintRunConfig(job ?? rollMintJob(random));
  const { variantPool } = getLocation(locationId);
  return {
    locationId,
    act1: pickFrom(variantPool.act1, random),
    act2: pickFrom(variantPool.act2, random),
    act3: pickFrom(variantPool.act3, random),
  };
}

export const BANK_RUN: RunConfig = buildRunConfig('bank');
