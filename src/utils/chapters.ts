import { crewMembers } from '../data/crew';
import { getLocation } from '../data/locations';
import { BLACK_MARKET_LEVEL } from '../data/marketItems';
import { LAST_PAGE } from '../constants/lastPage';
import { LOCATION_STORIES } from '../constants/locationStories';
import { CrewMemberId } from '../types/crew';
import { LocationId } from '../types/location';
import { CREW_LETTER, HIDEOUT_LETTER } from '../constants/notaryLetters';
import { crewStory } from './crewIntros';
import { CREW_HIRE_LEVEL, crewMeetLevel, HIDEOUT_LEVEL } from './crewRules';

export type ChapterRef =
  | { kind: 'calling-card' }
  | { kind: 'hideout' }
  | { kind: 'black-market' }
  | { kind: 'location'; id: LocationId }
  | { kind: 'last-page' }
  | { kind: 'crew-letter' }
  | { kind: 'hideout-letter' }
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
  hideoutLetterSeen: boolean;
  crewIntrosSeen: CrewMemberId[];
  // Oldest hire first
  hiredIds: CrewMemberId[];
}

// Stories the player has already seen, in the order the ladder reaches them
export function seenChapters(seen: StoriesSeen): ChapterEntry[] {
  const out: (ChapterEntry & { level: number; order: number })[] = [];
  if (seen.callingCardSeen) {
    out.push({ key: 'calling-card', title: 'The Calling Card', subtitle: 'Chapter One', ref: { kind: 'calling-card' }, level: 1, order: 0 });
  }
  if (seen.hideoutIntroSeen) {
    out.push({ key: 'hideout', title: 'The Hideout', subtitle: hideoutSubtitle(), ref: { kind: 'hideout' }, level: HIDEOUT_LEVEL, order: 0 });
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
  if (seen.hideoutLetterSeen) {
    // Just before the Casino's own chapter
    out.push({ key: 'hideout-letter', title: 'A Bigger Room', subtitle: HIDEOUT_LETTER.subtitle, ref: { kind: 'hideout-letter' }, level: getLocation('casino').notorietyLevel, order: -1 });
  }
  for (const id of seen.crewIntrosSeen) {
    // Older saves could see a story before hiring; it has no introducer until they do
    if (!seen.hiredIds.includes(id)) continue;
    const story = crewStory(id, seen.hiredIds);
    const member = crewMembers.find(m => m.id === id);
    if (!story || !member) continue;
    out.push({ key: `crew:${id}`, title: member.fullName, subtitle: `Introduced by ${story.introducedBy}`, ref: { kind: 'crew', id }, level: crewMeetLevel(member), order: 1 });
  }
  return out
    .sort((a, b) => a.level - b.level || a.order - b.order)
    .map(({ level, order, ...entry }) => entry);
}

// The Notary hands the key over free in the full game; this release sells it
export function hideoutSubtitle(): string {
  return 'An offer from N.';
}
