import { COUNT_HOLD_MS, COUNT_STEP_MS, HAUL_TIER_MIN_WINS, HAUL_TIER_RATIOS, LOSS_TIERS } from '../constants/celebrationBalance';
import { LOSS_COPY } from '../constants/celebrationCopy';
import { VARIANT_NAMES } from '../data/locations';
import { Commiseration, HaulCelebration, HaulRecord, PayoutStep } from '../types/celebration';
import { HeistRecord } from '../types/history';
import { ActVariants } from '../types/location';
import { heistTake, JINX_LOSS_PAYOUT_RATE, LOSS_PAYOUT_RATE } from './heistPayout';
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

// Game Over's ledger, in the order it lands: the three acts, then whatever else changed the payout, then what was
// paid before the job. An adjustment that changes nothing is left out
export function payoutSteps(params: {
  variants: ActVariants;
  act1Gold: number;
  act2Gold: number;
  haul: number;
  totalGold: number;
  tipGold: number;
  won: boolean;
  boughtOut: boolean;
  jinxApplied: boolean;
  locationLabel: string;
  entryFee: number;
  bankroll: number;
  rerollGold: number;
}): PayoutStep[] {
  const { variants, act1Gold, act2Gold, haul, totalGold, tipGold, won, boughtOut, jinxApplied, locationLabel, entryFee, bankroll, rerollGold } = params;
  const { caughtDeduction, takeHome } = heistTake({ haul, payoutGold: totalGold, won, entryFee, bankroll, rerollGold });
  const scored = act1Gold + act2Gold;
  const keptRate = Math.round((jinxApplied ? JINX_LOSS_PAYOUT_RATE : LOSS_PAYOUT_RATE) * 100);

  const acts: PayoutStep[] = [
    { kind: 'gold', label: `Act One · ${VARIANT_NAMES[variants.act1]}`, amount: act1Gold, total: act1Gold },
    { kind: 'gold', label: `Act Two · ${VARIANT_NAMES[variants.act2]}`, amount: act2Gold, total: scored },
    {
      kind: 'result',
      label: `Act Three · ${VARIANT_NAMES[variants.act3]}`,
      amount: 0,
      total: scored,
      result: boughtOut ? 'Bought out' : won ? 'Escaped' : 'Caught',
    },
  ];
  const adjustments: PayoutStep[] = [
    { kind: 'gold', label: locationLabel, amount: haul - scored, total: haul },
    { kind: 'gold', label: 'Bankrolled cut', amount: won ? totalGold - tipGold - haul : 0, total: totalGold - tipGold },
    { kind: 'gold', label: 'Tip', amount: tipGold, total: totalGold },
    {
      kind: 'left-behind',
      label: 'Left behind',
      amount: -caughtDeduction,
      total: totalGold,
      detail: `${jinxApplied ? 'Jinx kept' : 'You kept'} ${keptRate}% of ${haul.toLocaleString()}`,
    },
    { kind: 'cost', label: "Notary's fee", amount: -entryFee, total: totalGold, detail: 'Paid up front' },
    { kind: 'cost', label: 'Bankroll stake', amount: -bankroll, total: totalGold, detail: 'Paid up front' },
    { kind: 'cost', label: 'Reworking the job', amount: -rerollGold, total: totalGold, detail: 'Paid up front' },
  ];
  const steps = [...acts, ...adjustments.filter(step => step.amount !== 0)];
  return steps.some(step => step.kind === 'cost')
    ? [...steps, { kind: 'net', label: 'Taking home', amount: takeHome, total: totalGold }]
    : steps;
}

// Kind words when the police kept a lot; small losses pass without comment
export function commiseration(goldLeft: number, random: () => number = Math.random): Commiseration | null {
  const tier = LOSS_TIERS.find(t => goldLeft >= t.gold)?.tier;
  if (!tier) return null;
  const { title, lines } = LOSS_COPY[tier];
  return { title, line: lines[Math.floor(random() * lines.length)] };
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
