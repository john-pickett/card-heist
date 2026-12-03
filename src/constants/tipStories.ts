import { LocationId } from '../types/location';

export const TIP_HEADLINE = 'TIP · TONIGHT ONLY';

const TIP_STORIES: Record<Exclude<LocationId, 'mint'>, (gold: string) => string> = {
  bank: gold => `An armored car drops a ${gold} gold cash deposit in the night vault. It ships out at dawn.`,
  jewelry: gold => `Ashgrove signed for ${gold} gold in loose stones this afternoon. They go to the cutter tomorrow.`,
  casino: gold => `A high roller cashed out ${gold} gold in markers. The cage holds them until the count tomorrow.`,
  museum: gold => `A private collector loaned the Halloway ${gold} gold in gilt for one night only.`,
};

export function tipStory(locationId: LocationId, bonus: number): string {
  const story = locationId === 'mint' ? null : TIP_STORIES[locationId];
  const gold = bonus.toLocaleString();
  return story ? story(gold) : `Word is there's an extra ${gold} gold sitting here tonight.`;
}
