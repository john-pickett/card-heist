import { getLocation } from '../data/locations';
import { CrewMember } from '../types/crew';
import { LocationId } from '../types/location';

export function crewWorksAt(member: Pick<CrewMember, 'locationId'>, locationId: LocationId): boolean {
  return !member.locationId || member.locationId === locationId;
}

export function crewScouted(member: Pick<CrewMember, 'locationId'>, notorietyLevel: number): boolean {
  return !member.locationId || notorietyLevel >= getLocation(member.locationId).notorietyLevel;
}
