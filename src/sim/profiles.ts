export type SkillLevel = 'novice' | 'average' | 'expert';

export const SKILL_LEVELS: SkillLevel[] = ['novice', 'average', 'expert'];

export interface Act1Profile {
  placeMs: number;
  scanMsPerCard: number;
  threeCardExtraMs: number;
  lookaheadMsPerArea: number;
  lookahead: 'none' | 'next' | 'full';
  missChance: number;
  randomOrder: boolean;
}

export interface Act2Profile {
  policy: 'optimal' | 'best-fit';
  randomMoveChance: number;
  standGap: number;
  aceAlwaysHigh: boolean;
}

export interface Act3Profile {
  discardPolicy: 'monte-carlo' | 'dead-cards' | 'random';
  missRunChance: number;
  missFourChance: number;
}

export interface SkillProfile {
  level: SkillLevel;
  act1: Act1Profile;
  act2: Act2Profile;
  act3: Act3Profile;
}

// Timings are estimates of human pace, not measurements. Calibrate them against
// real HistoryScreen Act 1 averages before trusting absolute Act 1 gold.
export const SKILL_PROFILES: Record<SkillLevel, SkillProfile> = {
  novice: {
    level: 'novice',
    act1: {
      placeMs: 1800,
      scanMsPerCard: 800,
      threeCardExtraMs: 4000,
      lookaheadMsPerArea: 0,
      lookahead: 'none',
      missChance: 0.25,
      randomOrder: true,
    },
    act2: { policy: 'best-fit', randomMoveChance: 0.2, standGap: 1, aceAlwaysHigh: true },
    act3: { discardPolicy: 'random', missRunChance: 0.3, missFourChance: 0.5 },
  },
  average: {
    level: 'average',
    act1: {
      placeMs: 1300,
      scanMsPerCard: 500,
      threeCardExtraMs: 2500,
      lookaheadMsPerArea: 1500,
      lookahead: 'next',
      missChance: 0.1,
      randomOrder: false,
    },
    act2: { policy: 'best-fit', randomMoveChance: 0, standGap: 4, aceAlwaysHigh: false },
    act3: { discardPolicy: 'dead-cards', missRunChance: 0.05, missFourChance: 0.25 },
  },
  expert: {
    level: 'expert',
    act1: {
      placeMs: 900,
      scanMsPerCard: 250,
      threeCardExtraMs: 1000,
      lookaheadMsPerArea: 700,
      lookahead: 'full',
      missChance: 0,
      randomOrder: false,
    },
    act2: { policy: 'optimal', randomMoveChance: 0, standGap: 0, aceAlwaysHigh: false },
    act3: { discardPolicy: 'monte-carlo', missRunChance: 0, missFourChance: 0 },
  },
};
