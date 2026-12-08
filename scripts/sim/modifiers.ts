// What each job modifier costs: every game played at its home location with and without its modifier, on the same seeds.
// npx ts-node -P tsconfig.sim.json scripts/sim/modifiers.ts [--runs n] [--seed n] [--only id,id]
import './shims';
import { JOB_MODIFIERS } from '../../src/data/jobModifiers';
import { LOCATIONS } from '../../src/data/locations';
import { installSimClock } from '../../src/sim/clock';
import { runHeist } from '../../src/sim/heist';
import { resetAccount } from '../../src/sim/modes';
import { SKILL_LEVELS, SKILL_PROFILES } from '../../src/sim/profiles';
import { deriveSeed } from '../../src/sim/rng';
import { JobModifier } from '../../src/types/jobModifier';
import { LocationId } from '../../src/types/location';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
};
const runs = Number(arg('runs') ?? 1000);
const baseSeed = Number(arg('seed') ?? 1);
const only = arg('only')?.split(',');

const clock = installSimClock();

function homeOf(modifier: JobModifier): LocationId {
  const home = LOCATIONS.find(l =>
    l.id !== 'mint' && [...l.variantPool.act1, ...l.variantPool.act2, ...l.variantPool.act3].includes(modifier.variant as never),
  );
  if (!home) throw new Error(`No home location for ${modifier.variant}`);
  return home.id;
}

function actOf(modifier: JobModifier): 'act1' | 'act2' | 'act3' {
  const home = LOCATIONS.find(l => l.id === homeOf(modifier))!;
  if (home.variantPool.act1.includes(modifier.variant as never)) return 'act1';
  if (home.variantPool.act2.includes(modifier.variant as never)) return 'act2';
  return 'act3';
}

console.log(`Job modifiers: ${runs} paired heists per skill at each game's home location\n`);
console.log('modifier         game               skill     off        on         change');
for (const modifier of JOB_MODIFIERS.filter(m => !only || only.includes(m.id))) {
  const locationId = homeOf(modifier);
  const act = actOf(modifier);
  for (const skill of SKILL_LEVELS) {
    let off = 0;
    let on = 0;
    for (let i = 0; i < runs; i++) {
      const seed = deriveSeed(baseSeed, i);
      const play = (modifiers: JobModifier['id'][]) => {
        resetAccount();
        const r = runHeist({ profile: SKILL_PROFILES[skill], crew: [], seed, clock, locationId, modifiers });
        return act === 'act3' ? (r.act3.won ? 1 : 0) : r[act].gold;
      };
      off += play([]);
      on += play([modifier.id]);
    }
    const fmt = (total: number) => (act === 'act3' ? `${((total / runs) * 100).toFixed(1)}%` : (total / runs).toFixed(0));
    const change = act === 'act3' ? `${(((on - off) / runs) * 100).toFixed(1)} pts` : `${(((on - off) / Math.max(1, off)) * 100).toFixed(1)}%`;
    console.log(`${modifier.id.padEnd(16)} ${modifier.variant.padEnd(18)} ${skill.padEnd(9)} ${fmt(off).padEnd(10)} ${fmt(on).padEnd(10)} ${change}`);
  }
}
