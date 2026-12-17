import { getLocation } from '../data/locations';
import { devUnlocksCrew, isLocationReleased } from '../constants/release';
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

export function hideoutPrice(): number {
  return HIDEOUT_PRICE;
}

// `taken` is settingsStore.hideoutIntroSeen: the key was paid for
export function hideoutOwned(taken: boolean): boolean {
  return taken;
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
  return devUnlocksCrew() || notorietyLevel >= CREW_HIRE_LEVEL;
}

// Specialists stay unmet until their location is released and, if it needs the Hideout, the Hideout is bought
export function crewMet(member: Pick<CrewMember, 'locationId'>, notorietyLevel: number, hideoutBought: boolean): boolean {
  if (devUnlocksCrew()) return true;
  if (member.locationId && !isLocationReleased(member.locationId)) return false;
  if (member.locationId && getLocation(member.locationId).needsHideout && !hideoutBought) return false;
  return notorietyLevel >= crewMeetLevel(member);
}

// A seat at the Crew table: met on the ladder, or already hired (saves from before the ladder keep their crew)
export function crewOnRoster(
  member: Pick<CrewMember, 'id' | 'locationId'>,
  notorietyLevel: number,
  hideoutBought: boolean,
  hiredIds: readonly CrewMemberId[],
): boolean {
  return hiredIds.includes(member.id) || crewMet(member, notorietyLevel, hideoutBought);
}

// Crew in the order the ladder meets them, cheapest first within a level
export function crewByMeetLevel(): CrewMember[] {
  return [...crewMembers].sort((a, b) => crewMeetLevel(a) - crewMeetLevel(b) || a.cost - b.cost);
}
