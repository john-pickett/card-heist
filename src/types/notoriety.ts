import { LocationId } from './location';

export type ObolSource = 'notoriety' | 'story' | 'purchase';

export interface NotorietyBreakdown {
  base: number;
  fastBreakIn: number;
  perfectHits: number;
  cleanEscape: number;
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
