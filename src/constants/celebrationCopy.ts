import { GetawayMood, GetawayVariant, HaulRecord, HaulTier } from '../types/celebration';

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

export const GETAWAY_LINES: Record<GetawayVariant, Record<GetawayMood, string>> = {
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
};
