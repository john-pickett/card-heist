import { GameVariantId } from '../types/market';
import { JobModifier, JobModifierId } from '../types/jobModifier';
import { RunConfig } from '../types/location';

export const JOB_MODIFIERS: JobModifier[] = [
  { id: 'silent-alarm', variant: 'sneak-in', name: 'Silent Alarm', effect: 'The clock starts at 40 seconds' },
  { id: 'hair-trigger', variant: 'showroom', name: 'Hair Trigger', effect: 'The alarm starts two notches up' },
  { id: 'sharp-eyes', variant: 'disguise', name: 'Sharp Eyes', effect: 'The pass mark is 8 points higher' },
  { id: 'short-fuse', variant: 'tripwires', name: 'Short Fuse', effect: 'Three fewer cards in the draw pile' },
  { id: 'heavy-doors', variant: 'crack-the-vaults', name: 'Heavy Doors', effect: 'No 2s to 5s, and an extra set of Jacks, Queens and Kings' },
  { id: 'the-appraiser', variant: 'jewel-cases', name: 'The Appraiser', effect: 'Two Pair pays like a Pair' },
  { id: 'trimmed-deck', variant: 'tumblers', name: 'Trimmed Deck', effect: 'No Aces, 2s, Queens or Kings, so no easy calls' },
  { id: 'short-budget', variant: 'combination', name: 'Short Budget', effect: 'Three fewer guesses in the pool' },
  { id: 'double-patrol', variant: 'escape', name: 'Double Patrol', effect: 'The alert starts one notch up' },
  { id: 'spotter', variant: 'rooftop-run', name: 'Spotter', effect: 'You start with six cards, not seven' },
  { id: 'roadblock', variant: 'the-chase', name: 'Roadblock', effect: 'The police carry three more cards' },
  { id: 'flooded-tunnel', variant: 'sewer-tunnels', name: 'Flooded Tunnel', effect: 'The police start two moves ahead' },
];

export function getJobModifier(id: JobModifierId): JobModifier {
  const modifier = JOB_MODIFIERS.find(m => m.id === id);
  if (!modifier) throw new Error(`Unknown job modifier: ${id}`);
  return modifier;
}

export function modifiersFor(variant: GameVariantId): JobModifier[] {
  return JOB_MODIFIERS.filter(m => m.variant === variant);
}

// One modifier on one of tonight's three games
export function rollJobModifier(run: Pick<RunConfig, 'act1' | 'act2' | 'act3'>, random: () => number = Math.random): JobModifierId {
  const pool = [run.act1, run.act2, run.act3].flatMap(v => modifiersFor(v));
  return pool[Math.floor(random() * pool.length)].id;
}
