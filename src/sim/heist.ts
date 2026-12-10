import { bankrollRun } from '../utils/bankroll';
import { buildRunConfig } from '../data/locations';
import { HeistTip } from '../types/tip';
import { tipPayout } from '../utils/tips';
import { MARKET_ITEMS } from '../data/marketItems';
import { useCrewStore } from '../store/crewStore';
import { gearActive } from '../store/hideoutStore';
import { useJobStore } from '../store/jobStore';
import { JobModifierId } from '../types/jobModifier';
import { useEscapeStore } from '../store/escapeStore';
import { useInventoryStore } from '../store/inventoryStore';
import { useObolStore } from '../store/obolStore';
import { useReckoningStore } from '../store/vaultStore';
import { useSneakInStore } from '../store/sneakInStore';
import { useShowroomStore } from '../store/showroomStore';
import { useJewelCasesStore } from '../store/jewelCasesStore';
import { useRooftopStore } from '../store/rooftopStore';
import { useDisguiseStore } from '../store/disguiseStore';
import { useTumblersStore } from '../store/tumblersStore';
import { useChaseStore } from '../store/chaseStore';
import { useTripwiresStore } from '../store/tripwiresStore';
import { useCombinationStore } from '../store/combinationStore';
import { useSewerTunnelsStore } from '../store/sewerTunnelsStore';
import { PokerHand } from '../types/jewelCases';
import { handRankIndex } from '../utils/pokerHands';
import { homeCount } from '../utils/sewerRules';
import { CrewMemberId } from '../types/crew';
import { Act1Record, Act2Record, HeistRecord } from '../types/history';
import { Act1VariantId, Act2VariantId, Act3VariantId, LocationId, MintJob, RunConfig } from '../types/location';
import { GameVariantId, MarketAct } from '../types/market';
import { itemWorksIn } from '../utils/marketRules';
import { SecondChanceState } from '../types/secondChance';
import {
  computeAct1Payout,
  computeAct2Payout,
  computeCombinationPayout,
  computeDisguisePayout,
  computeHeistPayout,
  computeJewelCasesPayout,
  computeShowroomPayout,
  computeTripwiresPayout,
  computeTumblersPayout,
  locationHaul,
  runScore,
} from '../utils/heistPayout';
import {
  applyBuyout,
  applyRetry,
  BUYOUT_OBOL_COST,
  heistEscaped,
  NO_SECOND_CHANCE,
  RETRY_OBOL_COST,
  secondChanceOptions,
} from '../utils/secondChance';
import { Act1BotResult, playAct1 } from './act1Bot';
import { Act2BotResult, playAct2 } from './act2Bot';
import { Act3BotResult, playAct3 } from './act3Bot';
import { playShowroom } from './showroomBot';
import { playJewelCases } from './jewelCasesBot';
import { playRooftop } from './rooftopBot';
import { playDisguise } from './disguiseBot';
import { playTumblers } from './tumblersBot';
import { playChase } from './chaseBot';
import { playTripwires } from './tripwiresBot';
import { playCombination } from './combinationBot';
import { playSewerTunnels } from './sewerBot';
import { SimClock } from './clock';
import { SkillLevel, SkillProfile } from './profiles';
import { deriveSeed, mulberry32 } from './rng';
import { withSeededRandom } from '../utils/seededRandom';

export interface HeistResult {
  skill: SkillLevel;
  seed: number;
  run: RunConfig;
  crew: CrewMemberId[];
  perksSelected: string[];
  toolsUsed: string[];
  // Showroom maps flips to placements and mismatches to backtracks
  act1: Act1BotResult & { elapsedMs: number | null; baseBonus: number; gold: number; totalMoves: number; tripped: boolean };
  act2: Act2BotResult & {
    gold: number;
    exactHits: number;
    busts: number;
    aceOnes: number;
    aceElevens: number;
    bishopApplied: boolean;
    vaults: { target: number; sum: number; result: 'exact' | 'busted' | 'under' }[];
    // Jewel Cases: final hand per case; exactHits counts two pair or better, busts count empty cases
    hands: PokerHand[];
  };
  act3: Act3BotResult; // first escape attempt, so escape-rate stats stay comparable
  retryAct3: Act3BotResult | null;
  secondChance: SecondChanceState;
  totalScore: number;
  haul: number; // totalScore (scaled per game at the Mint) × the location's payout multiplier
  payoutGold: number;
  tipGold: number; // tip paid on top of payoutGold
  jinxApplied: boolean;
  won: boolean;
  record: HeistRecord;
}

function ownedPerks(act: MarketAct, variant: GameVariantId): string[] {
  const items = useInventoryStore.getState().items;
  return MARKET_ITEMS.filter(
    item => item.type === 'perk' && item.act === act && itemWorksIn(item, variant) && items.some(e => e.itemId === item.id && e.quantity > 0),
  ).map(item => item.id);
}

export interface ObolPolicy {
  retry: boolean;
  // Buy out only when the haul is at least this big; null never buys out
  buyoutMinScore: number | null;
}

export const NO_OBOL_POLICY: ObolPolicy = { retry: false, buyoutMinScore: null };

function unbuilt(act: string, variant: string): never {
  throw new Error(`Sim has no bot for ${act} variant: ${variant}`);
}

const withSeed = withSeededRandom;

type Act1Outcome = { result: HeistResult['act1']; record: Act1Record };
type Act2Outcome = { result: HeistResult['act2']; record: Act2Record };

function playAct1Variant(variant: Act1VariantId, profile: SkillProfile, crew: CrewMemberId[], perks: string[], clock: SimClock): Act1Outcome {
  switch (variant) {
    case 'sneak-in': {
      useSneakInStore.getState().initGame(crew, perks);
      const bot = playAct1(profile.act1, clock);
      const sneak = useSneakInStore.getState();
      const pay = computeAct1Payout({
        startTime: sneak.startTime,
        endTime: sneak.endTime,
        timedOut: sneak.phase === 'timeout',
        bonusCutActive: sneak.bonusCutActive,
        ticoActive: crew.includes('tico'),
        goldWatchActive: gearActive('gold-watch', crew),
      });
      if (pay.bonusCutApplied) useInventoryStore.getState().removeItem('bonus-cut');
      return {
        result: { ...bot, elapsedMs: pay.elapsedMs, baseBonus: pay.baseBonus, gold: pay.timingBonus, totalMoves: sneak.totalMoves, tripped: false },
        record: {
          variant,
          elapsedMs: pay.elapsedMs,
          timedOut: bot.timedOut,
          baseBonus: pay.baseBonus,
          timingBonus: pay.timingBonus,
          bonusCutApplied: pay.bonusCutApplied,
          ticoApplied: pay.ticoApplied,
          goldWatchApplied: pay.goldWatchApplied,
          totalMoves: sneak.totalMoves,
        },
      };
    }
    case 'showroom': {
      useShowroomStore.getState().initGame(crew, perks);
      const bot = playShowroom(profile.showroom, clock);
      const room = useShowroomStore.getState();
      const pay = computeShowroomPayout({
        startTime: room.startTime,
        endTime: room.endTime,
        failed: !bot.completed,
        bonusCutActive: room.bonusCutActive,
        ticoActive: crew.includes('tico'),
        goldWatchActive: gearActive('gold-watch', crew),
      });
      if (pay.bonusCutApplied) useInventoryStore.getState().removeItem('bonus-cut');
      return {
        result: {
          completed: bot.completed,
          timedOut: bot.timedOut || bot.tripped,
          tripped: bot.tripped,
          placements: bot.flips,
          backtracks: bot.mismatches,
          toolsUsed: bot.toolsUsed,
          elapsedMs: pay.elapsedMs,
          baseBonus: pay.baseBonus,
          gold: pay.timingBonus,
          totalMoves: room.totalFlips,
        },
        record: {
          variant,
          ...pay,
          timedOut: bot.timedOut,
          tripped: bot.tripped,
          mismatches: room.mismatches,
          totalFlips: room.totalFlips,
        },
      };
    }
    case 'disguise': {
      useDisguiseStore.getState().initGame(crew, perks);
      const bot = playDisguise(profile.disguise, clock);
      const state = useDisguiseStore.getState();
      const pay = computeDisguisePayout({
        score: state.score,
        startTime: state.startTime,
        endTime: state.endTime,
        timedOut: bot.timedOut,
        passScore: state.passScore,
        bonusCutActive: state.bonusCutActive,
        ticoActive: crew.includes('tico'),
      });
      if (pay.bonusCutApplied) useInventoryStore.getState().removeItem('bonus-cut');
      return {
        result: {
          // Being spotted pays nothing, so it counts as a failed break-in
          completed: bot.completed && !pay.spotted,
          timedOut: bot.timedOut,
          tripped: pay.spotted,
          placements: state.grid.filter(c => c !== null).length,
          backtracks: 0,
          toolsUsed: bot.toolsUsed,
          elapsedMs: pay.elapsedMs,
          baseBonus: pay.baseBonus,
          gold: pay.timingBonus,
          totalMoves: state.grid.filter(c => c !== null).length,
        },
        record: { variant, ...pay, timedOut: bot.timedOut, score: state.score },
      };
    }
    case 'tripwires': {
      useTripwiresStore.getState().initGame(crew, perks);
      const bot = playTripwires(profile.tripwires, clock);
      const state = useTripwiresStore.getState();
      const pay = computeTripwiresPayout({
        score: bot.score,
        sensors: bot.sensors,
        startTime: state.startTime,
        endTime: state.endTime,
        timedOut: bot.timedOut,
        bonusCutActive: state.bonusCutActive,
        ticoActive: crew.includes('tico'),
      });
      if (pay.bonusCutApplied) useInventoryStore.getState().removeItem('bonus-cut');
      return {
        result: {
          // A full clear counts as completed; being spotted pays nothing, so it counts as tripped
          completed: bot.cleared === state.tableau.length,
          timedOut: bot.timedOut,
          tripped: pay.spotted,
          placements: bot.cleared,
          backtracks: 0,
          toolsUsed: bot.toolsUsed,
          elapsedMs: pay.elapsedMs,
          baseBonus: pay.baseBonus,
          gold: pay.timingBonus,
          totalMoves: bot.cleared,
        },
        record: {
          variant,
          ...pay,
          timedOut: bot.timedOut,
          score: bot.score,
          sensors: bot.sensors,
          cleared: bot.cleared,
          remainingMs: bot.remainingMs,
        },
      };
    }
    default:
      return unbuilt('Act 1', variant);
  }
}

function playAct2Variant(variant: Act2VariantId, profile: SkillProfile, crew: CrewMemberId[], perks: string[]): Act2Outcome {
  switch (variant) {
    case 'crack-the-vaults': {
      useReckoningStore.getState().initGame(perks);
      const bot = playAct2(profile.act2);
      const vault = useReckoningStore.getState();
      const pay = computeAct2Payout({
        vaults: vault.vaults,
        finalScore: vault.finalScore,
        fuzzyMathActive: vault.fuzzyMathActive,
        deadlockActive: vault.deadlockActive,
        bishopActive: crew.includes('bishop'),
        signetActive: gearActive('signet-ring', crew),
      });
      return {
        result: {
          ...bot,
          gold: pay.score,
          exactHits: vault.exactHits,
          busts: vault.busts,
          aceOnes: vault.aceOnes,
          aceElevens: vault.aceElevens,
          bishopApplied: pay.bishopApplied,
          vaults: pay.vaultResults.map(v => ({ target: v.target, sum: v.sum, result: v.result })),
          hands: [],
        },
        record: {
          variant,
          score: pay.score,
          exactHits: vault.exactHits,
          busts: vault.busts,
          aceOnes: vault.aceOnes,
          aceElevens: vault.aceElevens,
          allInActive: vault.allInActive,
          offshoreAccountActive: vault.offshoreAccountActive,
          fuzzyMathActive: vault.fuzzyMathActive,
          deadlockActive: vault.deadlockActive,
          bishopApplied: pay.bishopApplied,
          ...(pay.signetApplied ? { signetApplied: true } : {}),
        },
      };
    }
    case 'jewel-cases': {
      useJewelCasesStore.getState().initGame(perks);
      const bot = playJewelCases(profile.jewelCases);
      const state = useJewelCasesStore.getState();
      const pay = computeJewelCasesPayout({
        cases: state.cases,
        bishopActive: crew.includes('bishop'),
        morrowActive: crew.includes('morrow'),
        appraiserActive: state.appraiserActive,
      });
      const hands = pay.caseResults.map(c => c.hand);
      return {
        result: {
          cardsPlaced: bot.draws,
          manualStands: 0,
          forcedBusts: 0,
          toolsUsed: bot.toolsUsed,
          gold: pay.score,
          exactHits: hands.filter(h => handRankIndex(h) >= handRankIndex('two-pair')).length,
          busts: pay.caseResults.filter(c => c.hand === 'nothing' && !c.nearMissPaid).length,
          aceOnes: 0,
          aceElevens: 0,
          bishopApplied: pay.bishopApplied,
          vaults: [],
          hands,
        },
        record: {
          variant,
          score: pay.score,
          cases: pay.caseResults,
          pasteSwapActive: state.pasteSwapActive,
          secondDrawActive: state.secondDrawActive,
          deadlockActive: state.deadlockActive,
          bishopApplied: pay.bishopApplied,
          morrowApplied: pay.morrowApplied,
        },
      };
    }
    case 'tumblers': {
      useTumblersStore.getState().initGame(crew, perks);
      const bot = playTumblers(profile.tumblers);
      const state = useTumblersStore.getState();
      const pay = computeTumblersPayout(state.safes, crew.includes('bishop'));
      return {
        // Cracked safes stand in for exact hits and jammed ones for busts
        result: {
          cardsPlaced: bot.calls,
          manualStands: 0,
          forcedBusts: 0,
          toolsUsed: bot.toolsUsed,
          gold: pay.score,
          exactHits: bot.cracked,
          busts: bot.jammed,
          aceOnes: 0,
          aceElevens: 0,
          bishopApplied: pay.bishopApplied,
          vaults: [],
          hands: [],
        },
        record: {
          variant,
          score: pay.score,
          safes: pay.safeResults,
          calls: state.calls,
          rightCalls: state.rightCalls,
          deadlockActive: state.deadlockActive,
          bishopApplied: pay.bishopApplied,
          featherTouchActive: state.featherTouchActive,
          deepPocketsActive: state.deepPocketsActive,
        },
      };
    }
    case 'combination': {
      useCombinationStore.getState().initGame(crew, perks);
      const bot = playCombination(profile.combination);
      const state = useCombinationStore.getState();
      const pay = computeCombinationPayout(state.vaults, crew.includes('bishop'));
      return {
        // Vaults cracked within par stand in for exact hits, uncracked ones for busts
        result: {
          cardsPlaced: bot.guesses.reduce((a, b) => a + b, 0),
          manualStands: 0,
          forcedBusts: 0,
          toolsUsed: bot.toolsUsed,
          gold: pay.score,
          exactHits: bot.withinPar,
          busts: state.vaults.length - bot.cracked,
          aceOnes: 0,
          aceElevens: 0,
          bishopApplied: pay.bishopApplied,
          vaults: [],
          hands: [],
        },
        record: {
          variant,
          score: pay.score,
          vaults: pay.vaultResults,
          poolLeft: state.poolLeft,
          codeBookActive: state.codeBookActive,
          deadlockActive: state.deadlockActive,
          professorActive: state.professorActive,
          bishopApplied: pay.bishopApplied,
        },
      };
    }
    default:
      return unbuilt('Act 2', variant);
  }
}

function playAct3Variant(variant: Act3VariantId, profile: SkillProfile, crew: CrewMemberId[], perks: string[]): Act3BotResult {
  switch (variant) {
    case 'escape':
      useEscapeStore.getState().initGame();
      return playAct3(profile.act3);
    case 'rooftop-run': {
      useRooftopStore.getState().initGame(perks);
      const bot = playRooftop(profile.rooftop);
      const roof = useRooftopStore.getState();
      return {
        won: bot.won,
        turns: bot.turns,
        melds: roof.cardsPlayed,
        fourCardMelds: 0,
        discardTurns: bot.draws,
        cardsDiscarded: 0,
        toolsUsed: bot.toolsUsed,
        hitTurnLimit: bot.hitTurnLimit,
      };
    }
    case 'the-chase': {
      useChaseStore.getState().initGame(crew, perks);
      const bot = playChase(profile.chase);
      return {
        won: bot.won,
        turns: bot.tricksPlayed,
        melds: bot.playerTricks,
        fourCardMelds: 0,
        discardTurns: 0,
        cardsDiscarded: 0,
        toolsUsed: bot.toolsUsed,
        hitTurnLimit: false,
      };
    }
    case 'sewer-tunnels': {
      useSewerTunnelsStore.getState().initGame(crew, perks);
      const bot = playSewerTunnels(profile.sewer);
      return {
        won: bot.won,
        turns: bot.movesMade,
        melds: bot.cardsHome,
        fourCardMelds: 0,
        discardTurns: 0,
        cardsDiscarded: 0,
        toolsUsed: bot.toolsUsed,
        hitTurnLimit: false,
      };
    }
    default:
      return unbuilt('Act 3', variant);
  }
}

// Reads the store the act's last game left behind, so it reflects a retry
function act3Record(variant: Act3VariantId, won: boolean, jinxApplied: boolean): HeistRecord['act3'] {
  if (variant === 'sewer-tunnels') {
    const sewer = useSewerTunnelsStore.getState();
    return {
      variant,
      won,
      jinxApplied,
      cardsHome: homeCount(sewer.board),
      movesMade: sewer.movesMade,
      closestGap: sewer.closestGap,
    };
  }
  if (variant === 'the-chase') {
    const chase = useChaseStore.getState();
    return {
      variant,
      won,
      jinxApplied,
      playerTricks: chase.playerTricks,
      policeTricks: chase.policeTricks,
      trumpWins: chase.trumpWins,
      tricksPlayed: chase.trickNumber - 1,
    };
  }
  if (variant === 'rooftop-run') {
    const roof = useRooftopStore.getState();
    return {
      variant,
      won,
      jinxApplied,
      cardsPlayed: roof.cardsPlayed,
      cardsDrawn: roof.cardsDrawn,
      eightsPlayed: roof.eightsPlayed,
      turnsPlayed: roof.turnsPlayed,
      alertMoves: roof.alertMoves,
    };
  }
  const escape = useEscapeStore.getState();
  return {
    variant: 'escape',
    won,
    jinxApplied,
    playerMelds: escape.playerMelds,
    playerSets: escape.playerSets,
    playerRuns: escape.playerRuns,
    playerCardsDrawn: escape.playerCardsDrawn,
    policeMelds: escape.policeMelds,
    policeCardsDrawn: escape.policeCardsDrawn,
    turnsPlayed: escape.turnsPlayed,
    alertMoves: escape.alertMoves,
  };
}

export function runHeist(params: {
  profile: SkillProfile;
  crew: CrewMemberId[];
  seed: number;
  clock: SimClock;
  locationId?: LocationId;
  obolPolicy?: ObolPolicy;
  tip?: HeistTip | null;
  // Forces these modifiers in place of the rolled ones, for paired modifier tests
  modifiers?: JobModifierId[];
  // Tonight's Mint job and the gold spent rerolling it; without one the Mint rolls a job
  job?: MintJob;
  rerollGold?: number;
  // Gold staked to play the job Bankrolled (every game's heat, a bigger cut)
  bankroll?: number;
}): HeistResult {
  const { profile, crew, seed, clock, locationId = 'bank', obolPolicy = NO_OBOL_POLICY, tip = null } = params;
  // Own RNG stream so rolling the run never shifts the per-act seeds
  const rolled = buildRunConfig(locationId, mulberry32(deriveSeed(seed, 0)), params.job);
  const forced = params.modifiers ? { ...rolled, modifiers: params.modifiers } : rolled;
  const run = params.bankroll ? bankrollRun(forced, params.bankroll) : forced;
  useCrewStore.getState().setActiveHeistCrew(crew);
  useJobStore.getState().setModifiers(run.modifiers ?? []);
  const act1Start = clock.now();

  const act1Perks = ownedPerks('Act One', run.act1);
  const act1 = withSeed(deriveSeed(seed, 1), () => playAct1Variant(run.act1, profile, crew, act1Perks, clock));

  const act2Perks = ownedPerks('Act Two', run.act2);
  const act2 = withSeed(deriveSeed(seed, 2), () => playAct2Variant(run.act2, profile, crew, act2Perks));

  const act3Perks = ownedPerks('Act Three', run.act3);
  const act3Bot = withSeed(deriveSeed(seed, 3), () => playAct3Variant(run.act3, profile, crew, act3Perks));
  const totalScore = act1.result.gold + act2.result.gold;
  const haul = locationHaul(runScore(act1.result.gold, act2.result.gold, run), run.locationId);

  let secondChance = NO_SECOND_CHANCE;
  let retryAct3: Act3BotResult | null = null;
  const obols = () => useObolStore.getState().balance;
  if (!act3Bot.won && obolPolicy.retry && secondChanceOptions(secondChance, obols()).canRetry) {
    useObolStore.getState().spendObols(RETRY_OBOL_COST);
    secondChance = applyRetry(secondChance);
    retryAct3 = withSeed(deriveSeed(seed, 4), () => playAct3Variant(run.act3, profile, crew, []));
  }
  const escapeWon = retryAct3 ? retryAct3.won : act3Bot.won;
  if (
    !escapeWon
    && obolPolicy.buyoutMinScore !== null
    && haul >= obolPolicy.buyoutMinScore
    && secondChanceOptions(secondChance, obols()).canBuyout
  ) {
    useObolStore.getState().spendObols(BUYOUT_OBOL_COST);
    secondChance = applyBuyout(secondChance);
  }
  const won = heistEscaped(escapeWon, secondChance);

  const { payoutGold, jinxApplied } = computeHeistPayout({
    totalScore: haul,
    won,
    jinxActive: crew.includes('jinx'),
    bankrolled: !!run.bankroll,
  });
  const tipGold = tipPayout(tip, run.locationId, won);

  const record: HeistRecord = {
    id: `sim-${seed}`,
    date: new Date(clock.now()).toISOString(),
    locationId: run.locationId,
    variants: { act1: run.act1, act2: run.act2, act3: run.act3 },
    won,
    totalGold: payoutGold + tipGold,
    act1: act1.record,
    act2: act2.record,
    act3: act3Record(run.act3, escapeWon, jinxApplied),
    ...(secondChance.obolsSpent > 0 ? { secondChance } : {}),
    ...(tipGold > 0 ? { tipBonus: tipGold } : {}),
    ...(run.modifiers?.length ? { modifiers: run.modifiers } : {}),
    ...(params.rerollGold ? { rerollGold: params.rerollGold } : {}),
    ...(run.bankroll ? { bankroll: run.bankroll } : {}),
    ...(!won && gearActive('lucky-coin', crew) ? { luckyCoinApplied: true } : {}),
    durationMs: clock.now() - act1Start,
  };

  return {
    skill: profile.level,
    seed,
    run,
    crew,
    perksSelected: [...act1Perks, ...act2Perks, ...act3Perks],
    toolsUsed: [...act1.result.toolsUsed, ...act2.result.toolsUsed, ...act3Bot.toolsUsed, ...(retryAct3?.toolsUsed ?? [])],
    act1: act1.result,
    act2: act2.result,
    act3: act3Bot,
    retryAct3,
    secondChance,
    totalScore,
    haul,
    payoutGold,
    tipGold,
    jinxApplied,
    won,
    record,
  };
}
