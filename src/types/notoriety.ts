import { LocationId } from './location';

export type ObolSource = 'notoriety' | 'story' | 'purchase';

export interface NotorietyBreakdown {
  base: number;
  fastBreakIn: number;
  perfectHits: number;
  cleanEscape: number;
  // A won Bankrolled job's extra share
  bankroll: number;
  total: number;
}

export interface LevelUpReward {
  fromLevel: number;
  toLevel: number;
  obols: number;
  unlockedLocationIds: LocationId[];
}

export interface LevelProgress {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  fraction: number;
}

export interface LadderMilestone {
  kind: 'rank' | 'location' | 'hideout' | 'market' | 'crew';
  revealed: boolean;
  label: string | null;
  // A location reached on the ladder but held back from this release
  comingSoon?: boolean;
  // A location reached on the ladder that still waits for the Hideout
  needsHideout?: boolean;
}

export interface LadderRung {
  level: number;
  xpRequired: number;
  reached: boolean;
  current: boolean;
  milestones: LadderMilestone[];
}
