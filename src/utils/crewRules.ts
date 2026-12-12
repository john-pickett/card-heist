import { getLocation } from '../data/locations';
import { featureReleased, isLocationReleased } from '../constants/release';
import { crewMembers } from '../data/crew';
import { CrewMember, CrewMemberId } from '../types/crew';
import { LocationId, RunConfig } from '../types/location';

export const HIDEOUT_LEVEL = 2;
// The Notary's letter arrives and crew can be hired with gold
export const CREW_HIRE_LEVEL = 8;
export const HIDEOUT_PRICE = __DEV__ ? 1 : 20_000;

// Saves that bought the Hideout with gold keep it
export function hideoutOpen(notorietyLevel: number, legacyIntroSeen = false): boolean {
  return legacyIntroSeen || notorietyLevel >= HIDEOUT_LEVEL;
}

// What the Notary asks for the key: nothing when the release hands the Hideout over free
export function hideoutPrice(): number {
  return featureReleased('freeHideout') ? 0 : HIDEOUT_PRICE;
}

// `taken` is settingsStore.hideoutIntroSeen: the key was taken (and paid for, when it has a price)
export function hideoutOwned(notorietyLevel: number, taken: boolean): boolean {
  return featureReleased('freeHideout') ? hideoutOpen(notorietyLevel, taken) : taken;
}

// Regular crew work everywhere; specialists at their own location, and at the Mint when their game is rolled
export function crewWorksIn(
  member: Pick<CrewMember, 'locationId' | 'variant'>,
  run: Pick<RunConfig, 'locationId' | 'act1' | 'act2' | 'act3'>,
): boolean {
  if (!member.locationId || member.locationId === run.locationId) return true;
  return run.locationId === 'mint' && !!member.variant && [run.act1, run.act2, run.act3].includes(member.variant as never);
}

// Everyone waits for the Notary's letter; specialists also wait for their location
export function crewMeetLevel(member: Pick<CrewMember, 'locationId'>): number {
  return member.locationId ? Math.max(CREW_HIRE_LEVEL, getLocation(member.locationId).notorietyLevel) : CREW_HIRE_LEVEL;
}

export function crewHiringOpen(notorietyLevel: number): boolean {
  return notorietyLevel >= CREW_HIRE_LEVEL;
}

// Specialists from a held-back location stay unmet until it is released
export function crewMet(member: Pick<CrewMember, 'locationId'>, notorietyLevel: number): boolean {
  if (member.locationId && !isLocationReleased(member.locationId)) return false;
  return notorietyLevel >= crewMeetLevel(member);
}

// A seat at the Crew table: met on the ladder, or already hired (saves from before the ladder keep their crew)
export function crewOnRoster(
  member: Pick<CrewMember, 'id' | 'locationId'>,
  notorietyLevel: number,
  hiredIds: readonly CrewMemberId[],
): boolean {
  return hiredIds.includes(member.id) || crewMet(member, notorietyLevel);
}

// Crew in the order the ladder meets them, cheapest first within a level
export function crewByMeetLevel(): CrewMember[] {
  return [...crewMembers].sort((a, b) => crewMeetLevel(a) - crewMeetLevel(b) || a.cost - b.cost);
}
