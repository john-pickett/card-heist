import { CHASE_CLEAN_POLICE_TRICKS, DISGUISE_PASS_SCORE, DISGUISE_SHARP_OVER } from '../constants/casinoBalance';
import { SHOWROOM_FAST_MS } from '../constants/jewelryBalance';
import { BANKROLL_XP_BONUS } from '../constants/bankrollBalance';
import { LOCATIONS } from '../data/locations';
import { isLocationReleased } from '../constants/release';
import { BLACK_MARKET_LEVEL, MARKET_TIER_IDS, MARKET_TIER_LEVELS } from '../data/marketItems';
import { CREW_HIRE_LEVEL, HIDEOUT_LEVEL } from './crewRules';
import { ChaseRecord, EscapeRecord, HeistRecord, RooftopRecord, SewerTunnelsRecord } from '../types/history';
import { LocationId } from '../types/location';
import { handRankIndex } from './pokerHands';
import { LadderMilestone, LadderRung, LevelProgress, LevelUpReward, NotorietyBreakdown } from '../types/notoriety';
import { SEWER_CLEAN_GAP, TRIPWIRES_FAST_LEFT_MS } from '../constants/museumBalance';
import { SENSOR_SLOTS } from './tripwiresRules';

export const NOTORIETY_BASE_XP: Record<LocationId, number> = {
  bank: 100,
  jewelry: 150,
  casino: 200,
  museum: 300,
  mint: 400,
};
export const CAUGHT_XP_RATE = 0.4;
export const FAST_BREAK_IN_MS = 30_000;
export const FAST_BREAK_IN_XP = 25;
export const PERFECT_HIT_XP = 15;
export const CLEAN_ESCAPE_XP = 25;

export const OBOLS_PER_LEVEL = 1;
export const OBOLS_PER_UNLOCK_LEVEL = 2;
export const CALLING_CARD_OBOLS = 1;
// Players with heists from before the ladder start here, however long they've played
export const RETURNING_PLAYER_LEVEL = 2;

const LEVEL_CURVE_SCALE = 100;
const LEVEL_CURVE_EXPONENT = 1.75;

const RANKS: { level: number; title: string }[] = [
  { level: 1, title: 'Nobody' },
  { level: 5, title: 'Small-Timer' },
  { level: 8, title: 'Known Face' },
  { level: 12, title: 'Made' },
  { level: 18, title: 'Legend' },
];

export type NotorietyInput = Pick<HeistRecord, 'locationId' | 'won' | 'act1' | 'act2' | 'act3' | 'luckyCoinApplied' | 'bankroll'>;

export type EscapeResult =
  | Pick<EscapeRecord, 'variant' | 'alertMoves'>
  | Pick<RooftopRecord, 'variant' | 'alertMoves'>
  | Pick<ChaseRecord, 'variant' | 'policeTricks'>
  | Pick<SewerTunnelsRecord, 'variant' | 'closestGap'>;

// Whether an escape that was won earns the clean bonus
export function isCleanEscape(result: EscapeResult): boolean {
  switch (result.variant) {
    case 'escape':
    case 'rooftop-run':
      return result.alertMoves === 0;
    case 'the-chase':
      return result.policeTricks <= CHASE_CLEAN_POLICE_TRICKS;
    case 'sewer-tunnels':
      return result.closestGap >= SEWER_CLEAN_GAP;
  }
}

export function computeHeistNotoriety(heist: NotorietyInput): NotorietyBreakdown {
  const base = Math.round(NOTORIETY_BASE_XP[heist.locationId] * (heist.won || heist.luckyCoinApplied ? 1 : CAUGHT_XP_RATE));

  let fastBreakIn = 0;
  switch (heist.act1.variant) {
    case 'sneak-in':
      if (heist.act1.elapsedMs !== null && heist.act1.elapsedMs <= FAST_BREAK_IN_MS) fastBreakIn = FAST_BREAK_IN_XP;
      break;
    case 'showroom':
      if (heist.act1.elapsedMs !== null && heist.act1.elapsedMs <= SHOWROOM_FAST_MS) fastBreakIn = FAST_BREAK_IN_XP;
      break;
    case 'disguise':
      if (!heist.act1.timedOut && heist.act1.score >= (heist.act1.passScore ?? DISGUISE_PASS_SCORE) + DISGUISE_SHARP_OVER) fastBreakIn = FAST_BREAK_IN_XP;
      break;
    case 'tripwires':
      if (heist.act1.sensors === SENSOR_SLOTS.length && heist.act1.remainingMs >= TRIPWIRES_FAST_LEFT_MS) fastBreakIn = FAST_BREAK_IN_XP;
      break;
  }

  let perfectHits = 0;
  switch (heist.act2.variant) {
    case 'crack-the-vaults':
      perfectHits = heist.act2.exactHits * PERFECT_HIT_XP;
      break;
    case 'jewel-cases':
      perfectHits = heist.act2.cases.filter(c => handRankIndex(c.hand) >= handRankIndex('two-pair')).length * PERFECT_HIT_XP;
      break;
    case 'tumblers':
      perfectHits = heist.act2.safes.filter(s => s.status === 'cracked').length * PERFECT_HIT_XP;
      break;
    case 'combination':
      perfectHits = heist.act2.vaults.filter(v => v.withinPar).length * PERFECT_HIT_XP;
      break;
  }

  // A bought escape counts as a win but never as clean
  const cleanEscape = heist.won && heist.act3?.won && isCleanEscape(heist.act3) ? CLEAN_ESCAPE_XP : 0;

  const earned = base + fastBreakIn + perfectHits + cleanEscape;
  const bankroll = heist.won && heist.bankroll ? Math.round(earned * BANKROLL_XP_BONUS) : 0;
  return { base, fastBreakIn, perfectHits, cleanEscape, bankroll, total: earned + bankroll };
}

export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round(LEVEL_CURVE_SCALE * (level - 1) ** LEVEL_CURVE_EXPONENT);
}

export function levelForXp(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  return level;
}

export function levelProgress(xp: number): LevelProgress {
  const level = levelForXp(xp);
  const floor = xpForLevel(level);
  const xpForNextLevel = xpForLevel(level + 1) - floor;
  const xpIntoLevel = xp - floor;
  return { level, xpIntoLevel, xpForNextLevel, fraction: xpIntoLevel / xpForNextLevel };
}

function toRoman(n: number): string {
  const numerals: [number, string][] = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let out = '';
  for (const [value, numeral] of numerals) {
    while (n >= value) {
      out += numeral;
      n -= value;
    }
  }
  return out;
}

export function rankTitle(level: number): string {
  const top = RANKS[RANKS.length - 1];
  if (level > top.level) return `${top.title} ${toRoman(level - top.level + 1)}`;
  let title = RANKS[0].title;
  for (const rank of RANKS) if (level >= rank.level) title = rank.title;
  return title;
}

// Where locations opened before the ladder was reworked (2026-12)
const PRE_REWORK_LOCATION_LEVELS: Record<LocationId, number> = { bank: 1, jewelry: 4, casino: 8, museum: 13, mint: 20 };

// A save that already had a released location open is lifted to its new level, so nothing it had closes
export function reworkCatchUpLevel(level: number): number {
  return LOCATIONS.reduce((best, l) => (
    isLocationReleased(l.id) && level >= PRE_REWORK_LOCATION_LEVELS[l.id] && level < l.notorietyLevel
      ? Math.max(best, l.notorietyLevel)
      : best
  ), level);
}

export function locationsUnlockedAt(level: number): LocationId[] {
  return LOCATIONS.filter(l => l.notorietyLevel === level && l.notorietyLevel > 1).map(l => l.id);
}

export function rewardsForLevels(fromLevel: number, toLevel: number): LevelUpReward {
  let obols = 0;
  const unlockedLocationIds: LocationId[] = [];
  for (let level = fromLevel + 1; level <= toLevel; level++) {
    const unlocks = locationsUnlockedAt(level);
    obols += unlocks.length > 0 || level === CREW_HIRE_LEVEL ? OBOLS_PER_UNLOCK_LEVEL : OBOLS_PER_LEVEL;
    unlockedLocationIds.push(...unlocks);
  }
  return { fromLevel, toLevel, obols, unlockedLocationIds };
}

export function previewNotorietyGain(currentXp: number, gain: number): LevelUpReward {
  return rewardsForLevels(levelForXp(currentXp), levelForXp(currentXp + gain));
}

// Unlocks other than ranks and locations; specialists arrive with their location's story
export function otherUnlocksAt(level: number): Omit<LadderMilestone, 'revealed'>[] {
  const out: Omit<LadderMilestone, 'revealed'>[] = [];
  if (level === HIDEOUT_LEVEL) out.push({ kind: 'hideout', label: 'The Hideout' });
  if (level === BLACK_MARKET_LEVEL) out.push({ kind: 'market', label: "The Notary's offers" });
  MARKET_TIER_IDS.forEach((id, i) => {
    if (MARKET_TIER_LEVELS[id] === level && level !== BLACK_MARKET_LEVEL) {
      out.push({ kind: 'market', label: 'Better offers from the Notary' });
    }
  });
  if (level === CREW_HIRE_LEVEL) out.push({ kind: 'crew', label: 'Hire a crew' });
  return out;
}

export function otherUnlocksBetween(fromLevel: number, toLevel: number): Omit<LadderMilestone, 'revealed'>[] {
  const out: Omit<LadderMilestone, 'revealed'>[] = [];
  for (let level = fromLevel + 1; level <= toLevel; level++) out.push(...otherUnlocksAt(level));
  return out;
}

export function notorietyLadder(currentLevel: number, hideoutOwned: boolean): LadderRung[] {
  const lastMilestone = Math.max(...RANKS.map(r => r.level), ...LOCATIONS.map(l => l.notorietyLevel));
  const top = Math.max(lastMilestone, currentLevel + 1);
  const rungs: LadderRung[] = [];
  for (let level = 1; level <= top; level++) {
    const reached = level <= currentLevel;
    const milestones: LadderMilestone[] = [];
    const rank = RANKS.find(r => r.level === level && r.level > 1);
    if (rank) milestones.push({ kind: 'rank', revealed: reached, label: reached ? rank.title : null });
    for (const id of locationsUnlockedAt(level)) {
      const location = LOCATIONS.find(l => l.id === id)!;
      const name = location.name;
      const comingSoon = !isLocationReleased(id);
      const needsHideout = reached && !comingSoon && !!location.needsHideout && !hideoutOwned;
      milestones.push({
        kind: 'location',
        revealed: reached,
        label: reached ? name : null,
        ...(comingSoon && { comingSoon }),
        ...(needsHideout && { needsHideout }),
      });
    }
    for (const m of otherUnlocksAt(level)) {
      milestones.push({ kind: m.kind, revealed: reached, label: reached ? m.label : null });
    }
    rungs.push({
      level,
      xpRequired: xpForLevel(level),
      reached,
      current: level === currentLevel,
      milestones,
    });
  }
  return rungs;
}
