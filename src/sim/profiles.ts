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

export interface ShowroomProfile {
  flipMs: number;
  // Chance a revealed card's position is remembered
  memory: number;
}

export interface JewelCasesProfile {
  strategy: 'pairs-only' | 'basic' | 'sharp';
}

export interface RooftopProfile {
  strategy: 'random' | 'greedy' | 'sharp';
  // Chance of not spotting a playable card and drawing instead
  missChance: number;
}

export interface ChaseProfile {
  strategy: 'random' | 'basic' | 'counting';
  // Rollouts per legal card when counting
  samples: number;
}

export interface TumblersProfile {
  strategy: 'naive' | 'one-step' | 'optimal';
  // Naive play banks a safe once it has this many clicks
  bankAt: number;
}

export interface DisguiseProfile {
  strategy: 'random' | 'greedy';
  // Chance a card goes in a random cell instead of the best one
  mistakeChance: number;
  placeMs: number;
}

export interface SewerProfile {
  strategy: 'lookahead' | 'search';
  // Chance a move is picked at random instead of the best-looking one
  mistakeChance: number;
  // Positions looked at before each move when searching
  searchNodes: number;
}

export interface CombinationProfile {
  // greens-only ignores yellow clues; consistent guesses any code that fits; splitting picks the most telling guess
  strategy: 'greens-only' | 'consistent' | 'splitting';
  // Chance a guess forgets the yellow clues
  slipChance: number;
}

export interface TripwiresProfile {
  // random clears any match; greedy looks one clear ahead; planner searches the face-up cards for the longest chain
  strategy: 'random' | 'greedy' | 'planner';
  // Time per tap, thinking included
  actionMs: number;
  // Chance of not spotting a match and drawing instead
  missChance: number;
}

export interface SkillProfile {
  level: SkillLevel;
  act1: Act1Profile;
  act2: Act2Profile;
  act3: Act3Profile;
  showroom: ShowroomProfile;
  jewelCases: JewelCasesProfile;
  rooftop: RooftopProfile;
  chase: ChaseProfile;
  tumblers: TumblersProfile;
  disguise: DisguiseProfile;
  sewer: SewerProfile;
  combination: CombinationProfile;
  tripwires: TripwiresProfile;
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
    showroom: { flipMs: 1_600, memory: 0.45 },
    jewelCases: { strategy: 'pairs-only' },
    rooftop: { strategy: 'random', missChance: 0.2 },
    chase: { strategy: 'random', samples: 0 },
    tumblers: { strategy: 'naive', bankAt: 2 },
    disguise: { strategy: 'greedy', mistakeChance: 0.4, placeMs: 3_200 },
    sewer: { strategy: 'lookahead', mistakeChance: 0.3, searchNodes: 0 },
    combination: { strategy: 'greens-only', slipChance: 0 },
    tripwires: { strategy: 'random', actionMs: 2_000, missChance: 0.15 },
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
    showroom: { flipMs: 1_200, memory: 0.7 },
    jewelCases: { strategy: 'basic' },
    rooftop: { strategy: 'greedy', missChance: 0.07 },
    chase: { strategy: 'basic', samples: 0 },
    tumblers: { strategy: 'one-step', bankAt: 0 },
    disguise: { strategy: 'greedy', mistakeChance: 0.15, placeMs: 2_400 },
    sewer: { strategy: 'lookahead', mistakeChance: 0, searchNodes: 0 },
    combination: { strategy: 'consistent', slipChance: 0.25 },
    tripwires: { strategy: 'greedy', actionMs: 1_500, missChance: 0.05 },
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
    showroom: { flipMs: 850, memory: 0.92 },
    jewelCases: { strategy: 'sharp' },
    rooftop: { strategy: 'sharp', missChance: 0 },
    chase: { strategy: 'counting', samples: 24 },
    tumblers: { strategy: 'optimal', bankAt: 0 },
    disguise: { strategy: 'greedy', mistakeChance: 0, placeMs: 1_800 },
    sewer: { strategy: 'search', mistakeChance: 0, searchNodes: 10 },
    combination: { strategy: 'splitting', slipChance: 0 },
    tripwires: { strategy: 'planner', actionMs: 1_100, missChance: 0 },
  },
};
