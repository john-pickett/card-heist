import { crewMembers } from '../data/crew';
import { getLocation } from '../data/locations';
import { BLACK_MARKET_LEVEL } from '../data/marketItems';
import { CREW_STORIES } from '../constants/crewStories';
import { LAST_PAGE } from '../constants/lastPage';
import { LOCATION_STORIES } from '../constants/locationStories';
import { CrewMemberId } from '../types/crew';
import { LocationId } from '../types/location';
import { CREW_LETTER } from '../constants/crewLetter';
import { CREW_HIRE_LEVEL, crewMeetLevel, HIDEOUT_LEVEL, hideoutPrice } from './crewRules';

export type ChapterRef =
  | { kind: 'calling-card' }
  | { kind: 'hideout' }
  | { kind: 'black-market' }
  | { kind: 'location'; id: LocationId }
  | { kind: 'last-page' }
  | { kind: 'crew-letter' }
  | { kind: 'crew'; id: CrewMemberId };

export interface ChapterEntry {
  key: string;
  title: string;
  subtitle: string;
  ref: ChapterRef;
}

export interface StoriesSeen {
  callingCardSeen: boolean;
  hideoutIntroSeen: boolean;
  blackMarketIntroSeen: boolean;
  locationIntrosSeen: LocationId[];
  lastPageSeen: boolean;
  crewLetterSeen: boolean;
  crewIntrosSeen: CrewMemberId[];
}

// Stories the player has already seen, in the order the ladder reaches them
export function seenChapters(seen: StoriesSeen): ChapterEntry[] {
  const out: (ChapterEntry & { level: number; order: number })[] = [];
  if (seen.callingCardSeen) {
    out.push({ key: 'calling-card', title: 'The Calling Card', subtitle: 'Chapter One', ref: { kind: 'calling-card' }, level: 1, order: 0 });
  }
  if (seen.hideoutIntroSeen) {
    out.push({ key: 'hideout', title: 'The Hideout', subtitle: hideoutSubtitle(hideoutPrice() > 0), ref: { kind: 'hideout' }, level: HIDEOUT_LEVEL, order: 0 });
  }
  if (seen.blackMarketIntroSeen) {
    out.push({ key: 'black-market', title: 'The Black Market', subtitle: 'Invitation received', ref: { kind: 'black-market' }, level: BLACK_MARKET_LEVEL, order: 0 });
  }
  for (const id of seen.locationIntrosSeen) {
    const story = LOCATION_STORIES[id];
    if (!story) continue;
    const location = getLocation(id);
    out.push({ key: `location:${id}`, title: location.name, subtitle: story.chapter, ref: { kind: 'location', id }, level: location.notorietyLevel, order: 0 });
  }
  if (seen.lastPageSeen) {
    // After the Mint's own chapter
    out.push({ key: 'last-page', title: 'The Last Page', subtitle: LAST_PAGE.chapter, ref: { kind: 'last-page' }, level: getLocation('mint').notorietyLevel, order: 2 });
  }
  if (seen.crewLetterSeen) {
    out.push({ key: 'crew-letter', title: 'The Crew', subtitle: CREW_LETTER.subtitle, ref: { kind: 'crew-letter' }, level: CREW_HIRE_LEVEL, order: 0 });
  }
  for (const id of seen.crewIntrosSeen) {
    const story = CREW_STORIES[id];
    const member = crewMembers.find(m => m.id === id);
    if (!story || !member) continue;
    out.push({ key: `crew:${id}`, title: member.fullName, subtitle: `Introduced by ${story.introducedBy}`, ref: { kind: 'crew', id }, level: crewMeetLevel(member), order: 1 });
  }
  return out
    .sort((a, b) => a.level - b.level || a.order - b.order)
    .map(({ level, order, ...entry }) => entry);
}

// The Notary hands the key over free in the full game; this release sells it
export function hideoutSubtitle(paid: boolean): string {
  return paid ? 'An offer from N.' : 'A key from N.';
}
