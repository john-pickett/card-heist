import { HeistRecord } from '../types/history';
import { MINT_REROLL_PRICES } from '../constants/mintBalance';
import { getJobModifier } from '../data/jobModifiers';
import { VARIANT_NAMES } from '../data/locations';
import { JobModifier } from '../types/jobModifier';
import { ActVariants, MintJob } from '../types/location';

// Marks in the Ledger: every escape from the Mint
export function mintEscapes(records: Pick<HeistRecord, 'locationId' | 'won'>[]): number {
  return records.filter(r => r.locationId === 'mint' && r.won).length;
}

export function mintRerollPrice(rerolls: number): number {
  return MINT_REROLL_PRICES[Math.min(rerolls, MINT_REROLL_PRICES.length - 1)];
}

export interface MintJobRow {
  key: keyof ActVariants;
  act: string;
  game: string;
  heat: JobModifier | null;
}

// One row per act of tonight's job, with the heat on the game it applies to
export function mintJobRows(job: MintJob): MintJobRow[] {
  const modifier = getJobModifier(job.modifier);
  return ([['act1', 'Act 1', job.act1], ['act2', 'Act 2', job.act2], ['act3', 'Act 3', job.act3]] as const).map(([key, act, variant]) => ({
    key,
    act,
    game: VARIANT_NAMES[variant],
    heat: modifier.variant === variant ? modifier : null,
  }));
}
