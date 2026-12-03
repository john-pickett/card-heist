import { MARKET_ITEMS } from '../data/marketItems';
import { useCrewStore } from '../store/crewStore';
import { useEscapeStore } from '../store/escapeStore';
import { useInventoryStore } from '../store/inventoryStore';
import { useReckoningStore } from '../store/vaultStore';
import { useSneakInStore } from '../store/sneakInStore';
import { CrewMemberId } from '../types/crew';
import { HeistRecord } from '../types/history';
import { MarketAct } from '../types/market';
import { computeAct1Payout, computeAct2Payout, computeHeistPayout } from '../utils/heistPayout';
import { Act1BotResult, playAct1 } from './act1Bot';
import { Act2BotResult, playAct2 } from './act2Bot';
import { Act3BotResult, playAct3 } from './act3Bot';
import { SimClock } from './clock';
import { SkillLevel, SkillProfile } from './profiles';
import { deriveSeed, seedGlobalRandom } from './rng';

export interface HeistResult {
  skill: SkillLevel;
  seed: number;
  crew: CrewMemberId[];
  perksSelected: string[];
  toolsUsed: string[];
  act1: Act1BotResult & { elapsedMs: number | null; baseBonus: number; gold: number; totalMoves: number };
  act2: Act2BotResult & {
    gold: number;
    exactHits: number;
    busts: number;
    aceOnes: number;
    aceElevens: number;
    bishopApplied: boolean;
    vaults: { target: number; sum: number; result: 'exact' | 'busted' | 'under' }[];
  };
  act3: Act3BotResult;
  totalScore: number;
  payoutGold: number;
  jinxApplied: boolean;
  won: boolean;
  record: HeistRecord;
}

function ownedPerks(act: MarketAct): string[] {
  const items = useInventoryStore.getState().items;
  return MARKET_ITEMS.filter(
    item => item.type === 'perk' && item.act === act && items.some(e => e.itemId === item.id && e.quantity > 0),
  ).map(item => item.id);
}

function withSeed<T>(seed: number, fn: () => T): T {
  const restore = seedGlobalRandom(seed);
  try {
    return fn();
  } finally {
    restore();
  }
}

export function runHeist(params: {
  profile: SkillProfile;
  crew: CrewMemberId[];
  seed: number;
  clock: SimClock;
}): HeistResult {
  const { profile, crew, seed, clock } = params;
  useCrewStore.getState().setActiveHeistCrew(crew);
  const act1Start = clock.now();

  const act1Perks = ownedPerks('Act One');
  const act1Bot = withSeed(deriveSeed(seed, 1), () => {
    useSneakInStore.getState().initGame(crew, act1Perks);
    return playAct1(profile.act1, clock);
  });
  const sneak = useSneakInStore.getState();
  const act1Pay = computeAct1Payout({
    startTime: sneak.startTime,
    endTime: sneak.endTime,
    timedOut: sneak.phase === 'timeout',
    bonusCutActive: sneak.bonusCutActive,
    ticoActive: crew.includes('tico'),
  });
  if (act1Pay.bonusCutApplied) useInventoryStore.getState().removeItem('bonus-cut');

  const act2Perks = ownedPerks('Act Two');
  const act2Bot = withSeed(deriveSeed(seed, 2), () => {
    useReckoningStore.getState().initGame(act2Perks);
    return playAct2(profile.act2);
  });
  const vault = useReckoningStore.getState();
  const act2Pay = computeAct2Payout({
    vaults: vault.vaults,
    finalScore: vault.finalScore,
    fuzzyMathActive: vault.fuzzyMathActive,
    deadlockActive: vault.deadlockActive,
    bishopActive: crew.includes('bishop'),
  });

  const act3Bot = withSeed(deriveSeed(seed, 3), () => {
    useEscapeStore.getState().initGame();
    return playAct3(profile.act3);
  });
  const escape = useEscapeStore.getState();

  const totalScore = act1Pay.timingBonus + act2Pay.score;
  const { payoutGold, jinxApplied } = computeHeistPayout({
    totalScore,
    won: act3Bot.won,
    jinxActive: crew.includes('jinx'),
  });

  const record: HeistRecord = {
    id: `sim-${seed}`,
    date: new Date(clock.now()).toISOString(),
    won: act3Bot.won,
    totalGold: payoutGold,
    act1: {
      elapsedMs: act1Pay.elapsedMs,
      timedOut: act1Bot.timedOut,
      baseBonus: act1Pay.baseBonus,
      timingBonus: act1Pay.timingBonus,
      bonusCutApplied: act1Pay.bonusCutApplied,
      ticoApplied: act1Pay.ticoApplied,
      totalMoves: sneak.totalMoves,
    },
    act2: {
      score: act2Pay.score,
      exactHits: vault.exactHits,
      busts: vault.busts,
      aceOnes: vault.aceOnes,
      aceElevens: vault.aceElevens,
      allInActive: vault.allInActive,
      offshoreAccountActive: vault.offshoreAccountActive,
      fuzzyMathActive: vault.fuzzyMathActive,
      deadlockActive: vault.deadlockActive,
      bishopApplied: act2Pay.bishopApplied,
    },
    act3: {
      won: act3Bot.won,
      jinxApplied,
      playerMelds: escape.playerMelds,
      playerSets: escape.playerSets,
      playerRuns: escape.playerRuns,
      playerCardsDrawn: escape.playerCardsDrawn,
      policeMelds: escape.policeMelds,
      policeCardsDrawn: escape.policeCardsDrawn,
      turnsPlayed: escape.turnsPlayed,
    },
    durationMs: clock.now() - act1Start,
  };

  return {
    skill: profile.level,
    seed,
    crew,
    perksSelected: [...act1Perks, ...act2Perks],
    toolsUsed: [...act1Bot.toolsUsed, ...act2Bot.toolsUsed, ...act3Bot.toolsUsed],
    act1: {
      ...act1Bot,
      elapsedMs: act1Pay.elapsedMs,
      baseBonus: act1Pay.baseBonus,
      gold: act1Pay.timingBonus,
      totalMoves: sneak.totalMoves,
    },
    act2: {
      ...act2Bot,
      gold: act2Pay.score,
      exactHits: vault.exactHits,
      busts: vault.busts,
      aceOnes: vault.aceOnes,
      aceElevens: vault.aceElevens,
      bishopApplied: act2Pay.bishopApplied,
      vaults: act2Pay.vaultResults.map(v => ({ target: v.target, sum: v.sum, result: v.result })),
    },
    act3: act3Bot,
    totalScore,
    payoutGold,
    jinxApplied,
    won: act3Bot.won,
    record,
  };
}
