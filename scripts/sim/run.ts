import './shims';
import fs from 'fs';
import path from 'path';
import { installSimClock } from '../../src/sim/clock';
import {
  CampaignResult,
  DEFAULT_SHOP_POLICY,
  Loadout,
  runCampaign,
  runFresh,
  runRoi,
  summarizeProgression,
} from '../../src/sim/modes';
import { SKILL_LEVELS, SKILL_PROFILES, SkillLevel } from '../../src/sim/profiles';
import { formatFresh, formatProgression, formatRoi } from '../../src/sim/report';
import { deriveSeed } from '../../src/sim/rng';
import { summarizeFresh } from '../../src/sim/stats';
import { isLocationPlayable, LOCATION_IDS } from '../../src/data/locations';
import { isLocationReleased, releaseFullGame } from '../../src/constants/release';
import { CrewMemberId } from '../../src/types/crew';
import { LocationId } from '../../src/types/location';

const HELP = `Card Heist playthrough bot

  npm run sim -- [options]

  --mode <fresh|roi|progression|all>   default: fresh
  --skill <novice|average|expert|all>  default: all
  --location <id>    bank|jewelry|casino|museum|mint      (default bank; campaigns pick their own unless set)
  --runs <n>         heists per skill in fresh mode       (default 1000)
  --roi-runs <n>     paired heists per item in roi mode    (default 400)
  --campaigns <n>    campaigns per skill in progression    (default 30)
  --heists <n>       heists per campaign                   (default 100)
  --spend <0-1>      share of banked gold spent on consumables each visit (default 0.25)
  --crew <a,b>       crew for fresh mode, e.g. bishop,tico
  --items <a,b:2>    starting inventory for fresh mode, e.g. fuzzy-math,smoke-bomb:2
  --unreleased       play the whole game on main: held-back locations and features too
  --seed <n>         base seed (default 1)
  --out <file>       JSON output path (default sim-results/<mode>-<timestamp>.json)
  --raw              include every heist in the JSON (fresh mode)
`;

function parseArgs(argv: string[]): Record<string, string | true> {
  const args: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) args[a.slice(2)] = true;
    else args[a.slice(2)] = argv[++i];
  }
  return args;
}

function intArg(args: Record<string, string | true>, key: string, fallback: number): number {
  const v = args[key];
  if (typeof v !== 'string') return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`--${key} must be a positive number`);
  return Math.floor(n);
}

function parseLoadout(args: Record<string, string | true>): Loadout {
  const list = (key: string) => (typeof args[key] === 'string' ? (args[key] as string).split(',').filter(Boolean) : []);
  const inventory: Record<string, number> = {};
  for (const entry of list('items')) {
    const [id, qty] = entry.split(':');
    inventory[id] = qty ? Number(qty) : 1;
  }
  return { crew: list('crew') as CrewMemberId[], inventory };
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(HELP);
    return;
  }
  const mode = typeof args.mode === 'string' ? args.mode : 'fresh';
  if (!['fresh', 'roi', 'progression', 'all'].includes(mode)) throw new Error(`Unknown --mode ${mode}`);
  const skillArg = typeof args.skill === 'string' ? args.skill : 'all';
  const skills: SkillLevel[] = skillArg === 'all' ? SKILL_LEVELS : [skillArg as SkillLevel];
  if (!skills.every(s => SKILL_LEVELS.includes(s))) throw new Error(`Unknown --skill ${skillArg}`);
  const locationId = (typeof args.location === 'string' ? args.location : 'bank') as LocationId;
  if (!LOCATION_IDS.includes(locationId)) throw new Error(`Unknown --location ${locationId}`);
  if (!isLocationPlayable(locationId)) throw new Error(`--location ${locationId} has no built games yet`);
  // Campaigns climb locations on their own unless one is pinned
  const pinnedLocation = typeof args.location === 'string' ? locationId : undefined;
  // Campaigns play this release unless --unreleased is set or a held-back location is pinned
  const includeUnreleased = !!args.unreleased || !isLocationReleased(locationId);
  if (includeUnreleased) releaseFullGame();
  const seed = intArg(args, 'seed', 1);
  const spendFraction = typeof args.spend === 'string' ? Number(args.spend) : DEFAULT_SHOP_POLICY.consumableBudgetFraction;

  const clock = installSimClock();
  const wallStart = process.hrtime.bigint();
  const output: Record<string, unknown> = {
    meta: {
      generatedAt: new Date().toISOString(),
      appVersion: JSON.parse(fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8')).version,
      args,
      seed,
      skills,
      locationId,
      includeUnreleased,
    },
  };

  if (mode === 'fresh' || mode === 'all') {
    const runs = intArg(args, 'runs', 1000);
    const loadout = parseLoadout(args);
    const summaries = [];
    const raw: Record<string, unknown[]> = {};
    for (const skill of skills) {
      const results = runFresh({ profile: SKILL_PROFILES[skill], runs, seed, clock, loadout, locationId });
      summaries.push(summarizeFresh(skill, results));
      if (args.raw) raw[skill] = results.map(({ record, ...rest }) => rest);
    }
    const hasLoadout = loadout.crew.length > 0 || Object.keys(loadout.inventory).length > 0;
    const title = hasLoadout ? 'FRESH (custom loadout)' : undefined;
    const label = hasLoadout ? `\nLoadout: crew=[${loadout.crew.join(', ')}] items=${JSON.stringify(loadout.inventory)}` : '';
    console.log(`\n${formatFresh(summaries, title)}${label}\n`);
    output.fresh = { loadout, summaries, ...(args.raw ? { raw } : {}) };
  }

  if (mode === 'roi' || mode === 'all') {
    const runs = intArg(args, 'roi-runs', 400);
    const reports = skills.map(skill => runRoi({ profile: SKILL_PROFILES[skill], runs, seed, clock, locationId }));
    for (const r of reports) console.log(`\n${formatRoi(r)}\n`);
    output.roi = reports;
  }

  if (mode === 'progression' || mode === 'all') {
    const campaigns = intArg(args, 'campaigns', 30);
    const heists = intArg(args, 'heists', 100);
    const policy = { ...DEFAULT_SHOP_POLICY, consumableBudgetFraction: spendFraction };
    const summaries = skills.map(skill => {
      const results: CampaignResult[] = [];
      for (let c = 0; c < campaigns; c++) {
        results.push(runCampaign({ profile: SKILL_PROFILES[skill], heists, seed: deriveSeed(seed, 10_000 + c), clock, policy, locationId: pinnedLocation }));
      }
      return summarizeProgression(skill, heists, results);
    });
    console.log(`\n${formatProgression(summaries)}\n`);
    output.progression = { policy, summaries };
  }

  clock.restore();
  const outPath =
    typeof args.out === 'string'
      ? path.resolve(args.out)
      : path.join(__dirname, '../../sim-results', `${mode}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
  const seconds = Number(process.hrtime.bigint() - wallStart) / 1e9;
  console.log(`Wrote ${path.relative(process.cwd(), outPath)} in ${seconds.toFixed(1)}s`);
}

main();
