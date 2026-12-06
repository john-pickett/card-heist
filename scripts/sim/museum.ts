// The Museum's games on their own, until the Museum is live in the main sim.
// npx ts-node -P tsconfig.sim.json scripts/sim/museum.ts [--game combination|sewer|solver] [--runs n] [--seed n] [--crew id,id]
import './shims';
import { playCombination } from '../../src/sim/combinationBot';
import { playSewerTunnels } from '../../src/sim/sewerBot';
import { SKILL_LEVELS, SKILL_PROFILES } from '../../src/sim/profiles';
import { deriveSeed, seedGlobalRandom } from '../../src/sim/rng';
import { percentile } from '../../src/sim/stats';
import { useCombinationStore } from '../../src/store/combinationStore';
import { useSewerTunnelsStore } from '../../src/store/sewerTunnelsStore';
import { SEWER_CLEAN_GAP, SEWER_FREE_CELLS, SEWER_MOVES_PER_POLICE_SECTION, SEWER_SOLVER_NODE_LIMIT } from '../../src/constants/museumBalance';
import { dealSewer, solveSewer } from '../../src/utils/sewerRules';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
};
const runs = Number(arg('runs') ?? 500);
const baseSeed = Number(arg('seed') ?? 1);
const game = arg('game');
const crew = arg('crew')?.split(',') ?? [];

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

function runSewer() {
  console.log(`Sewer Tunnels, ${runs} games per skill${crew.length ? ` (crew: ${crew.join(', ')})` : ''}\n`);
  console.log('skill     escape  clean  solved  moves p10/p50/p90  home avg  ms/game');
  for (const skill of SKILL_LEVELS) {
    const started = Date.now();
    let wins = 0;
    let clean = 0;
    let solved = 0;
    let home = 0;
    const moves: number[] = [];
    for (let i = 0; i < runs; i++) {
      const result = seeded(i, () => {
        useSewerTunnelsStore.getState().initGame(crew);
        return playSewerTunnels(SKILL_PROFILES[skill].sewer);
      });
      if (result.won) wins++;
      if (result.won && result.closestGap >= SEWER_CLEAN_GAP) clean++;
      if (result.solved) solved++;
      home += result.cardsHome;
      moves.push(result.movesMade);
    }
    const msPerGame = (Date.now() - started) / runs;
    console.log(
      `${skill.padEnd(8)}  ${pct(wins / runs).padStart(6)}  ${pct(clean / runs).padStart(5)}  ${pct(solved / runs).padStart(6)}  ${spreadOf(moves).padEnd(17)}  ${(home / runs).toFixed(1).padStart(8)}  ${msPerGame.toFixed(0).padStart(7)}`,
    );
  }
}

function runCombination() {
  console.log(`The Combination, ${runs} games per skill${crew.length ? ` (crew: ${crew.join(', ')})` : ''}\n`);
  console.log('skill     loot avg  p10 / p50 / p90  cracked  in par  guesses per vault   pool left');
  for (const skill of SKILL_LEVELS) {
    const loot: number[] = [];
    let cracked = 0;
    let withinPar = 0;
    let poolLeft = 0;
    const guesses = [0, 0, 0];
    for (let i = 0; i < runs; i++) {
      const result = seeded(i, () => {
        useCombinationStore.getState().initGame(crew);
        return playCombination(SKILL_PROFILES[skill].combination);
      });
      loot.push(result.loot);
      cracked += result.cracked;
      withinPar += result.withinPar;
      poolLeft += result.poolLeft;
      result.guesses.forEach((g, v) => (guesses[v] += g));
    }
    const avg = loot.reduce((a, b) => a + b, 0) / runs;
    console.log(
      `${skill.padEnd(8)}  ${Math.round(avg).toString().padStart(8)}  ${spreadOf(loot).padEnd(15)}  ${(cracked / runs).toFixed(2).padStart(7)}  ${(withinPar / runs).toFixed(2).padStart(6)}  ${guesses.map(g => (g / runs).toFixed(1)).join(' / ').padEnd(18)}  ${(poolLeft / runs).toFixed(1).padStart(9)}`,
    );
  }
}

// How often a fresh deal can be escaped at all, and how long the solver takes to say so
function runSolver() {
  console.log(`Solver on ${runs} fresh deals, node limit ${SEWER_SOLVER_NODE_LIMIT}\n`);
  const started = Date.now();
  const times: number[] = [];
  let found = 0;
  for (let i = 0; i < runs; i++) {
    const t = Date.now();
    const plan = seeded(i, () =>
      solveSewer(dealSewer(SEWER_FREE_CELLS), { policeSteps: 0, bonusSections: 0, smokeMovesLeft: 0, movesPerSection: SEWER_MOVES_PER_POLICE_SECTION }, SEWER_SOLVER_NODE_LIMIT),
    );
    times.push(Date.now() - t);
    if (plan) found++;
  }
  console.log(`escapable within the police budget: ${pct(found / runs)}`);
  console.log(`ms per deal p10/p50/p90: ${spreadOf(times)}   max ${Math.max(...times)}   (${seconds(started)})`);
}

const games: Record<string, () => void> = { combination: runCombination, sewer: runSewer, solver: runSolver };
for (const [name, run] of Object.entries(games)) {
  if (game && game !== name) continue;
  run();
  console.log('');
}
