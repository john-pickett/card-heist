import { CREW_STORIES, CREW_VOUCHES, CrewIntroducer } from '../constants/crewStories';
import { crewMembers } from '../data/crew';
import { CrewMemberId } from '../types/crew';
import { mulberry32 } from './seededRandom';

export interface CrewStory {
  introducedBy: string;
  lead: string;
  paragraphs: string[];
}

function hashText(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}

// The Notary makes the first introduction, then someone already on the crew does.
// Picked from the hire order (`hiredIds` is oldest first), so a replayed story never changes its introducer.
export function crewIntroducer(id: CrewMemberId, hiredIds: readonly CrewMemberId[]): CrewIntroducer {
  const seat = hiredIds.indexOf(id);
  const before = seat === -1 ? hiredIds : hiredIds.slice(0, seat);
  // Crew without a story don't use up the Notary's introduction
  if (!before.some(hired => CREW_STORIES[hired])) return 'notary';
  const roll = mulberry32(hashText([...before, id].join('>')))();
  return before[Math.floor(roll * before.length)];
}

export function crewStory(id: CrewMemberId, hiredIds: readonly CrewMemberId[]): CrewStory | null {
  const source = CREW_STORIES[id];
  if (!source) return null;
  const introducer = crewIntroducer(id, hiredIds);
  const opening = source.histories?.[introducer] ?? { lead: source.lead, paragraph: CREW_VOUCHES[introducer] };
  return {
    introducedBy: introducer === 'notary' ? 'The Notary' : crewMembers.find(m => m.id === introducer)!.nickname,
    lead: opening.lead,
    paragraphs: [opening.paragraph, ...source.paragraphs],
  };
}
