import { IDLE_GOLD_FACTOR } from './idleGold';
import { IDLE_TARGET_HEISTS, MILESTONES, ProgressionSummary, RoiReport } from './modes';
import { FreshSummary } from './stats';

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const num = (v: number, digits = 0) =>
  v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const signed = (v: number, digits = 0) => `${v >= 0 ? '+' : ''}${num(v, digits)}`;

function table(headers: string[], rows: string[][]): string {
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map(r => (r[i] ?? '').length)));
  const line = (cells: string[]) => cells.map((c, i) => (i === 0 ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join('  ');
  return [line(headers), widths.map(w => '─'.repeat(w)).join('  '), ...rows.map(line)].join('\n');
}

export function formatFresh(summaries: FreshSummary[], title = 'FRESH (no perks/crew)'): string {
  const col = (f: (s: FreshSummary) => string) => summaries.map(f);
  const rows: [string, string[]][] = [
    ['Heists simulated', col(s => num(s.runs))],
    ['— Act 1: Sneak In —', col(() => '')],
    ['  completion rate', col(s => pct(s.act1.completionRate))],
    ['  timeout rate', col(s => pct(s.act1.timeoutRate))],
    ['  solve time p50 (s)', col(s => num(s.act1.elapsedSec.p50, 1))],
    ['  solve time p90 (s)', col(s => num(s.act1.elapsedSec.p90, 1))],
    ['  backtracks / game', col(s => num(s.act1.backtracks, 2))],
    ['  gold avg', col(s => num(s.act1.gold.mean))],
    ['— Act 2: Vaults —', col(() => '')],
    ['  gold avg', col(s => num(s.act2.gold.mean))],
    ['  gold p10 / p90', col(s => `${num(s.act2.gold.p10)} / ${num(s.act2.gold.p90)}`)],
    ['  exact hits / game', col(s => num(s.act2.exactHitsPerGame, 2))],
    ['  busts / game', col(s => num(s.act2.bustsPerGame, 2))],
    ['  forced busts / game', col(s => num(s.act2.forcedBustsPerGame, 2))],
    ['  all-exact rate', col(s => pct(s.act2.perfectRate))],
    ['— Act 3: Escape —', col(() => '')],
    ['  escape rate', col(s => pct(s.act3.escapeRate))],
    ['  turns p50', col(s => num(s.act3.turns.p50))],
    ['  discard turns / game', col(s => num(s.act3.discardTurnsPerGame, 2))],
    ['  4-card melds / game', col(s => num(s.act3.fourCardMeldsPerGame, 2))],
    ['— Heist —', col(() => '')],
    ['  pre-escape score avg', col(s => num(s.heist.preEscapeScore.mean))],
    ['  payout avg', col(s => num(s.heist.payout.mean))],
    ['  payout p10 / p50 / p90', col(s => `${num(s.heist.payout.p10)} / ${num(s.heist.payout.p50)} / ${num(s.heist.payout.p90)}`)],
    ['  Act 1 share of score', col(s => pct(s.heist.goldShareAct1))],
  ];
  const out = [table([title, ...summaries.map(s => s.skill)], rows.map(([l, c]) => [l, ...c]))];

  const tierLabels = ['<=15s', '<=30s', '<=60s', '<=90s', '<=120s', 'timeout'];
  out.push(
    '\nAct 1 timing tiers',
    table(
      ['tier', ...summaries.map(s => s.skill)],
      tierLabels.map(t => [t, ...summaries.map(s => pct(s.act1.tiers[t] ?? 0))]),
    ),
  );

  const perkIds = [...new Set(summaries.flatMap(s => Object.keys(s.perkUseRate)))];
  if (perkIds.length > 0) {
    out.push(
      '\nPerk use rate (per heist)',
      table(['perk', ...summaries.map(s => s.skill)], perkIds.map(t => [t, ...summaries.map(s => pct(s.perkUseRate[t] ?? 0))])),
    );
  }
  return out.join('\n');
}

export function formatRoi(report: RoiReport): string {
  const header = `ROI vs. baseline — ${report.skill} (${num(report.runs)} paired heists; baseline payout ${num(report.baselinePayout)}, win ${pct(report.baselineWinRate)})`;
  const items = report.entries
    .filter(e => e.kind === 'item')
    .sort((a, b) => (b.netPerUse ?? -Infinity) - (a.netPerUse ?? -Infinity))
    .map(e => [
      e.id,
      num(e.cost),
      pct(e.useRate),
      signed(e.goldDeltaPerHeist),
      e.goldPerUse === null ? '—' : signed(e.goldPerUse),
      e.netPerUse === null ? '—' : signed(e.netPerUse),
      signed(e.winRateDelta * 100, 1) + 'pt',
    ]);
  const crewRows = (kind: 'crew' | 'gear') => report.entries
    .filter(e => e.kind === kind)
    .sort((a, b) => b.goldDeltaPerHeist - a.goldDeltaPerHeist)
    .map(e => [
      e.id,
      num(e.cost),
      signed(e.goldDeltaPerHeist),
      e.paybackHeists === null ? 'never' : num(e.paybackHeists, 1),
      signed(e.winRateDelta * 100, 1) + 'pt',
    ]);
  const crew = crewRows('crew');
  const gear = crewRows('gear');
  const obols = report.entries
    .filter(e => e.kind === 'obol')
    .map(e => [
      e.id,
      num(e.cost),
      pct(e.useRate),
      signed(e.goldDeltaPerHeist),
      e.goldPerUse === null ? '—' : signed(e.goldPerUse),
      e.netPerUse === null ? '—' : signed(e.netPerUse),
      signed(e.winRateDelta * 100, 1) + 'pt',
    ]);
  return [
    header,
    table(['item', 'cost', 'used', 'Δgold/heist', 'gold/use', 'net/use', 'Δwin'], items),
    '',
    table(['obol option', 'obols', 'used', 'Δgold/heist', 'gold/use', 'gold/obol', 'Δwin'], obols),
    '',
    table(['crew', 'cost', 'Δgold/heist', 'payback (heists)', 'Δwin'], crew),
    ...(gear.length ? ['', table(['gear (vs. crew alone)', 'cost', 'Δgold/heist', 'payback (heists)', 'Δwin'], gear)] : []),
  ].join('\n');
}

export function formatProgression(summaries: ProgressionSummary[]): string {
  const out: string[] = [];
  const first = summaries[0];
  out.push(`PROGRESSION — ${num(first.campaigns)} campaigns × ${num(first.heistsPerCampaign)} heists per skill`);

  out.push(
    '\nMilestone reached at heist # (p50, [p10–p90], % of campaigns reaching it)',
    table(
      ['milestone', ...summaries.map(s => s.skill)],
      MILESTONES.map(m => [
        m,
        ...summaries.map(s => {
          const ms = s.milestones[m];
          if (!ms.heist) return 'never';
          return `${num(ms.heist.p50)} [${num(ms.heist.p10)}–${num(ms.heist.p90)}] ${pct(ms.reachedRate)}`;
        }),
      ]),
    ),
  );

  const checkpoints = Object.keys(first.lifetimeGoldAt);
  out.push(
    '\nLifetime gold after N heists (p50)',
    table(
      ['heists', ...summaries.map(s => s.skill)],
      checkpoints.map(c => [c, ...summaries.map(s => num(s.lifetimeGoldAt[c]?.p50 ?? 0))]),
    ),
  );

  out.push(
    '\nPayout per heist by career phase (avg · win rate)',
    table(
      ['heists', ...summaries.map(s => s.skill)],
      first.payoutByPhase.map((p, i) => [
        p.heists,
        ...summaries.map(s => `${num(s.payoutByPhase[i].payout.mean)} · ${pct(s.payoutByPhase[i].winRate)}`),
      ]),
    ),
  );

  out.push(
    '\nNotoriety unlock reached at heist # (p50, [p10–p90], % of campaigns reaching it)',
    table(
      ['unlock', ...summaries.map(s => s.skill)],
      first.notorietyUnlocks.map((u, i) => [
        u.label,
        ...summaries.map(s => {
          const unlock = s.notorietyUnlocks[i];
          if (!unlock.heist) return 'never';
          return `${num(unlock.heist.p50)} [${num(unlock.heist.p10)}–${num(unlock.heist.p90)}] ${pct(unlock.reachedRate)}`;
        }),
      ]),
    ),
  );

  out.push(
    '\nNotoriety after N heists (level p50 · Obols earned p50) — XP per heist avg: '
      + summaries.map(s => `${s.skill} ${num(s.xpPerHeist.mean)}`).join(', '),
    table(
      ['heists', ...summaries.map(s => s.skill)],
      Object.keys(first.levelAt).map(c => [
        c,
        ...summaries.map(s => `L${num(s.levelAt[c].p50)} · ${num(s.obolsEarnedAt[c].p50)}`),
      ]),
    ),
  );

  out.push(
    '\nSecond Chance (Obol policy: retry when possible, buy out hauls of 2,000+)',
    table(
      ['', ...summaries.map(s => s.skill)],
      [
        ['captures that used Obols', ...summaries.map(s => pct(s.secondChance.lossesCovered))],
        ['retries that escaped', ...summaries.map(s => pct(s.secondChance.retryEscapeRate))],
        ['buyouts per 100 heists', ...summaries.map(s => num(s.secondChance.buyoutsPer100, 1))],
        ['Obols spent per campaign', ...summaries.map(s => num(s.secondChance.obolsSpentPerCampaign, 1))],
      ],
    ),
  );

  const locationIds = [...new Set(summaries.flatMap(s => Object.keys(s.heistShareByLocation)))] as (keyof ProgressionSummary['heistShareByLocation'])[];
  out.push(
    '\nShare of heists by location',
    table(
      ['location', ...summaries.map(s => s.skill)],
      locationIds.map(id => [id, ...summaries.map(s => pct(s.heistShareByLocation[id] ?? 0))]),
    ),
  );

  out.push(
    '\nTips',
    table(
      ['', ...summaries.map(s => s.skill)],
      [
        ['tips per 100 heists', ...summaries.map(s => num(s.tips.offeredPer100, 1))],
        ['tips taken', ...summaries.map(s => pct(s.tips.takenRate))],
        ['taken tips paid (escaped)', ...summaries.map(s => pct(s.tips.paidRate))],
        ['tip gold per campaign', ...summaries.map(s => num(s.tips.goldPerCampaign, 0))],
      ],
    ),
  );

  out.push(
    `\nIdle gold: banked gold over ${IDLE_GOLD_FACTOR}× the cheapest thing left to buy, after shopping (all sinks · core: crew, rooms, gear)`,
    table(
      ['heists', ...summaries.map(s => s.skill)],
      [
        ...first.payoutByPhase.map((p, i) => [
          p.heists,
          ...summaries.map(s => `${pct(s.payoutByPhase[i].idleRate)} · ${pct(s.payoutByPhase[i].idleCoreRate)}`),
        ]),
        [`first ${IDLE_TARGET_HEISTS}`, ...summaries.map(s => `${pct(s.idleGold.shareToTarget)} · ${pct(s.idleGold.coreShareToTarget)}`)],
        ['all', ...summaries.map(s => `${pct(s.idleGold.share)} · ${pct(s.idleGold.coreShare)}`)],
      ],
    ),
  );

  out.push(
    '\nBankrolled jobs',
    table(
      ['', ...summaries.map(s => s.skill)],
      [
        ['jobs per 100 heists', ...summaries.map(s => num(s.bankroll.jobsPer100, 1))],
        ['won', ...summaries.map(s => pct(s.bankroll.winRate))],
        ['stake per job', ...summaries.map(s => num(s.bankroll.stakePerJob, 0))],
        ['extra cut per job', ...summaries.map(s => num(s.bankroll.bonusPerJob, 0))],
      ],
    ),
  );

  out.push(
    '\nWhere the gold went',
    table(
      ['category', ...summaries.map(s => s.skill)],
      (['locationFees', 'consumables', 'crew', 'hideout', 'cosmetics', 'mintRerolls'] as const).map(k => [k, ...summaries.map(s => pct(s.spendShare[k]))]),
    ),
  );
  if (summaries.some(s => s.mint.jobsPerCampaign > 0)) {
    out.push(
      '\nMint jobs',
      table(
        ['', ...summaries.map(s => s.skill)],
        [
          ['Mint heists per campaign', ...summaries.map(s => num(s.mint.jobsPerCampaign, 1))],
          ['rerolls per job', ...summaries.map(s => num(s.mint.rerollsPerJob, 2))],
          ['reroll gold per campaign', ...summaries.map(s => num(s.mint.rerollGoldPerCampaign, 0))],
        ],
      ),
    );
  }
  return out.join('\n');
}
