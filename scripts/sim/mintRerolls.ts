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

console.log(`Mint rerolls: ${runs} jobs per skill, reroll below ${policy.rerollBelow}, at most ${policy.maxPrice} a reroll\n`);
console.log('skill     as rolled   reworked   change   rerolls/job   reroll gold/job');
for (const skill of SKILL_LEVELS) {
  const profile = SKILL_PROFILES[skill];
  const values = mintJobValuesFor(profile, clock);
  const plain: number[] = [];
  const reworked: number[] = [];
  let rerolls = 0;
  let rerollGold = 0;
  for (let i = 0; i < runs; i++) {
    const seed = deriveSeed(baseSeed, i);
    for (const rework of [false, true]) {
      resetAccount();
      useHistoryStore.setState({ lifetimeGold: 1_000_000 });
      const mint = takeMintJob(rework ? policy : null, values, fee, mulberry32(deriveSeed(seed, 7)));
      const r = runHeist({ profile, crew: [], seed, clock, locationId: 'mint', job: mint.job, rerollGold: mint.rerollGold });
      const net = r.payoutGold - fee - mint.rerollGold;
      if (rework) {
        reworked.push(net);
        rerolls += mint.rerolls;
        rerollGold += mint.rerollGold;
      } else {
        plain.push(net);
      }
    }
  }
  const [a, b] = [mean(plain), mean(reworked)];
  console.log(
    `${skill.padEnd(9)} ${a.toFixed(0).padStart(9)}  ${b.toFixed(0).padStart(9)}  ${(b - a).toFixed(0).padStart(7)}`
    + `   ${(rerolls / runs).toFixed(2).padStart(11)}   ${(rerollGold / runs).toFixed(0).padStart(15)}`,
  );
}
clock.restore();
