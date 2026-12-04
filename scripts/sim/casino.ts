// The Casino's games on their own, until the Casino is live in the main sim.
// npx ts-node -P tsconfig.sim.json scripts/sim/casino.ts [--game chase|tumblers] [--runs n] [--seed n]
import './shims';
import { useChaseStore } from '../../src/store/chaseStore';
import { useTumblersStore } from '../../src/store/tumblersStore';
import { playChase } from '../../src/sim/chaseBot';
import { playTumblers } from '../../src/sim/tumblersBot';
import { SKILL_LEVELS, SKILL_PROFILES } from '../../src/sim/profiles';
import { deriveSeed, seedGlobalRandom } from '../../src/sim/rng';
import { percentile } from '../../src/sim/stats';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
};
const runs = Number(arg('runs') ?? 1000);
const baseSeed = Number(arg('seed') ?? 1);
const game = arg('game');

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const seconds = (started: number) => `${((Date.now() - started) / 1000).toFixed(1)}s`;

function seeded<T>(i: number, play: () => T): T {
  const restore = seedGlobalRandom(deriveSeed(baseSeed, i));
  try {
    return play();
  } finally {
    restore();
  }
}

function runChase() {
  console.log(`The Chase, ${runs} games per skill\n`);
  console.log('skill     escape  trick win  tricks/game  trump wins');
  for (const skill of SKILL_LEVELS) {
    const started = Date.now();
    let wins = 0;
    let playerTricks = 0;
    let tricks = 0;
    let trumpWins = 0;
    for (let i = 0; i < runs; i++) {
      const result = seeded(i, () => {
        useChaseStore.getState().initGame();
        return playChase(SKILL_PROFILES[skill].chase);
      });
      if (result.won) wins++;
      playerTricks += result.playerTricks;
      tricks += result.tricksPlayed;
      trumpWins += result.trumpWins;
    }
    console.log(
      `${skill.padEnd(8)}  ${pct(wins / runs).padStart(6)}  ${pct(playerTricks / tricks).padStart(9)}  ${(tricks / runs).toFixed(2).padStart(11)}  ${(trumpWins / runs).toFixed(2).padStart(10)}   (${seconds(started)})`,
    );
  }
}

function runTumblers() {
  console.log(`Tumblers, ${runs} games per skill\n`);
  console.log('skill     gold avg  p10 / p50 / p90      right calls  cracked  jammed');
  for (const skill of SKILL_LEVELS) {
    const scores: number[] = [];
    let calls = 0;
    let right = 0;
    let cracked = 0;
    let jammed = 0;
    for (let i = 0; i < runs; i++) {
      const result = seeded(i, () => {
        useTumblersStore.getState().initGame();
        return playTumblers(SKILL_PROFILES[skill].tumblers);
      });
      scores.push(result.score);
      calls += result.calls;
      right += result.rightCalls;
      cracked += result.cracked;
      jammed += result.jammed;
    }
    const avg = scores.reduce((a, b) => a + b, 0) / runs;
    const sorted = [...scores].sort((a, b) => a - b);
    const spread = [10, 50, 90].map(p => Math.round(percentile(sorted, p))).join(' / ');
    console.log(
      `${skill.padEnd(8)}  ${Math.round(avg).toString().padStart(8)}  ${spread.padEnd(19)}  ${pct(right / calls).padStart(11)}  ${(cracked / runs).toFixed(2).padStart(7)}  ${(jammed / runs).toFixed(2).padStart(6)}`,
    );
  }
}

if (!game || game === 'chase') runChase();
if (!game) console.log('');
if (!game || game === 'tumblers') runTumblers();
