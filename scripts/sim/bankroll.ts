// What a Bankrolled job is worth: paired same-seed heists at each location, played plain and Bankrolled.
// The stake is set the way the game sets it, from the plain runs' median payout.
// npx ts-node -P tsconfig.sim.json scripts/sim/bankroll.ts [--runs n] [--seed n] [--crew a,b] [--only bank,mint] [--stake-rate x]
import './shims';
import { LOCATIONS, isLocationPlayable } from '../../src/data/locations';
import { installSimClock } from '../../src/sim/clock';
import { runHeist } from '../../src/sim/heist';
import { resetAccount } from '../../src/sim/modes';
import { SKILL_LEVELS, SKILL_PROFILES } from '../../src/sim/profiles';
import { deriveSeed } from '../../src/sim/rng';
import { useCrewStore } from '../../src/store/crewStore';
import { CrewMemberId } from '../../src/types/crew';
import { bankrollStake } from '../../src/utils/bankroll';
import { computeHeistNotoriety } from '../../src/utils/notoriety';
import { median } from '../../src/utils/tips';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
};
const runs = Number(arg('runs') ?? 600);
const baseSeed = Number(arg('seed') ?? 1);
const crew = (arg('crew')?.split(',') ?? []) as CrewMemberId[];
const only = arg('only')?.split(',');
// Overrides BANKROLL_STAKE_RATE, to compare stake sizes
const stakeRate = arg('stake-rate') ? Number(arg('stake-rate')) : null;

const clock = installSimClock();

function play(locationId: typeof LOCATIONS[number]['id'], skill: typeof SKILL_LEVELS[number], seed: number, bankroll?: number) {
  resetAccount();
  if (crew.length) useCrewStore.setState({ unlockedIds: crew });
  const r = runHeist({ profile: SKILL_PROFILES[skill], crew, seed, clock, locationId, ...(bankroll ? { bankroll } : {}) });
  return { gold: r.payoutGold, won: r.won, xp: computeHeistNotoriety(r.record).total };
}

const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

console.log(`Bankrolled jobs: ${runs} paired heists per skill${crew.length ? `, crew ${crew.join('+')}` : ', no crew'}\n`);
console.log('location  skill     win plain  win bank   payout plain  payout bank  stake   net/job   xp plain  xp bank');
for (const location of LOCATIONS.filter(l => isLocationPlayable(l.id) && (!only || only.includes(l.id)))) {
  for (const skill of SKILL_LEVELS) {
    const seeds = Array.from({ length: runs }, (_, i) => deriveSeed(baseSeed, i));
    const plain = seeds.map(seed => play(location.id, skill, seed));
    const golds = plain.map(p => p.gold);
    const stake = stakeRate === null ? bankrollStake(golds) : Math.max(250, Math.round((stakeRate * median(golds)) / 250) * 250);
    const bank = seeds.map(seed => play(location.id, skill, seed, stake));
    const net = avg(bank.map(b => b.gold)) - stake - avg(plain.map(p => p.gold));
    console.log([
      location.id.padEnd(9),
      skill.padEnd(9),
      pct(avg(plain.map(p => Number(p.won)))).padEnd(10),
      pct(avg(bank.map(b => Number(b.won)))).padEnd(10),
      avg(plain.map(p => p.gold)).toFixed(0).padEnd(13),
      avg(bank.map(b => b.gold)).toFixed(0).padEnd(12),
      String(stake).padEnd(7),
      net.toFixed(0).padEnd(9),
      avg(plain.map(p => p.xp)).toFixed(0).padEnd(9),
      avg(bank.map(b => b.xp)).toFixed(0),
    ].join(' '));
  }
}
