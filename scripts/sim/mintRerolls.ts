// What reworking Mint jobs is worth: the same seeds played as rolled, and with the reroll policy.
// npx ts-node -P tsconfig.sim.json scripts/sim/mintRerolls.ts [--runs n] [--seed n] [--below n] [--max-price n]
import './shims';
import { getLocation, setMintPreview } from '../../src/data/locations';
import { installSimClock } from '../../src/sim/clock';
import { runHeist } from '../../src/sim/heist';
import { MintRerollPolicy } from '../../src/sim/mintJobs';
import { DEFAULT_SHOP_POLICY, mintJobValuesFor, resetAccount, takeMintJob } from '../../src/sim/modes';
import { SKILL_LEVELS, SKILL_PROFILES } from '../../src/sim/profiles';
import { deriveSeed, mulberry32 } from '../../src/sim/rng';
import { useHistoryStore } from '../../src/store/historyStore';
import { FIXERS_CALL_ID, SCOUT_THE_JOB_ID } from '../../src/data/marketItems';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
};
const runs = Number(arg('runs') ?? 1000);
const baseSeed = Number(arg('seed') ?? 1);
const policy: MintRerollPolicy = {
  rerollBelow: Number(arg('below') ?? DEFAULT_SHOP_POLICY.mintRerolls!.rerollBelow),
  maxPrice: Number(arg('max-price') ?? DEFAULT_SHOP_POLICY.mintRerolls!.maxPrice),
};

setMintPreview(true);
const clock = installSimClock();
const fee = getLocation('mint').entryFee;
const mean = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;

type Arm = 'rolled' | 'paid' | 'fixer' | 'scout';
const ARMS: Arm[] = ['rolled', 'paid', 'fixer', 'scout'];
const GRANT: Record<Arm, Record<string, number>> = {
  rolled: {},
  paid: {},
  fixer: { [FIXERS_CALL_ID]: 1 },
  scout: { [SCOUT_THE_JOB_ID]: 1 },
};

console.log(`Mint rerolls: ${runs} jobs per skill, rework below ${policy.rerollBelow}, at most ${policy.maxPrice} a reroll`);
console.log('Net per job after fee and reroll gold. fixer/scout: one item in hand, then paid rerolls; item cost not taken off\n');
console.log('skill     as rolled   paid only  rerolls/job   + Fixer\'s Call (use rate)   + Scout the Job (use rate)');
for (const skill of SKILL_LEVELS) {
  const profile = SKILL_PROFILES[skill];
  const values = mintJobValuesFor(profile, clock);
  const net: Record<Arm, number[]> = { rolled: [], paid: [], fixer: [], scout: [] };
  let paidRerolls = 0;
  let fixerUses = 0;
  let scoutUses = 0;
  for (let i = 0; i < runs; i++) {
    const seed = deriveSeed(baseSeed, i);
    for (const arm of ARMS) {
      resetAccount(GRANT[arm]);
      useHistoryStore.setState({ lifetimeGold: 1_000_000 });
      const mint = takeMintJob(arm === 'rolled' ? null : policy, values, fee, mulberry32(deriveSeed(seed, 7)));
      const r = runHeist({ profile, crew: [], seed, clock, locationId: 'mint', job: mint.job, rerollGold: mint.rerollGold });
      net[arm].push(r.payoutGold - fee - mint.rerollGold);
      if (arm === 'paid') paidRerolls += mint.rerolls;
      fixerUses += mint.fixerCalls;
      scoutUses += mint.scouts;
    }
  }
  const m = (arm: Arm) => mean(net[arm]);
  const vs = (arm: Arm, uses: number) => `${(m(arm) - m('paid')).toFixed(0).padStart(6)} (${((uses / runs) * 100).toFixed(0)}%)`;
  console.log(
    `${skill.padEnd(9)} ${m('rolled').toFixed(0).padStart(9)}  ${m('paid').toFixed(0).padStart(9)}  ${(paidRerolls / runs).toFixed(2).padStart(11)}`
    + `   ${vs('fixer', fixerUses).padStart(26)}   ${vs('scout', scoutUses).padStart(26)}`,
  );
}
clock.restore();
