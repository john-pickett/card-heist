import { COUNT_HOLD_MS, COUNT_STEP_MS, HAUL_TIER_MIN_WINS, HAUL_TIER_RATIOS } from '../constants/celebrationBalance';
import { HaulCelebration, HaulRecord, PayoutStep } from '../types/celebration';
import { HeistRecord } from '../types/history';
import { median, recentPayouts } from './tips';

type FinishedHeist = Pick<HeistRecord, 'locationId' | 'won' | 'totalGold' | 'tipBonus' | 'bankroll'>;

export const NO_CELEBRATION: HaulCelebration = { tier: null, record: null };

// What this heist has earned, judged against the heists before it. Tips and the Bankrolled cut count
// toward a record but not a tier, so a tier always means the job itself went well
export function haulCelebration(heist: FinishedHeist, previous: readonly FinishedHeist[]): HaulCelebration {
  if (!heist.won || heist.totalGold <= 0) return NO_CELEBRATION;
  const wins = previous.filter(r => r.won);
  const usual = median(recentPayouts(wins));
  const [haul] = recentPayouts([heist]);
  const tier = wins.length >= HAUL_TIER_MIN_WINS && usual > 0
    ? HAUL_TIER_RATIOS.find(t => haul >= usual * t.ratio)?.tier ?? null
    : null;
  return { tier, record: haulRecord(heist, wins) };
}

// A first win at a location has nothing to beat, so it's never a record
function haulRecord(heist: FinishedHeist, wins: readonly FinishedHeist[]): HaulRecord | null {
  const here = wins.filter(r => r.locationId === heist.locationId);
  const best = (rs: readonly FinishedHeist[]) => Math.max(...rs.map(r => r.totalGold));
  if (here.length === 0 || heist.totalGold <= best(here)) return null;
  return heist.totalGold > best(wins) ? 'overall' : 'location';
}

// The lines Game Over counts through; a line that changes nothing is left out
export function payoutSteps(params: {
  act1Gold: number;
  act2Gold: number;
  haul: number;
  totalGold: number;
  tipGold: number;
  won: boolean;
  locationLabel: string;
}): PayoutStep[] {
  const { act1Gold, act2Gold, haul, totalGold, tipGold, won, locationLabel } = params;
  const steps: PayoutStep[] = [
    { label: 'Act One', total: act1Gold },
    { label: 'Act Two', total: act1Gold + act2Gold },
    { label: locationLabel, total: haul },
    { label: won ? 'Bankrolled cut' : 'Dropped bags', total: totalGold - tipGold },
    { label: 'Tip', total: totalGold },
  ];
  return steps.filter((step, i) => step.total !== (i === 0 ? 0 : steps[i - 1].total));
}

// Where the count-up stands at a moment: which line, and the gold showing
export function countAt(steps: readonly PayoutStep[], elapsedMs: number): { index: number; gold: number; done: boolean } {
  if (steps.length === 0) return { index: 0, gold: 0, done: true };
  const lineMs = COUNT_STEP_MS + COUNT_HOLD_MS;
  const last = steps.length - 1;
  const index = Math.min(last, Math.floor(elapsedMs / lineMs));
  const progress = Math.min(1, (elapsedMs - index * lineMs) / COUNT_STEP_MS);
  const from = index === 0 ? 0 : steps[index - 1].total;
  return {
    index,
    gold: Math.round(from + (steps[index].total - from) * progress),
    done: index === last && progress >= 1,
  };
}
