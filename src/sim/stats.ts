import { ACT1_BONUS_TIERS } from '../utils/heistPayout';
import { HeistResult } from './heist';

export interface Dist {
  mean: number;
  p10: number;
  p50: number;
  p90: number;
  min: number;
  max: number;
}

export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.round((p / 100) * (sorted.length - 1))));
  return sorted[idx];
}

export function dist(values: number[]): Dist {
  if (values.length === 0) return { mean: 0, p10: 0, p50: 0, p90: 0, min: 0, max: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  return {
    mean: sorted.reduce((s, v) => s + v, 0) / sorted.length,
    p10: percentile(sorted, 10),
    p50: percentile(sorted, 50),
    p90: percentile(sorted, 90),
    min: sorted[0],
    max: sorted[sorted.length - 1],
  };
}

export const rate = (values: boolean[]) => (values.length ? values.filter(Boolean).length / values.length : 0);

export function act1TierLabel(gold: number, timedOut: boolean): string {
  if (timedOut) return 'timeout';
  const tier = ACT1_BONUS_TIERS.find(t => t.bonus === gold);
  return tier ? `<=${tier.maxSec}s` : 'none';
}

export interface FreshSummary {
  skill: string;
  runs: number;
  act1: {
    completionRate: number;
    timeoutRate: number;
    elapsedSec: Dist;
    gold: Dist;
    backtracks: number;
    tiers: Record<string, number>;
  };
  act2: {
    gold: Dist;
    exactHitsPerGame: number;
    bustsPerGame: number;
    forcedBustsPerGame: number;
    perfectRate: number;
    zeroBustRate: number;
  };
  act3: {
    escapeRate: number;
    turns: Dist;
    discardTurnsPerGame: number;
    fourCardMeldsPerGame: number;
    turnLimitHits: number;
  };
  heist: {
    winRate: number;
    preEscapeScore: Dist;
    payout: Dist;
    goldShareAct1: number;
  };
  perkUseRate: Record<string, number>;
}

export function summarizeFresh(skill: string, results: HeistResult[]): FreshSummary {
  const n = results.length;
  const tiers: Record<string, number> = {};
  for (const r of results) {
    const label = act1TierLabel(r.act1.baseBonus, r.act1.timedOut);
    tiers[label] = (tiers[label] ?? 0) + 1 / n;
  }
  const perkUseRate: Record<string, number> = {};
  for (const r of results) {
    for (const t of r.perksSelected) perkUseRate[t] = (perkUseRate[t] ?? 0) + 1 / n;
  }
  const avg = (f: (r: HeistResult) => number) => (n ? results.reduce((s, r) => s + f(r), 0) / n : 0);
  const act1GoldTotal = results.reduce((s, r) => s + r.act1.gold, 0);
  const scoreTotal = results.reduce((s, r) => s + r.totalScore, 0);

  return {
    skill,
    runs: n,
    act1: {
      completionRate: rate(results.map(r => r.act1.completed)),
      timeoutRate: rate(results.map(r => r.act1.timedOut)),
      elapsedSec: dist(results.filter(r => r.act1.elapsedMs !== null).map(r => r.act1.elapsedMs! / 1000)),
      gold: dist(results.map(r => r.act1.gold)),
      backtracks: avg(r => r.act1.backtracks),
      tiers,
    },
    act2: {
      gold: dist(results.map(r => r.act2.gold)),
      exactHitsPerGame: avg(r => r.act2.exactHits),
      bustsPerGame: avg(r => r.act2.busts),
      forcedBustsPerGame: avg(r => r.act2.forcedBusts),
      perfectRate: rate(results.map(r => r.act2.vaults.length > 0 && r.act2.vaults.every(v => v.result === 'exact'))),
      zeroBustRate: rate(results.map(r => r.act2.busts === 0)),
    },
    act3: {
      escapeRate: rate(results.map(r => r.act3.won)),
      turns: dist(results.map(r => r.act3.turns)),
      discardTurnsPerGame: avg(r => r.act3.discardTurns),
      fourCardMeldsPerGame: avg(r => r.act3.fourCardMelds),
      turnLimitHits: results.filter(r => r.act3.hitTurnLimit).length,
    },
    heist: {
      winRate: rate(results.map(r => r.won)),
      preEscapeScore: dist(results.map(r => r.totalScore)),
      payout: dist(results.map(r => r.payoutGold)),
      goldShareAct1: scoreTotal ? act1GoldTotal / scoreTotal : 0,
    },
    perkUseRate,
  };
}
