// Finds heists that tell a story in a short video, and the exact moves to replay them in the app.
//   npm run highlights -- --seeds 200 --out <file.md> --json <file.json>
//   npm run highlights -- --seed 17 --skill expert --json <file.json>   (one heist, every story it earns)
import './shims';
import fs from 'fs';
import { installSimClock } from '../../src/sim/clock';
import { resetAccount } from '../../src/sim/modes';
import { runHeist, HeistResult } from '../../src/sim/heist';
import { SKILL_LEVELS, SKILL_PROFILES, SkillLevel } from '../../src/sim/profiles';
import { LoggedAction, recordActions } from '../../src/sim/actionLog';

const CLIP_LOCATIONS = ['bank'];

interface Pick {
  tag: string;
  location: string;
  seed: number;
  skill: SkillLevel;
  why: string;
  hook: string;
  // seconds the act takes to replay at the recorder's pace, a guide to clip length
  seconds: { act1: number; act2: number; act3: number };
  payout: number;
  haul: number;
  won: boolean;
  acts: { act1: LoggedAction[]; act2: LoggedAction[]; act3: LoggedAction[] };
  escape: { turn: number; you: number; cops: number }[];
}

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const seedCount = Number(flag('seeds') ?? 100);
const oneSeed = flag('seed') ? Number(flag('seed')) : null;
const skills = (flag('skill') ? [flag('skill')] : SKILL_LEVELS) as SkillLevel[];
const location = flag('location') ?? 'bank';
if (!CLIP_LOCATIONS.includes(location)) throw new Error(`The recorder can play ${CLIP_LOCATIONS.join(', ')} so far`);

function splitActs(actions: LoggedAction[]) {
  const byStore = (store: string) => {
    const own = actions.filter(a => a.store === store);
    const start = own.map(a => a.action).lastIndexOf('initGame');
    return own.slice(Math.max(0, start));
  };
  return { act1: byStore('sneakIn'), act2: byStore('vault'), act3: byStore('escape') };
}

function escapeTrack(act3: LoggedAction[]) {
  const track: Pick['escape'] = [];
  for (const a of act3) {
    const m = a.after.match(/turn (\d+) you (\d+) cops (\d+)/);
    if (!m) continue;
    const point = { turn: Number(m[1]), you: Number(m[2]), cops: Number(m[3]) };
    const last = track.at(-1);
    if (!last || last.you !== point.you || last.cops !== point.cops) track.push(point);
  }
  return track;
}

// Rough replay pace: what the recorder spends on each move
function seconds(acts: Pick['acts']) {
  const s = (list: LoggedAction[], per: Record<string, number>) =>
    Math.round(list.reduce((sum, a) => sum + (per[a.action] ?? 0), 0));
  return {
    act1: s(acts.act1, { placeOnArea: 1.2, returnAreaToHand: 0.8 }),
    act2: s(acts.act2, { assignCard: 0.9, chooseAceValue: 0.6, standVault: 0.6, flipCard: 0.3 }),
    act3: s(acts.act3, { toggleSelect: 0.35, layMeld: 1, discard: 1.4, runPoliceTurn: 1, endPoliceTurn: 0.8 }),
  };
}

function tagHeist(h: HeistResult, base: Omit<Pick, 'tag' | 'why' | 'hook'>): Pick[] {
  const picks: Pick[] = [];
  const add = (tag: string, why: string, hook: string) => picks.push({ tag, why, hook, ...base });
  const track = base.escape;
  const end = track.at(-1)!;
  const turns = end.turn;
  const won = h.act3.won;
  const vaults = h.act2.vaults;
  const exact = vaults.filter(v => v.result === 'exact').length;
  const busts = vaults.filter(v => v.result === 'busted');
  // the escape ends the moment you reach the exit, so two steps is as close as the police get on a win
  const played = track.filter(p => p.turn >= 1);

  if (won && end.cops - end.you === 2) add('photoFinish', `out on turn ${turns} with the police two steps back`, 'They were RIGHT behind me.');
  if (!won && end.you === 2) add('heartbreak', `caught one step from the exit on turn ${turns}`, 'One step from the door.');
  const cornered = played.find(p => p.cops - p.you === 1 && p.you >= 4);
  if (won && cornered) add('comeback', `police one step behind at step ${cornered.you} on turn ${cornered.turn}, still escaped`, 'Cops on my heels. Long way out.');
  if (!won && h.haul >= 1300) add('lostTheHaul', `${h.haul} gold in the bag, caught: kept ${h.payoutGold}`, `${h.haul.toLocaleString()} gold in the bag.`);
  if (won && h.haul >= 1400) add('bigScore', `escaped with ${h.payoutGold} gold`, `Biggest score of the night.`);
  if (exact === vaults.length) add('perfectVaults', `all ${vaults.length} vaults exact: ${vaults.map(v => v.target).join(', ')}`, 'Every vault. Exact.');
  const near = busts.filter(v => v.sum - v.target === 1);
  if (near.length) add('oneOver', `vault busted by one (${near[0].sum}/${near[0].target})`, 'Over by ONE.');
  if (won && end.cops >= 6) add('cleanGetaway', `out in ${turns} turns, the police never moved`, 'In and out. No sirens.');
  return picks;
}

const clock = installSimClock();
const picks: Pick[] = [];
const seeds = oneSeed !== null ? [oneSeed] : Array.from({ length: seedCount }, (_, i) => i + 1);
for (const skill of skills) {
  for (const seed of seeds) {
    resetAccount();
    const { result: h, actions } = recordActions(clock, () =>
      runHeist({ profile: SKILL_PROFILES[skill], crew: [], seed, clock, locationId: location as 'bank' }),
    );
    if (h.retryAct3) continue;
    const acts = splitActs(actions);
    const base = {
      location, seed, skill, acts,
      seconds: seconds(acts),
      payout: h.payoutGold, haul: h.haul, won: h.won,
      escape: escapeTrack(acts.act3),
    };
    picks.push(...tagHeist(h, base));
  }
}
clock.restore();

const tags = [...new Set(picks.map(p => p.tag))];
// Shortest escapes first: a clip lives or dies on length
picks.sort((a, b) => tags.indexOf(a.tag) - tags.indexOf(b.tag) || a.seconds.act3 - b.seconds.act3);

const json = flag('json');
if (json) fs.writeFileSync(json, JSON.stringify(picks));
const out = flag('out');
if (out) {
  const lines = [`# Card Heist highlights`, '', `${seeds.length * skills.length} heists at the ${location}, ${skills.join('/')} bots.`, ''];
  for (const tag of tags) {
    const list = picks.filter(p => p.tag === tag);
    lines.push(`## ${tag} (${list.length})`, '');
    for (const p of list.slice(0, 12)) {
      lines.push(`### seed ${p.seed}, ${p.skill}`);
      lines.push(`- ${p.why}`, `- Hook: "${p.hook}"`, `- Haul ${p.haul}, paid ${p.payout}, ${p.won ? 'escaped' : 'caught'}`);
      lines.push(`- Replay: act 1 ~${p.seconds.act1}s, act 2 ~${p.seconds.act2}s, act 3 ~${p.seconds.act3}s`);
      lines.push(`- Escape (you/cops by turn): ${p.escape.map(e => `${e.turn}:${e.you}/${e.cops}`).join(' ')}`);
      lines.push(`- Record: \`npm run clip -- ${p.location} ${p.seed} --skill ${p.skill} --tag ${p.tag}\``, '');
    }
  }
  fs.writeFileSync(out, lines.join('\n'));
}
const counts = tags.map(t => `${t} ${picks.filter(p => p.tag === t).length}`).join(', ');
console.log(`${picks.length} picks: ${counts}`);
