// The Chase on its own, until the Casino is live in the main sim.
// npx ts-node -P tsconfig.sim.json scripts/sim/chase.ts [--runs n] [--seed n]
import './shims';
import { useChaseStore } from '../../src/store/chaseStore';
import { playChase } from '../../src/sim/chaseBot';
import { SKILL_LEVELS, SKILL_PROFILES } from '../../src/sim/profiles';
import { deriveSeed, seedGlobalRandom } from '../../src/sim/rng';

const arg = (name: string, fallback: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : Number(process.argv[i + 1]);
};
const runs = arg('runs', 1000);
const baseSeed = arg('seed', 1);

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
console.log(`The Chase, ${runs} games per skill\n`);
console.log('skill     escape  trick win  tricks/game  trump wins');
for (const skill of SKILL_LEVELS) {
  const started = Date.now();
  let wins = 0;
  let playerTricks = 0;
  let tricks = 0;
  let trumpWins = 0;
  for (let i = 0; i < runs; i++) {
    const restore = seedGlobalRandom(deriveSeed(baseSeed, i));
    useChaseStore.getState().initGame();
    const result = playChase(SKILL_PROFILES[skill].chase);
    restore();
    if (result.won) wins++;
    playerTricks += result.playerTricks;
    tricks += result.tricksPlayed;
    trumpWins += result.trumpWins;
  }
  console.log(
    `${skill.padEnd(8)}  ${pct(wins / runs).padStart(6)}  ${pct(playerTricks / tricks).padStart(9)}  ${(tricks / runs).toFixed(2).padStart(11)}  ${(trumpWins / runs).toFixed(2).padStart(10)}   (${((Date.now() - started) / 1000).toFixed(1)}s)`,
  );
}
