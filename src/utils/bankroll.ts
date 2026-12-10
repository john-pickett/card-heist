import { BANKROLL_STAKE_FLOOR, BANKROLL_STAKE_RATE, BANKROLL_STAKE_ROUNDING } from '../constants/bankrollBalance';
import { modifiersFor } from '../data/jobModifiers';
import { JobModifierId } from '../types/jobModifier';
import { RunConfig } from '../types/location';
import { median } from './tips';

// Half of what the player usually brings home, so the risk grows with them
export function bankrollStake(recentPayouts: number[]): number {
  const raw = BANKROLL_STAKE_RATE * median(recentPayouts);
  return Math.max(BANKROLL_STAKE_FLOOR, Math.round(raw / BANKROLL_STAKE_ROUNDING) * BANKROLL_STAKE_ROUNDING);
}

// Every game's heat at once; a Mint job keeps the modifier it rolled
export function bankrollModifiers(run: Pick<RunConfig, 'act1' | 'act2' | 'act3' | 'modifiers'>): JobModifierId[] {
  const heat = [run.act1, run.act2, run.act3].flatMap(v => modifiersFor(v).map(m => m.id));
  return [...new Set([...(run.modifiers ?? []), ...heat])];
}

export function bankrollRun(run: RunConfig, stake: number): RunConfig {
  return { ...run, modifiers: bankrollModifiers(run), bankroll: stake };
}
