import { getLocation } from '../data/locations';
import { CrewMember } from '../types/crew';
import { LocationId } from '../types/location';

export function crewWorksAt(member: Pick<CrewMember, 'locationId'>, locationId: LocationId): boolean {
  return !member.locationId || member.locationId === locationId;
}

export function crewMeetLevel(member: Pick<CrewMember, 'locationId' | 'notorietyLevel'>): number {
  if (member.locationId) return getLocation(member.locationId).notorietyLevel;
  return member.notorietyLevel ?? 1;
}

export function crewMet(member: Pick<CrewMember, 'locationId' | 'notorietyLevel'>, notorietyLevel: number): boolean {
  return notorietyLevel >= crewMeetLevel(member);
}
