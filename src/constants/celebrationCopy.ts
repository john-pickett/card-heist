import { ActHonor, GetawayMood, HaulRecord, HaulTier } from '../types/celebration';
import { Act3VariantId } from '../types/location';

export const HAUL_TIER_TITLES: Record<HaulTier, string> = {
  nice: 'NICE TAKE',
  big: 'BIG SCORE',
  legendary: 'LEGENDARY HAUL',
};

export function haulRecordText(record: HaulRecord | null, locationName: string): string | null {
  if (!record) return null;
  return record === 'overall' ? 'NEW RECORD · YOUR BEST EVER' : `NEW RECORD · ${locationName.toUpperCase()}`;
}

export const GETAWAY_TITLES: Record<GetawayMood, string> = {
  whisker: 'BY A WHISKER',
  clean: 'NEVER SAW YOU',
  usual: 'GETAWAY!',
};

export const GETAWAY_LINES: Record<Act3VariantId, Record<GetawayMood, string>> = {
  escape: {
    whisker: 'One more step and they had you. The van doors shut in their faces.',
    clean: 'No sirens, no shouting. The van pulls away like any other.',
    usual: 'The van peels off with the bags in the back.',
  },
  'rooftop-run': {
    whisker: 'They were one roof behind. You jumped anyway.',
    clean: 'Nobody looked up. You took the rooftops at your own pace.',
    usual: 'One long leap, and the sirens are a street away.',
  },
  'the-chase': {
    whisker: 'One more trick and they had you boxed in.',
    clean: 'They never got close. Nothing in the mirror but neon.',
    usual: 'The blue lights shrink in the mirror until they are gone.',
  },
  'sewer-tunnels': {
    whisker: 'Torches at your heels all the way to the ladder.',
    clean: 'A manhole lifts three streets away. Nobody sees it.',
    usual: 'Up the ladder and out, with the shouting far below.',
  },
};

export const HONOR_COPY: Record<ActHonor['variant'], Pick<ActHonor, 'title' | 'detail'>> = {
  'sneak-in': { title: 'LIGHTNING FINGERS', detail: 'In and solved within 15 seconds' },
  showroom: { title: 'PHOTOGRAPHIC MEMORY', detail: 'Every pair, barely a miss' },
  disguise: { title: 'MASTER OF DISGUISE', detail: 'Their own mothers would wave you through' },
  tripwires: { title: 'LIKE A GHOST', detail: 'Every sensor down with time to spare' },
  'crack-the-vaults': { title: 'PERFECT CRACK', detail: 'All three vaults exact' },
  'jewel-cases': { title: 'CROWN JEWELS', detail: 'The best of the cases is in your bag' },
  tumblers: { title: 'SAFECRACKER', detail: 'Two or more safes cracked to the top' },
  combination: { title: 'CODE BREAKER', detail: 'Every vault cracked within par' },
};

export const PERFECT_HEIST = { title: 'THE PERFECT HEIST', detail: 'Three acts, every one a masterpiece.' };
