import { JobModifierId } from '../types/jobModifier';
import { MintJob } from '../types/location';
import { GameVariantId } from '../types/market';
import { HeistResult } from './heist';

// What a bot expects from each game and modifier at the Mint, as gold above or below an average job
export interface MintJobValues {
  games: Partial<Record<GameVariantId, number>>;
  modifiers: Partial<Record<JobModifierId, number>>;
}

export interface MintRerollPolicy {
  // Reroll while the job's expected gold is this far below an average job (a negative number)
  rerollBelow: number;
  // Never pay more than this for one reroll, Fixer's Call or Scout
  maxPrice: number;
  // The once-a-night services tried before paid rerolls; both by default
  fixer?: boolean;
  scout?: boolean;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0);

export function mintJobValuesFrom(results: HeistResult[]): MintJobValues {
  const overall = mean(results.map(r => r.payoutGold));
  const byKey = new Map<string, number[]>();
  const add = (key: string, gold: number) => byKey.set(key, [...(byKey.get(key) ?? []), gold]);
  for (const r of results) {
    add(r.run.act1, r.payoutGold);
    add(r.run.act2, r.payoutGold);
    add(r.run.act3, r.payoutGold);
    for (const m of r.run.modifiers ?? []) add(`mod:${m}`, r.payoutGold);
  }
  const values: MintJobValues = { games: {}, modifiers: {} };
  for (const [key, golds] of byKey) {
    const delta = mean(golds) - overall;
    if (key.startsWith('mod:')) values.modifiers[key.slice(4) as JobModifierId] = delta;
    else values.games[key as GameVariantId] = delta;
  }
  return values;
}

export function mintJobValue(job: MintJob, values: MintJobValues): number {
  return [job.act1, job.act2, job.act3].reduce((sum, g) => sum + (values.games[g] ?? 0), 0)
    + (values.modifiers[job.modifier] ?? 0);
}
