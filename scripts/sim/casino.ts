// The Casino's games on their own, until the Casino is live in the main sim.
// npx ts-node -P tsconfig.sim.json scripts/sim/casino.ts [--game disguise|tumblers|chase] [--runs n] [--seed n]
import './shims';
import { installSimClock } from '../../src/sim/clock';
import { playDisguise } from '../../src/sim/disguiseBot';
import { useChaseStore } from '../../src/store/chaseStore';
import { useDisguiseStore } from '../../src/store/disguiseStore';
import { useTumblersStore } from '../../src/store/tumblersStore';
import { playChase } from '../../src/sim/chaseBot';
import { playTumblers } from '../../src/sim/tumblersBot';
import { SKILL_LEVELS, SKILL_PROFILES } from '../../src/sim/profiles';
import { deriveSeed, seedGlobalRandom } from '../../src/sim/rng';
import { percentile } from '../../src/sim/stats';
import { disguiseBaseBonus, passesDisguise } from '../../src/utils/disguiseRules';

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

const spreadOf = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return [10, 50, 90].map(p => Math.round(percentile(sorted, p))).join(' / ');
};

function runDisguise() {
  console.log(`The Disguise, ${runs} games per skill\n`);
  console.log('skill     score avg  p10 / p50 / p90  passed  timeout  bonus avg  time p50');
  const clock = installSimClock();
  for (const skill of SKILL_LEVELS) {
    const scores: number[] = [];
    const times: number[] = [];
    let passed = 0;
    let timeouts = 0;
    let bonus = 0;
    for (let i = 0; i < runs; i++) {
      const result = seeded(i, () => {
        useDisguiseStore.getState().initGame();
        return playDisguise(SKILL_PROFILES[skill].disguise, clock);
      });
      scores.push(result.score);
      if (result.elapsedMs !== null) times.push(result.elapsedMs / 1000);
      if (result.timedOut) timeouts++;
      else if (passesDisguise(result.score)) passed++;
      bonus += disguiseBaseBonus(result.score, result.timedOut);
    }
    const avg = scores.reduce((a, b) => a + b, 0) / runs;
    console.log(
      `${skill.padEnd(8)}  ${avg.toFixed(1).padStart(9)}  ${spreadOf(scores).padEnd(15)}  ${pct(passed / runs).padStart(6)}  ${pct(timeouts / runs).padStart(7)}  ${Math.round(bonus / runs).toString().padStart(9)}  ${spreadOf(times).split(' / ')[1].padStart(8)}`,
    );
  }
  clock.restore();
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
    const spread = spreadOf(scores);
    console.log(
      `${skill.padEnd(8)}  ${Math.round(avg).toString().padStart(8)}  ${spread.padEnd(19)}  ${pct(right / calls).padStart(11)}  ${(cracked / runs).toFixed(2).padStart(7)}  ${(jammed / runs).toFixed(2).padStart(6)}`,
    );
  }
}

const games: Record<string, () => void> = { disguise: runDisguise, tumblers: runTumblers, chase: runChase };
for (const [name, run] of Object.entries(games)) {
  if (game && game !== name) continue;
  run();
  console.log('');
}
