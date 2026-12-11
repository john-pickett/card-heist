import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Act1BridgeScreen } from './src/screens/Act1BridgeScreen';
import { Act2BridgeScreen } from './src/screens/Act2BridgeScreen';
import { EscapeScreen } from './src/screens/EscapeScreen';
import { GameOverScreen } from './src/screens/GameOverScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { HideoutScreen, HideoutView } from './src/screens/HideoutScreen';
import { PracticeResultScreen } from './src/screens/PracticeResultScreen';
import { PracticeContext } from './src/hooks/useHeistInventory';
import { TableLocationContext } from './src/hooks/useTableStyles';
import { PracticeGame, practiceRunConfig } from './src/utils/practice';
import { HideoutIntroScreen } from './src/screens/HideoutIntroScreen';
import { BlackMarketIntroScreen } from './src/screens/BlackMarketIntroScreen';
import { BlackMarketUnlockedScreen } from './src/screens/BlackMarketUnlockedScreen';
import { MarketScreen } from './src/screens/MarketScreen';
import { VaultScreen } from './src/screens/VaultScreen';
import { DevelopmentScreen } from './src/screens/DevelopmentScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { SneakInScreen } from './src/screens/SneakInScreen';
import { ShowroomScreen } from './src/screens/ShowroomScreen';
import { JewelCasesScreen } from './src/screens/JewelCasesScreen';
import { RooftopRunScreen } from './src/screens/RooftopRunScreen';
import { DisguiseScreen } from './src/screens/DisguiseScreen';
import { TumblersScreen } from './src/screens/TumblersScreen';
import { ChaseScreen } from './src/screens/ChaseScreen';
import { TripwiresScreen } from './src/screens/TripwiresScreen';
import { CombinationScreen } from './src/screens/CombinationScreen';
import { SewerTunnelsScreen } from './src/screens/SewerTunnelsScreen';
import { useShowroomStore } from './src/store/showroomStore';
import { useJewelCasesStore } from './src/store/jewelCasesStore';
import { useRooftopStore } from './src/store/rooftopStore';
import { useDisguiseStore } from './src/store/disguiseStore';
import { useTumblersStore } from './src/store/tumblersStore';
import { useChaseStore } from './src/store/chaseStore';
import { tripwiresRemainingMs, useTripwiresStore } from './src/store/tripwiresStore';
import { useCombinationStore } from './src/store/combinationStore';
import { useSewerTunnelsStore } from './src/store/sewerTunnelsStore';
import { sensorsDown, tripwiresScore } from './src/utils/tripwiresRules';
import { homeCount } from './src/utils/sewerRules';
import { CallingCardScreen } from './src/screens/CallingCardScreen';
import { LastPageScreen } from './src/screens/LastPageScreen';
import { SecondChanceScreen } from './src/screens/SecondChanceScreen';
import { JobBoardScreen } from './src/screens/JobBoardScreen';
import { LocationIntroScreen } from './src/screens/LocationIntroScreen';
import { GearUpScreen } from './src/screens/GearUpScreen';
import { crewMembers } from './src/data/crew';
import { crewWorksIn } from './src/utils/crewRules';
import { heistShopItems, itemWorksIn } from './src/utils/marketRules';
import { BANK_RUN, buildRunConfig, getLocation, LOCATIONS, locationStatus } from './src/data/locations';
import { LOCATION_STORIES } from './src/constants/locationStories';
import { LocationId, RunConfig } from './src/types/location';
import { useCrewStore } from './src/store/crewStore';
import { gearActive, useHideoutStore } from './src/store/hideoutStore';
import { blueprintsOpen, itemsUsed, workshopReturns } from './src/utils/hideoutRules';
import { randomSeed, withSeededRandom } from './src/utils/seededRandom';
import { act2Blueprint } from './src/utils/blueprints';
import { Act2Blueprint } from './src/types/blueprint';
import { useMintStore } from './src/store/mintStore';
import { useJobStore } from './src/store/jobStore';
import { CrewMemberId } from './src/types/crew';
import { useEscapeStore } from './src/store/escapeStore';
import { useHistoryStore } from './src/store/historyStore';
import { useNotorietyStore } from './src/store/notorietyStore';
import { useObolStore } from './src/store/obolStore';
import { useInventoryStore } from './src/store/inventoryStore';
import { useReckoningStore } from './src/store/vaultStore';
import { useSneakInStore } from './src/store/sneakInStore';
import { useSettingsStore } from './src/store/settingsStore';
import { MARKET_ACT_ORDER, MARKET_ITEMS } from './src/data/marketItems';
import { CrewIntroScreen } from './src/screens/CrewIntroScreen';
import { CREW_STORIES } from './src/constants/crewStories';
import { HIDEOUT_LEVEL, hideoutOpen, hideoutPrice, nextCrewIntro } from './src/utils/crewRules';
import { featureReleased } from './src/constants/release';
import { LedgerScreen } from './src/screens/LedgerScreen';
import { blackMarketOpen } from './src/utils/marketRules';
import { MarketAct, MarketItemDefinition } from './src/types/market';
import { CrewSelectionModal } from './src/components/CrewSelectionModal';
import { PerkSelectionModal } from './src/components/PerkSelectionModal';
import {
  DEFAULT_TUTORIALS,
  TUTORIALS_STORAGE_KEY,
  TutorialAct,
  TutorialSeen,
} from './src/constants/tutorials';
import { Act1Record, Act2Record, Act2VaultResult, Act3Record, HeistRecord } from './src/types/history';
import { InventoryEntry } from './src/store/inventoryStore';
import {
  computeAct1Payout,
  computeAct2Payout,
  computeCombinationPayout,
  computeDisguisePayout,
  computeJewelCasesPayout,
  computeShowroomPayout,
  computeTripwiresPayout,
  computeTumblersPayout,
  computeHeistPayout,
  getBaseAct1Bonus,
  JINX_LOSS_PAYOUT_RATE,
  LOSS_PAYOUT_RATE,
  locationHaul,
  atRate,
  mintRates,
  runScore,
} from './src/utils/heistPayout';
import { computeHeistNotoriety, levelForXp, previewNotorietyGain, xpForLevel } from './src/utils/notoriety';
import {
  applyBuyout,
  applyRetry,
  BUYOUT_OBOL_COST,
  heistEscaped,
  NO_SECOND_CHANCE,
  RETRY_OBOL_COST,
  secondChanceOptions,
  shouldOfferSecondChance,
} from './src/utils/secondChance';
import { SecondChanceState } from './src/types/secondChance';
import { WorkshopDrop } from './src/types/hideout';
import { useTipStore } from './src/store/tipStore';
import { recentPayouts, tipPayout } from './src/utils/tips';
import { bankrollRun, bankrollStake } from './src/utils/bankroll';
import theme from './src/theme';

type Tab = 'home' | 'market' | 'hideout' | 'settings';
type GameFlow = 'home' | 'act1' | 'act1-bridge' | 'act2' | 'act2-bridge' | 'act3' | 'act3-second-chance' | 'act3-gameover' | 'job-board' | 'location-intro' | 'gear-up' | 'practice-result';
type DevLaunchTarget = 'act1' | 'act2' | 'act2-stacked' | 'act3' | 'act1-summary' | 'act2-summary' | 'gameover' | null;
type UsedBuff = {
  itemId: string;
  icon: string;
  title: string;
  act: MarketAct;
  quantity: number;
};
type DevSummaryData = {
  crewIds: CrewMemberId[];
  buffsUsed: UsedBuff[];
  jinxApplied: boolean;
};

function toInventoryCounts(items: InventoryEntry[]): Record<string, number> {
  return items.reduce<Record<string, number>>((acc, entry) => {
    acc[entry.itemId] = entry.quantity;
    return acc;
  }, {});
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomBool(probability = 0.5): boolean {
  return Math.random() < probability;
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function sampleSize<T>(items: T[], count: number): T[] {
  return shuffle(items).slice(0, Math.max(0, Math.min(count, items.length)));
}

function buildRandomAct1Record(): Act1Record {
  const timedOut = randomBool(0.14);
  const elapsedMs = timedOut ? null : randomInt(12_000, 118_000);
  const baseBonus = getBaseAct1Bonus(elapsedMs, timedOut);
  const bonusCutApplied = baseBonus > 0 && randomBool(0.25);
  const ticoApplied = baseBonus > 0 && randomBool(0.2);
  let timingBonus = baseBonus;
  if (bonusCutApplied) timingBonus *= 2;
  if (ticoApplied) timingBonus = Math.round(timingBonus * 1.5);

  return {
    variant: 'sneak-in',
    elapsedMs,
    timedOut,
    baseBonus,
    timingBonus,
    bonusCutApplied,
    ticoApplied,
    totalMoves: randomInt(6, 18),
  };
}

function buildRandomAct2Summary() {
  const offshoreAccountActive = randomBool(0.28);
  const allInActive = randomBool(0.24);
  const fuzzyMathActive = randomBool(0.22);
  const deadlockActive = randomBool(0.24);
  const vaultCount = offshoreAccountActive ? 4 : 3;
  const exactVaultIndex = randomBool(0.75) ? randomInt(0, vaultCount - 1) : -1;
  let bishopApplied = randomBool(0.25) && exactVaultIndex >= 0;

  const vaultResults: Act2VaultResult[] = Array.from({ length: vaultCount }, (_, index) => {
    const baseTarget = offshoreAccountActive && index === vaultCount - 1 ? 42 : randomInt(16, 21);
    const target = allInActive ? baseTarget * 2 : baseTarget;

    let result: Act2VaultResult['result'];
    if (index === exactVaultIndex) {
      result = 'exact';
    } else {
      const roll = Math.random();
      result = roll < 0.25 ? 'busted' : roll < 0.7 ? 'under' : 'exact';
    }

    let sum: number;
    if (result === 'exact') {
      const exactFloor = deadlockActive ? Math.max(1, target - 3) : target;
      sum = randomInt(exactFloor, target);
    } else if (result === 'under') {
      sum = randomInt(Math.max(1, target - 9), Math.max(1, target - 1));
    } else {
      sum = randomInt(target + 1, target + (fuzzyMathActive ? 8 : 6));
    }

    const baseGold = result === 'busted' ? 0 : result === 'exact' ? sum * 20 : sum * 10;
    const applyBishop = bishopApplied && index === exactVaultIndex;
    const gold = applyBishop ? baseGold * 2 : baseGold;

    return {
      id: index + 1,
      target,
      sum,
      result,
      gold,
      bishopApplied: applyBishop,
    };
  });

  if (!vaultResults.some(vault => vault.bishopApplied)) {
    bishopApplied = false;
  }

  const score = vaultResults.reduce((sum, vault) => sum + vault.gold, 0);

  return {
    vaultResults,
    act2Record: {
      variant: 'crack-the-vaults',
      score,
      exactHits: vaultResults.filter(vault => vault.result === 'exact').length,
      busts: vaultResults.filter(vault => vault.result === 'busted').length,
      aceOnes: randomInt(0, 3),
      aceElevens: randomInt(0, 3),
      allInActive,
      offshoreAccountActive,
      fuzzyMathActive,
      deadlockActive,
      bishopApplied,
    } as Act2Record,
    act2Gold: score,
  };
}

function buildRandomCrew(requiredIds: CrewMemberId[] = []): CrewMemberId[] {
  const uniqueRequired = [...new Set(requiredIds)];
  const optionalIds = crewMembers.map(member => member.id).filter(id => !uniqueRequired.includes(id));
  const extraCount = randomInt(0, Math.max(0, 3 - uniqueRequired.length));
  return shuffle([...uniqueRequired, ...sampleSize(optionalIds, extraCount)]);
}

function buildRandomBuffsUsed(): UsedBuff[] {
  const count = randomInt(0, 4);
  return sampleSize(MARKET_ITEMS, count).map(item => ({
    itemId: item.id,
    icon: item.icon,
    title: item.title,
    act: item.act,
    quantity: randomInt(1, 2),
  }));
}

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [settingsScreen, setSettingsScreen] = useState<'main' | 'development' | 'ledger'>('main');
  const [gameFlow, setGameFlow] = useState<GameFlow>('home');
  // A ref, not state: the act starters run in the same tick the config is chosen
  const runConfigRef = useRef<RunConfig>(BANK_RUN);
  // The act stores read tonight's modifiers from the job store, so it always follows the run
  // Act 2 is dealt from this seed so the Planning Room's Blueprints can show it before Gear Up
  const act2SeedRef = useRef(randomSeed());
  const setRun = (config: RunConfig) => {
    runConfigRef.current = config;
    act2SeedRef.current = randomSeed();
    useJobStore.getState().setModifiers(config.modifiers ?? []);
  };
  const [gearBlueprint, setGearBlueprint] = useState<Act2Blueprint | null>(null);
  const [act1TimeBonus, setAct1TimeBonus] = useState(0);
  const [act2Score, setAct2Score] = useState(0);
  const [campaignStartTime, setCampaignStartTime] = useState<number | null>(null);
  const [act1Record, setAct1Record] = useState<Act1Record | null>(null);
  const [act2Record, setAct2Record] = useState<Act2Record | null>(null);
  const [tutorialsSeen, setTutorialsSeen] = useState<TutorialSeen>(DEFAULT_TUTORIALS);
  const [tutorialsReady, setTutorialsReady] = useState(false);
  const [inventoryVisible, setInventoryVisible] = useState(false);
  const [devLaunchAct, setDevLaunchAct] = useState<DevLaunchTarget>(null);
  const [devSummaryData, setDevSummaryData] = useState<DevSummaryData | null>(null);
  const [act3Won, setAct3Won] = useState<boolean | null>(null);
  const [secondChance, setSecondChance] = useState<SecondChanceState>(NO_SECOND_CHANCE);
  const [workshopDrop, setWorkshopDrop] = useState<WorkshopDrop | null>(null);
  const [entryFeePaid, setEntryFeePaid] = useState(0);
  const [rerollGoldPaid, setRerollGoldPaid] = useState(0);
  const [act2VaultResults, setAct2VaultResults] = useState<Act2VaultResult[]>([]);
  const [heistStartInventory, setHeistStartInventory] = useState<Record<string, number> | null>(null);
  const [perkModalConfig, setPerkModalConfig] = useState<{
    act: 'act1' | 'act2' | 'act3';
    perks: MarketItemDefinition[];
  } | null>(null);
  const [crewModalVisible, setCrewModalVisible] = useState(false);
  // Practice Table: one act, no stakes. The ref is for end handlers that screens call from effects
  const [practice, setPractice] = useState<PracticeGame | null>(null);
  const practiceRef = useRef<PracticeGame | null>(null);
  const [practiceTutorial, setPracticeTutorial] = useState(false);
  const [practiceSummary, setPracticeSummary] = useState('');
  const [hideoutReturnView, setHideoutReturnView] = useState<HideoutView>('home');

  const lifetimeGold = useHistoryStore(s => s.lifetimeGold);
  const spentGold = useHistoryStore(s => s.spentGold);
  const spendGold = useHistoryStore(s => s.spendGold);
  const heistCount = useHistoryStore(s => s.records.length);
  const hasEscapedBefore = useHistoryStore(s => s.records.some(r => r.won));
  const hasEscapedMint = useHistoryStore(s => s.records.some(r => r.won && r.locationId === 'mint'));
  const lastPageSeen = useNotorietyStore(s => s.lastPageSeen);
  const markLastPageSeen = useNotorietyStore(s => s.markLastPageSeen);
  const notorietyXp = useNotorietyStore(s => s.xp);
  const callingCardSeen = useNotorietyStore(s => s.callingCardSeen);
  const returningPlayer = useNotorietyStore(s => s.returningPlayer);
  const obolBalance = useObolStore(s => s.balance);
  const activeTip = useTipStore(s => s.tip);
  const claimCallingCard = useNotorietyStore(s => s.claimCallingCard);
  const [progressStoresHydrated, setProgressStoresHydrated] = useState(false);

  useEffect(() => {
    const stores = [useHistoryStore, useNotorietyStore, useObolStore];
    const onHydrated = () => {
      if (!stores.every(store => store.persist.hasHydrated())) return;
      // Existing players start at RETURNING_PLAYER_LEVEL, however many heists they've pulled
      useNotorietyStore.getState().backfillFromHistory(useHistoryStore.getState().records);
      setProgressStoresHydrated(true);
    };
    const unsubscribes = stores.map(store => store.persist.onFinishHydration(onHydrated));
    onHydrated();
    return () => unsubscribes.forEach(unsubscribe => unsubscribe());
  }, []);
  const availableGold = lifetimeGold - spentGold;
  const currentRunNumber = heistCount + 1;
  const inventoryItems = useInventoryStore(s => s.items);
  const blackMarketIntroSeen = useSettingsStore(s => s.blackMarketIntroSeen);
  const setBlackMarketIntroSeen = useSettingsStore(s => s.setBlackMarketIntroSeen);
  const blackMarketUnlockedStorySeen = useSettingsStore(s => s.blackMarketUnlockedStorySeen);
  const setBlackMarketUnlockedStorySeen = useSettingsStore(s => s.setBlackMarketUnlockedStorySeen);
  const hideoutIntroSeen = useSettingsStore(s => s.hideoutIntroSeen);
  const setHideoutIntroSeen = useSettingsStore(s => s.setHideoutIntroSeen);
  const crewIntrosSeen = useCrewStore(s => s.introsSeen);
  const markCrewIntroSeen = useCrewStore(s => s.markIntroSeen);
  const hiredCrewIds = useCrewStore(s => s.unlockedIds);
  // One crew story per Hideout visit, so a backlog never plays as a wall of screens
  const [crewIntroShownThisVisit, setCrewIntroShownThisVisit] = useState(false);
  useEffect(() => {
    if (activeTab !== 'hideout') setCrewIntroShownThisVisit(false);
    if (activeTab !== 'hideout') setHideoutReturnView('home');
  }, [activeTab]);
  const crewUnlockedIds = useCrewStore(s => s.unlockedIds);
  const activeHeistCrew = useCrewStore(s => s.activeHeistCrew);

  const act1Bonus = act1TimeBonus;
  const totalScore = act1Bonus + act2Score;
  const rates = mintRates(runConfigRef.current);
  const heistHaul = locationHaul(runScore(act1Bonus, act2Score, runConfigRef.current), runConfigRef.current.locationId);
  const totalInventoryCount = inventoryItems.reduce((sum, entry) => sum + entry.quantity, 0);

  const inventoryRows = inventoryItems
    .map(entry => {
      const item = MARKET_ITEMS.find(candidate => candidate.id === entry.itemId);
      return item ? { item, quantity: entry.quantity } : null;
    })
    .filter((row): row is { item: (typeof MARKET_ITEMS)[number]; quantity: number } => row !== null)
    .sort((a, b) => {
      const actSort = MARKET_ACT_ORDER.indexOf(a.item.act) - MARKET_ACT_ORDER.indexOf(b.item.act);
      if (actSort !== 0) return actSort;
      return a.item.title.localeCompare(b.item.title);
    });

  const activeAct: MarketAct | null =
    gameFlow === 'act1' ? 'Act One' :
    gameFlow === 'act2' ? 'Act Two' :
    gameFlow === 'act3' ? 'Act Three' :
    null;

  const activeInventoryRows = activeAct
    ? inventoryRows.filter(row => row.item.act === activeAct)
    : [];
  const otherInventoryRows = activeAct
    ? inventoryRows.filter(row => row.item.act !== activeAct)
    : inventoryRows;

  const usedBuffs: UsedBuff[] = (() => {
    if (!heistStartInventory) return [];
    const currentCounts = toInventoryCounts(inventoryItems);
    const usages: UsedBuff[] = [];
    Object.entries(heistStartInventory).forEach(([itemId, startQty]) => {
      const endQty = currentCounts[itemId] ?? 0;
      const usedQty = startQty - endQty;
      if (usedQty <= 0) return;
      const item = MARKET_ITEMS.find(entry => entry.id === itemId);
      if (!item) return;
      usages.push({
        itemId,
        icon: item.icon,
        title: item.title,
        act: item.act,
        quantity: usedQty,
      });
    });
    return usages.sort((a, b) => {
      const actSort = MARKET_ACT_ORDER.indexOf(a.act) - MARKET_ACT_ORDER.indexOf(b.act);
      if (actSort !== 0) return actSort;
      return a.title.localeCompare(b.title);
    });
  })();

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(TUTORIALS_STORAGE_KEY);
        if (!mounted) return;
        if (!raw) {
          setTutorialsReady(true);
          return;
        }
        const parsed = JSON.parse(raw) as Partial<TutorialSeen>;
        const seen = { ...DEFAULT_TUTORIALS };
        for (const key of Object.keys(DEFAULT_TUTORIALS) as TutorialAct[]) seen[key] = !!parsed[key];
        setTutorialsSeen(seen);
      } catch {
        setTutorialsSeen(DEFAULT_TUTORIALS);
      } finally {
        if (mounted) setTutorialsReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!tutorialsReady) return;
    AsyncStorage.setItem(TUTORIALS_STORAGE_KEY, JSON.stringify(tutorialsSeen)).catch(() => {});
  }, [tutorialsReady, tutorialsSeen]);

  // Rolled when Game Over opens so it can show there; applied when the heist is recorded on leaving
  useEffect(() => {
    if (gameFlow !== 'act3-gameover' || devLaunchAct || !act1Record || !act2Record) return;
    const drop = workshopReturns({
      tiers: useHideoutStore.getState().roomTiers,
      notorietyLevel: levelForXp(useNotorietyStore.getState().xp),
      won: heistEscaped(act3GameWon(), secondChance),
      usedItems: itemsUsed(heistStartInventory ?? {}, toInventoryCounts(useInventoryStore.getState().items)),
    });
    setWorkshopDrop(drop.supplied || drop.salvaged.length ? drop : null);
  }, [gameFlow]);

  const dismissTutorial = (act: TutorialAct) => {
    setTutorialsSeen(prev => ({ ...prev, [act]: true }));
  };

  const tutorialProps = (key: TutorialAct) => ({
    showTutorial: tutorialsReady && (!tutorialsSeen[key] || (practice !== null && practiceTutorial)),
    onDismissTutorial: () => {
      setPracticeTutorial(false);
      dismissTutorial(key);
    },
  });

  const handleResetTutorials = async () => {
    setTutorialsSeen(DEFAULT_TUTORIALS);
    await AsyncStorage.removeItem(TUTORIALS_STORAGE_KEY);
  };

  const handleResetHeistData = async () => {
    useHistoryStore.getState().clearHistory();
    useInventoryStore.getState().clearInventory();
    useNotorietyStore.getState().resetNotoriety();
    useObolStore.getState().resetObols();
    useTipStore.getState().resetTips();
    useMintStore.getState().resetMint();
    useCrewStore.setState({ introsSeen: [] });
    useSettingsStore.getState().setHideoutIntroSeen(false);
    useSneakInStore.getState().initGame();
    useReckoningStore.getState().initGame();
    useEscapeStore.getState().initGame();
    resetCampaignState();
    setGameFlow('home');
    setActiveTab('settings');
  };

  function getActPerksInInventory(act: MarketItemDefinition['act']): MarketItemDefinition[] {
    const inventory = useInventoryStore.getState().items;
    const config = runConfigRef.current;
    const variant = act === 'Act One' ? config.act1 : act === 'Act Two' ? config.act2 : config.act3;
    const crew = useCrewStore.getState().activeHeistCrew;
    return MARKET_ITEMS.filter(
      item => item.type === 'perk'
        && item.act === act
        && itemWorksIn(item, variant)
        && inventory.some(e => e.itemId === item.id && e.quantity > 0)
        && !(item.id === 'feather-touch' && crew.includes('deadlock'))
    );
  }

  const handleStartGame = () => {
    const level = levelForXp(useNotorietyStore.getState().xp);
    const anyTargetScouted = LOCATIONS.some(l => l.id !== 'bank' && locationStatus(l.id, level) !== 'locked');
    if (anyTargetScouted) {
      setGameFlow('job-board');
    } else {
      beginHeistAt('bank');
    }
  };

  const beginHeistAt = (locationId: LocationId, bankrolled = false) => {
    const location = getLocation(locationId);
    if (locationStatus(locationId, levelForXp(useNotorietyStore.getState().xp)) !== 'open') return;
    const history = useHistoryStore.getState();
    const stake = bankrolled ? bankrollStake(recentPayouts(history.records)) : 0;
    if (history.lifetimeGold - history.spentGold < location.entryFee + stake) return;
    if (location.entryFee + stake > 0) history.spendGold(location.entryFee + stake);
    setEntryFeePaid(location.entryFee);
    let config: RunConfig;
    if (locationId === 'mint') {
      const { job, rerollGold } = useMintStore.getState().takeJob();
      setRerollGoldPaid(rerollGold);
      config = buildRunConfig(locationId, Math.random, job);
    } else {
      setRerollGoldPaid(0);
      config = buildRunConfig(locationId);
    }
    setRun(bankrolled ? bankrollRun(config, stake) : config);
    const hasUnseenIntro =
      !!LOCATION_STORIES[locationId] && !useNotorietyStore.getState().locationIntrosSeen.includes(locationId);
    if (hasUnseenIntro) {
      setGameFlow('location-intro');
    } else {
      offerGearOrLaunch();
    }
  };

  function gearForRun(): MarketItemDefinition[] {
    return heistShopItems(
      MARKET_ITEMS,
      runConfigRef.current,
      levelForXp(useNotorietyStore.getState().xp),
      useSettingsStore.getState().blackMarketIntroSeen,
      useHistoryStore.getState().unlockedPremiumTiers,
    );
  }

  const offerGearOrLaunch = () => {
    if (gearForRun().length > 0) {
      setGearBlueprint(blueprintsOpen(useHideoutStore.getState().roomTiers)
        ? act2Blueprint(runConfigRef.current.act2, act2SeedRef.current)
        : null);
      setGameFlow('gear-up');
    } else {
      launchHeist();
    }
  };

  const launchHeist = () => {
    setDevLaunchAct(null);
    setDevSummaryData(null);
    setHeistStartInventory(toInventoryCounts(useInventoryStore.getState().items));
    setCampaignStartTime(Date.now());
    const crewForJob = crewMembers.filter(m => useCrewStore.getState().unlockedIds.includes(m.id) && crewWorksIn(m, runConfigRef.current));
    if (crewForJob.length > 0) {
      setCrewModalVisible(true);
    } else {
      proceedAfterCrewSelection();
    }
  };

  const startAct1 = (perkIds: string[]) => {
    const variant = runConfigRef.current.act1;
    switch (variant) {
      case 'sneak-in':
        useSneakInStore.getState().initGame(useCrewStore.getState().activeHeistCrew, perkIds);
        break;
      case 'showroom':
        useShowroomStore.getState().initGame(useCrewStore.getState().activeHeistCrew, perkIds);
        break;
      case 'disguise':
        useDisguiseStore.getState().initGame(useCrewStore.getState().activeHeistCrew, perkIds);
        break;
      case 'tripwires':
        useTripwiresStore.getState().initGame(useCrewStore.getState().activeHeistCrew, perkIds);
        break;
      default:
        throw new Error(`Act 1 variant not built: ${variant}`);
    }
    setGameFlow('act1');
  };

  const startAct2 = (perkIds: string[]) => withSeededRandom(act2SeedRef.current, () => dealAct2(perkIds));

  const dealAct2 = (perkIds: string[]) => {
    const variant = runConfigRef.current.act2;
    switch (variant) {
      case 'crack-the-vaults':
        useReckoningStore.getState().initGame(perkIds);
        break;
      case 'jewel-cases':
        useJewelCasesStore.getState().initGame(perkIds);
        break;
      case 'tumblers':
        useTumblersStore.getState().initGame(useCrewStore.getState().activeHeistCrew, perkIds);
        break;
      case 'combination':
        useCombinationStore.getState().initGame(useCrewStore.getState().activeHeistCrew, perkIds);
        break;
      default:
        throw new Error(`Act 2 variant not built: ${variant}`);
    }
    setGameFlow('act2');
  };

  const startAct3 = (perkIds: string[] = []) => {
    const variant = runConfigRef.current.act3;
    switch (variant) {
      case 'escape':
        useEscapeStore.getState().initGame();
        break;
      case 'rooftop-run':
        useRooftopStore.getState().initGame(perkIds);
        break;
      case 'the-chase':
        useChaseStore.getState().initGame(useCrewStore.getState().activeHeistCrew, perkIds);
        break;
      case 'sewer-tunnels':
        useSewerTunnelsStore.getState().initGame(useCrewStore.getState().activeHeistCrew, perkIds);
        break;
      default:
        throw new Error(`Act 3 variant not built: ${variant}`);
    }
    setGameFlow('act3');
  };

  const proceedAfterCrewSelection = () => {
    const perks = getActPerksInInventory('Act One');
    if (perks.length > 0) {
      setPerkModalConfig({ act: 'act1', perks });
    } else {
      startAct1([]);
    }
  };

  const handleCrewModalApply = (selectedIds: CrewMemberId[]) => {
    useCrewStore.getState().setActiveHeistCrew(selectedIds);
    setCrewModalVisible(false);
    proceedAfterCrewSelection();
  };

  const handleLaunchActForTesting = (act: 'act1' | 'act2' | 'act2-stacked' | 'act3' | 'act1-summary' | 'act2-summary' | 'gameover') => {
    setDevLaunchAct(act);
    setDevSummaryData(null);
    setActiveTab('home');
    resetCampaignState();
    setRun(BANK_RUN);
    setHeistStartInventory(toInventoryCounts(useInventoryStore.getState().items));

    if (act === 'act1') {
      const act1PerkIds = getActPerksInInventory('Act One').map(p => p.id);
      useSneakInStore.getState().initGame([], act1PerkIds);
      setCampaignStartTime(Date.now());
      setGameFlow('act1');
      return;
    }

    if (act === 'act2') {
      const act2PerkIds = getActPerksInInventory('Act Two').map(p => p.id);
      useReckoningStore.getState().initGame(act2PerkIds);
      setCampaignStartTime(Date.now());
      setGameFlow('act2');
      return;
    }

    if (act === 'act2-stacked') {
      useReckoningStore.getState().initGameStacked();
      setCampaignStartTime(Date.now());
      setGameFlow('act2');
      return;
    }

    if (act === 'act1-summary') {
      const randomAct1Record = buildRandomAct1Record();
      setCampaignStartTime(Date.now() - randomInt(60_000, 7 * 60_000));
      setAct1TimeBonus(randomAct1Record.timingBonus);
      setAct1Record(randomAct1Record);
      setGameFlow('act1-bridge');
      return;
    }

    if (act === 'act2-summary') {
      const randomAct1Record = buildRandomAct1Record();
      const randomAct2Summary = buildRandomAct2Summary();
      setCampaignStartTime(Date.now() - randomInt(2 * 60_000, 10 * 60_000));
      setAct1TimeBonus(randomAct1Record.timingBonus);
      setAct1Record(randomAct1Record);
      setAct2Score(randomAct2Summary.act2Gold);
      setAct2Record(randomAct2Summary.act2Record);
      setAct2VaultResults(randomAct2Summary.vaultResults);
      setGameFlow('act2-bridge');
      return;
    }

    if (act === 'gameover') {
      const randomAct1Record = buildRandomAct1Record();
      const randomAct2Summary = buildRandomAct2Summary();
      const won = randomBool(0.55);
      const jinxApplied = !won && randomBool(0.35);
      const requiredCrew: CrewMemberId[] = [];
      if (randomAct1Record.ticoApplied) requiredCrew.push('tico');
      if (randomAct2Summary.act2Record.bishopApplied) requiredCrew.push('bishop');
      if (randomAct2Summary.act2Record.deadlockActive) requiredCrew.push('deadlock');
      if (jinxApplied) requiredCrew.push('jinx');

      setCampaignStartTime(Date.now() - randomInt(3 * 60_000, 14 * 60_000));
      setAct1TimeBonus(randomAct1Record.timingBonus);
      setAct1Record(randomAct1Record);
      setAct2Score(randomAct2Summary.act2Gold);
      setAct2Record(randomAct2Summary.act2Record);
      setAct2VaultResults(randomAct2Summary.vaultResults);
      setAct3Won(won);
      setDevSummaryData({
        crewIds: buildRandomCrew(requiredCrew),
        buffsUsed: buildRandomBuffsUsed(),
        jinxApplied,
      });
      setGameFlow('act3-gameover');
      return;
    }

    useEscapeStore.getState().initGame();
    setCampaignStartTime(Date.now());
    setGameFlow('act3');
  };

  const handleReturnToDevelopmentFromAct = () => {
    useSneakInStore.getState().initGame();
    useReckoningStore.getState().initGame();
    useEscapeStore.getState().initGame();
    resetCampaignState();
    setDevLaunchAct(null);
    setGameFlow('home');
    setActiveTab('settings');
    setSettingsScreen('development');
  };

  const startPractice = (game: PracticeGame, showTutorial: boolean) => {
    resetCampaignState();
    setRun(practiceRunConfig(game));
    useCrewStore.getState().setActiveHeistCrew([]);
    practiceRef.current = game;
    setPractice(game);
    setPracticeTutorial(showTutorial);
    setActiveTab('home');
    if (game.act === 1) startAct1([]);
    else if (game.act === 2) startAct2([]);
    else startAct3([]);
  };

  const finishPractice = (summary: string) => {
    setPracticeSummary(summary);
    setGameFlow('practice-result');
  };

  const leavePractice = () => {
    useSneakInStore.getState().initGame();
    useReckoningStore.getState().initGame();
    useEscapeStore.getState().initGame();
    practiceRef.current = null;
    setPractice(null);
    setPracticeTutorial(false);
    resetCampaignState();
    setGameFlow('home');
    setHideoutReturnView('practice');
    setActiveTab('hideout');
  };

  const practiceBreakInSummary = (elapsedMs: number | null, timingBonus: number, failure: string | null) =>
    failure ?? `In and out in ${Math.round((elapsedMs ?? 0) / 1000)}s. On a real job that's a ${timingBonus.toLocaleString()} gold break-in.`;

  const handleSneakInEnd = () => {
    const state = useSneakInStore.getState();
    const timedOut = state.phase === 'timeout';
    const crew = useCrewStore.getState().activeHeistCrew;
    const { elapsedMs, baseBonus, timingBonus, bonusCutApplied, ticoApplied, goldWatchApplied } = computeAct1Payout({
      startTime: state.startTime,
      endTime: state.endTime,
      timedOut,
      bonusCutActive: state.bonusCutActive,
      ticoActive: crew.includes('tico'),
      goldWatchActive: gearActive('gold-watch', crew),
    });
    if (practiceRef.current) {
      finishPractice(practiceBreakInSummary(elapsedMs, timingBonus, timedOut ? 'Out of time.' : null));
      return;
    }
    if (bonusCutApplied) {
      useInventoryStore.getState().removeItem('bonus-cut');
    }
    setAct1TimeBonus(timingBonus);
    setAct1Record({ variant: 'sneak-in', elapsedMs, timedOut, baseBonus, timingBonus, bonusCutApplied, ticoApplied, goldWatchApplied, totalMoves: state.totalMoves });
    setGameFlow('act1-bridge');
  };

  const handleShowroomEnd = () => {
    const state = useShowroomStore.getState();
    const timedOut = state.phase === 'timeout';
    const tripped = state.phase === 'tripped';
    const payout = computeShowroomPayout({
      startTime: state.startTime,
      endTime: state.endTime,
      failed: timedOut || tripped,
      bonusCutActive: state.bonusCutActive,
      ticoActive: useCrewStore.getState().activeHeistCrew.includes('tico'),
      goldWatchActive: gearActive('gold-watch', useCrewStore.getState().activeHeistCrew),
    });
    if (practiceRef.current) {
      const failure = tripped ? 'The alarm tripped.' : timedOut ? 'Out of time.' : null;
      finishPractice(practiceBreakInSummary(payout.elapsedMs, payout.timingBonus, failure));
      return;
    }
    if (payout.bonusCutApplied) useInventoryStore.getState().removeItem('bonus-cut');
    setAct1TimeBonus(payout.timingBonus);
    setAct1Record({
      variant: 'showroom',
      ...payout,
      timedOut,
      tripped,
      mismatches: state.mismatches,
      totalFlips: state.totalFlips,
    });
    setGameFlow('act1-bridge');
  };

  const handleDisguiseEnd = () => {
    const state = useDisguiseStore.getState();
    const timedOut = state.phase === 'timeout';
    const payout = computeDisguisePayout({
      score: state.score,
      startTime: state.startTime,
      endTime: state.endTime,
      timedOut,
      passScore: state.passScore,
      bonusCutActive: state.bonusCutActive,
      ticoActive: useCrewStore.getState().activeHeistCrew.includes('tico'),
    });
    if (practiceRef.current) {
      finishPractice(
        timedOut
          ? 'Out of time.'
          : payout.spotted
            ? `The guard spotted a ${state.score}-point disguise.`
            : `A ${state.score}-point disguise. On a real job that's a ${payout.timingBonus.toLocaleString()} gold break-in.`,
      );
      return;
    }
    if (payout.bonusCutApplied) useInventoryStore.getState().removeItem('bonus-cut');
    setAct1TimeBonus(payout.timingBonus);
    setAct1Record({ variant: 'disguise', ...payout, timedOut, score: state.score });
    setGameFlow('act1-bridge');
  };

  const handleTripwiresEnd = () => {
    const state = useTripwiresStore.getState();
    const timedOut = state.phase === 'timeout';
    const score = tripwiresScore(state);
    const sensors = sensorsDown(state.tableau);
    const payout = computeTripwiresPayout({
      score,
      sensors,
      startTime: state.startTime,
      endTime: state.endTime,
      timedOut,
      bonusCutActive: state.bonusCutActive,
      ticoActive: useCrewStore.getState().activeHeistCrew.includes('tico'),
    });
    if (practiceRef.current) {
      finishPractice(
        payout.spotted
          ? `Every sensor was still live. Spotted with ${score} points.`
          : `${score} points with ${sensors} of 3 sensors cut. On a real job that's a ${payout.timingBonus.toLocaleString()} gold break-in.`,
      );
      return;
    }
    if (payout.bonusCutApplied) useInventoryStore.getState().removeItem('bonus-cut');
    setAct1TimeBonus(payout.timingBonus);
    setAct1Record({
      variant: 'tripwires',
      ...payout,
      timedOut,
      score,
      sensors,
      cleared: state.cleared,
      remainingMs: timedOut ? 0 : tripwiresRemainingMs(state, state.endTime ?? Date.now()),
    });
    setGameFlow('act1-bridge');
  };

  const handleContinueToAct2 = () => {
    const perks = getActPerksInInventory('Act Two');
    if (perks.length > 0) {
      setPerkModalConfig({ act: 'act2', perks });
    } else {
      startAct2([]);
    }
  };

  const handleCrackTheVaultsEnd = () => {
    const state = useReckoningStore.getState();
    const crew = useCrewStore.getState().activeHeistCrew;
    const { score: finalAct2Score, vaultResults: vaultBreakdown, bishopApplied, signetApplied } = computeAct2Payout({
      vaults: state.vaults,
      finalScore: state.finalScore,
      fuzzyMathActive: state.fuzzyMathActive,
      deadlockActive: state.deadlockActive,
      bishopActive: crew.includes('bishop'),
      signetActive: gearActive('signet-ring', crew),
    });
    if (practiceRef.current) {
      finishPractice(`The vaults paid ${finalAct2Score.toLocaleString()} gold, with ${state.exactHits} exact ${state.exactHits === 1 ? 'hit' : 'hits'}.`);
      return;
    }
    setAct2Score(finalAct2Score);
    setAct2VaultResults(vaultBreakdown);
    setAct2Record({
      variant: 'crack-the-vaults',
      score: finalAct2Score,
      exactHits: state.exactHits,
      busts: state.busts,
      aceOnes: state.aceOnes,
      aceElevens: state.aceElevens,
      allInActive: state.allInActive,
      offshoreAccountActive: state.offshoreAccountActive,
      fuzzyMathActive: state.fuzzyMathActive,
      deadlockActive: state.deadlockActive,
      bishopApplied,
      ...(signetApplied ? { signetApplied } : {}),
    });
    setGameFlow('act2-bridge');
  };

  const handleJewelCasesEnd = () => {
    const state = useJewelCasesStore.getState();
    const crew = useCrewStore.getState().activeHeistCrew;
    const { score, caseResults, bishopApplied, morrowApplied } = computeJewelCasesPayout({
      cases: state.cases,
      bishopActive: crew.includes('bishop'),
      morrowActive: crew.includes('morrow'),
      appraiserActive: state.appraiserActive,
    });
    if (practiceRef.current) {
      finishPractice(`The cases were worth ${score.toLocaleString()} gold.`);
      return;
    }
    setAct2Score(score);
    setAct2VaultResults([]);
    setAct2Record({
      variant: 'jewel-cases',
      score,
      cases: caseResults,
      pasteSwapActive: state.pasteSwapActive,
      secondDrawActive: state.secondDrawActive,
      deadlockActive: state.deadlockActive,
      bishopApplied,
      morrowApplied,
    });
    setGameFlow('act2-bridge');
  };

  const handleTumblersEnd = () => {
    const state = useTumblersStore.getState();
    const { score, safeResults, bishopApplied } = computeTumblersPayout(
      state.safes,
      useCrewStore.getState().activeHeistCrew.includes('bishop'),
    );
    if (practiceRef.current) {
      finishPractice(`The safes paid ${score.toLocaleString()} gold, with ${safeResults.filter(s => s.status === 'cracked').length} cracked.`);
      return;
    }
    setAct2Score(score);
    setAct2VaultResults([]);
    setAct2Record({
      variant: 'tumblers',
      score,
      safes: safeResults,
      calls: state.calls,
      rightCalls: state.rightCalls,
      deadlockActive: state.deadlockActive,
      bishopApplied,
      featherTouchActive: state.featherTouchActive,
      deepPocketsActive: state.deepPocketsActive,
    });
    setGameFlow('act2-bridge');
  };

  const handleCombinationEnd = () => {
    const state = useCombinationStore.getState();
    const { score, vaultResults, bishopApplied } = computeCombinationPayout(
      state.vaults,
      useCrewStore.getState().activeHeistCrew.includes('bishop'),
    );
    if (practiceRef.current) {
      finishPractice(`The vaults paid ${score.toLocaleString()} gold, with ${vaultResults.filter(v => v.cracked).length} of 3 cracked.`);
      return;
    }
    setAct2Score(score);
    setAct2VaultResults([]);
    setAct2Record({
      variant: 'combination',
      score,
      vaults: vaultResults,
      poolLeft: state.poolLeft,
      codeBookActive: state.codeBookActive,
      deadlockActive: state.deadlockActive,
      professorActive: state.professorActive,
      bishopApplied,
    });
    setGameFlow('act2-bridge');
  };

  const handleContinueToAct3 = () => {
    const perks = getActPerksInInventory('Act Three');
    if (perks.length > 0) {
      setPerkModalConfig({ act: 'act3', perks });
    } else {
      startAct3();
    }
  };

  const handlePerkModalApply = (selectedIds: string[]) => {
    if (!perkModalConfig) return;
    const { act } = perkModalConfig;
    setPerkModalConfig(null);
    if (act === 'act1') {
      startAct1(selectedIds);
    } else if (act === 'act2') {
      startAct2(selectedIds);
    } else if (act === 'act3') {
      startAct3(selectedIds);
    }
  };

  const handleAct3GameOver = (won: boolean) => {
    if (practiceRef.current) {
      finishPractice(won ? 'You got away clean.' : 'They caught you.');
      return;
    }
    setAct3Won(won);
    const offer = !won && shouldOfferSecondChance(secondChance, useObolStore.getState().balance);
    setGameFlow(offer ? 'act3-second-chance' : 'act3-gameover');
  };

  const handleSlipTheCuffs = () => {
    if (!secondChanceOptions(secondChance, useObolStore.getState().balance).canRetry) return;
    if (!useObolStore.getState().spendObols(RETRY_OBOL_COST)) return;
    setSecondChance(applyRetry(secondChance));
    setAct3Won(null);
    startAct3();
  };

  const handlePayTheFerryman = () => {
    if (!secondChanceOptions(secondChance, useObolStore.getState().balance).canBuyout) return;
    if (!useObolStore.getState().spendObols(BUYOUT_OBOL_COST)) return;
    setSecondChance(applyBuyout(secondChance));
    setGameFlow('act3-gameover');
  };

  const act3GameWon = () => {
    switch (runConfigRef.current.act3) {
      case 'rooftop-run':
        return useRooftopStore.getState().phase === 'won';
      case 'the-chase':
        return useChaseStore.getState().phase === 'won';
      case 'sewer-tunnels':
        return useSewerTunnelsStore.getState().phase === 'won';
      default:
        return useEscapeStore.getState().phase === 'won';
    }
  };

  const buildAct3Record = (won: boolean, jinxApplied: boolean): Act3Record => {
    if (runConfigRef.current.act3 === 'rooftop-run') {
      const rooftop = useRooftopStore.getState();
      return {
        variant: 'rooftop-run',
        won,
        jinxApplied,
        cardsPlayed: rooftop.cardsPlayed,
        cardsDrawn: rooftop.cardsDrawn,
        eightsPlayed: rooftop.eightsPlayed,
        turnsPlayed: rooftop.turnsPlayed,
        alertMoves: rooftop.alertMoves,
      };
    }
    if (runConfigRef.current.act3 === 'sewer-tunnels') {
      const sewer = useSewerTunnelsStore.getState();
      return {
        variant: 'sewer-tunnels',
        won,
        jinxApplied,
        cardsHome: homeCount(sewer.board),
        movesMade: sewer.movesMade,
        closestGap: sewer.closestGap,
      };
    }
    if (runConfigRef.current.act3 === 'the-chase') {
      const chase = useChaseStore.getState();
      return {
        variant: 'the-chase',
        won,
        jinxApplied,
        playerTricks: chase.playerTricks,
        policeTricks: chase.policeTricks,
        trumpWins: chase.trumpWins,
        tricksPlayed: chase.trickNumber - 1,
      };
    }
    const escapeState = useEscapeStore.getState();
    return {
      variant: 'escape',
      won,
      jinxApplied,
      playerMelds: escapeState.playerMelds,
      playerSets: escapeState.playerSets,
      playerRuns: escapeState.playerRuns,
      playerCardsDrawn: escapeState.playerCardsDrawn,
      policeMelds: escapeState.policeMelds,
      policeCardsDrawn: escapeState.policeCardsDrawn,
      turnsPlayed: escapeState.turnsPlayed,
      alertMoves: escapeState.alertMoves,
    };
  };

  const recordCurrentHeist = () => {
    if (!campaignStartTime || !act1Record || !act2Record) return;
    const escapeWon = act3GameWon();
    const won = heistEscaped(escapeWon, secondChance);
    const run = runConfigRef.current;
    const { payoutGold, jinxApplied } = computeHeistPayout({
      totalScore: heistHaul,
      won,
      jinxActive: useCrewStore.getState().activeHeistCrew.includes('jinx'),
      bankrolled: !!run.bankroll,
    });
    const tipGold = tipPayout(useTipStore.getState().tip, run.locationId, won);
    const record: HeistRecord = {
      id: Date.now().toString(),
      date: new Date().toISOString(),
      locationId: run.locationId,
      variants: { act1: run.act1, act2: run.act2, act3: run.act3 },
      won,
      totalGold: payoutGold + tipGold,
      act1: act1Record,
      act2: act2Record,
      act3: buildAct3Record(escapeWon, jinxApplied),
      ...(secondChance.obolsSpent > 0 ? { secondChance } : {}),
      ...(entryFeePaid > 0 ? { entryFee: entryFeePaid } : {}),
      ...(tipGold > 0 ? { tipBonus: tipGold } : {}),
      ...(run.modifiers?.length ? { modifiers: run.modifiers } : {}),
      ...(rerollGoldPaid > 0 ? { rerollGold: rerollGoldPaid } : {}),
      ...(run.bankroll ? { bankroll: run.bankroll } : {}),
      ...(!won && gearActive('lucky-coin', useCrewStore.getState().activeHeistCrew) ? { luckyCoinApplied: true } : {}),
      durationMs: Date.now() - campaignStartTime,
    };
    useHistoryStore.getState().recordHeist(record);
    useCrewStore.getState().recordHeistEnd();
    useHideoutStore.getState().applyDrop(workshopDrop ?? { supplied: null, salvaged: [] });
    useNotorietyStore.getState().awardXp(computeHeistNotoriety(record).total);
    useTipStore.getState().afterHeist(
      levelForXp(useNotorietyStore.getState().xp),
      recentPayouts(useHistoryStore.getState().records),
    );
  };

  const resetCampaignState = () => {
    setAct1TimeBonus(0);
    setAct2Score(0);
    setCampaignStartTime(null);
    setAct1Record(null);
    setAct2Record(null);
    setAct3Won(null);
    setSecondChance(NO_SECOND_CHANCE);
    setEntryFeePaid(0);
    setRerollGoldPaid(0);
    setWorkshopDrop(null);
    setAct2VaultResults([]);
    setHeistStartInventory(null);
    setDevSummaryData(null);
  };

  const handlePlayAgain = () => {
    if (devLaunchAct) {
      handleReturnToDevelopmentFromAct();
      return;
    }
    recordCurrentHeist();
    resetCampaignState();
    setGameFlow('home');
  };

  const handleReturnHome = () => {
    if (devLaunchAct) {
      handleReturnToDevelopmentFromAct();
      return;
    }
    recordCurrentHeist();
    resetCampaignState();
    setGameFlow('home');
  };

  const handleCancelActOne = () => {
    if (practiceRef.current) {
      leavePractice();
      return;
    }
    // Walking away before the break-in costs nothing
    const refund = entryFeePaid + (runConfigRef.current.bankroll ?? 0);
    if (refund > 0) useHistoryStore.getState().refundGold(refund);
    useSneakInStore.getState().initGame();
    useReckoningStore.getState().initGame();
    useEscapeStore.getState().initGame();
    resetCampaignState();
    setGameFlow('home');
  };

  const renderHomeTab = () => {
    switch (gameFlow) {
      case 'act1':
        if (runConfigRef.current.act1 === 'tripwires') {
          return (
            <TripwiresScreen
              onGameEnd={handleTripwiresEnd}
              onCancelHeist={handleCancelActOne}
              {...tutorialProps('tripwires')}
            />
          );
        }
        if (runConfigRef.current.act1 === 'disguise') {
          return (
            <DisguiseScreen
              onGameEnd={handleDisguiseEnd}
              onCancelHeist={handleCancelActOne}
              {...tutorialProps('disguise')}
            />
          );
        }
        if (runConfigRef.current.act1 === 'showroom') {
          return (
            <ShowroomScreen
              onGameEnd={handleShowroomEnd}
              onCancelHeist={handleCancelActOne}
              {...tutorialProps('showroom')}
            />
          );
        }
        if (runConfigRef.current.act1 !== 'sneak-in') return null;
        return (
          <SneakInScreen
            onGameEnd={handleSneakInEnd}
            onCancelHeist={handleCancelActOne}
            {...tutorialProps('act1')}
          />
        );
      case 'act1-bridge':
        return (
          <Act1BridgeScreen
            variants={runConfigRef.current}
            elapsedMs={act1Record?.elapsedMs ?? null}
            timedOut={act1Record?.timedOut ?? false}
            tripped={act1Record?.variant === 'showroom' && act1Record.tripped}
            disguiseScore={act1Record?.variant === 'disguise' ? act1Record.score : null}
            disguisePassScore={act1Record?.variant === 'disguise' ? act1Record.passScore : undefined}
            tripwires={act1Record?.variant === 'tripwires' ? { score: act1Record.score, sensors: act1Record.sensors, spotted: act1Record.spotted } : null}
            baseBonus={act1Record?.baseBonus ?? 0}
            timingBonus={act1Record?.timingBonus ?? 0}
            bonusCutApplied={act1Record?.bonusCutApplied ?? false}
            ticoApplied={act1Record?.ticoApplied ?? false}
            goldWatchApplied={act1Record?.variant === 'sneak-in' || act1Record?.variant === 'showroom' ? !!act1Record.goldWatchApplied : false}
            crewIds={activeHeistCrew.filter(id => id === 'knuckles' || id === 'tico' || id === 'magpie' || id === 'velvet' || id === 'lacey')}
            cumulativeGold={atRate(act1Bonus, rates?.act1)}
            mintRate={rates?.act1}
            modifiers={runConfigRef.current.modifiers}
            onContinue={handleContinueToAct2}
          />
        );
      case 'act2':
        if (runConfigRef.current.act2 === 'combination') {
          return (
            <CombinationScreen
              onGameEnd={handleCombinationEnd}
              {...tutorialProps('combination')}
            />
          );
        }
        if (runConfigRef.current.act2 === 'tumblers') {
          return (
            <TumblersScreen
              onGameEnd={handleTumblersEnd}
              {...tutorialProps('tumblers')}
            />
          );
        }
        if (runConfigRef.current.act2 === 'jewel-cases') {
          return (
            <JewelCasesScreen
              onGameEnd={handleJewelCasesEnd}
              {...tutorialProps('jewel-cases')}
            />
          );
        }
        if (runConfigRef.current.act2 !== 'crack-the-vaults') return null;
        return (
          <VaultScreen
            onGameEnd={handleCrackTheVaultsEnd}
            {...tutorialProps('act2')}
          />
        );
      case 'act2-bridge':
        return (
          <Act2BridgeScreen
            act1Gold={atRate(act1Bonus, rates?.act1)}
            act2Gold={atRate(act2Score, rates?.act2)}
            cumulativeGold={runScore(act1Bonus, act2Score, runConfigRef.current)}
            mintRates={rates}
            modifiers={runConfigRef.current.modifiers}
            act3Variant={runConfigRef.current.act3}
            vaultResults={act2VaultResults}
            act2Record={act2Record}
            crewIds={activeHeistCrew.filter(id => id === 'bishop' || id === 'deadlock' || id === 'morrow' || id === 'whisper' || id === 'professor')}
            onContinue={handleContinueToAct3}
          />
        );
      case 'act3':
        if (runConfigRef.current.act3 === 'sewer-tunnels') {
          return (
            <SewerTunnelsScreen
              onGameOver={handleAct3GameOver}
              {...tutorialProps('sewer-tunnels')}
            />
          );
        }
        if (runConfigRef.current.act3 === 'the-chase') {
          return (
            <ChaseScreen
              onGameOver={handleAct3GameOver}
              {...tutorialProps('the-chase')}
            />
          );
        }
        if (runConfigRef.current.act3 === 'rooftop-run') {
          return (
            <RooftopRunScreen
              onGameOver={handleAct3GameOver}
              {...tutorialProps('rooftop-run')}
            />
          );
        }
        if (runConfigRef.current.act3 !== 'escape') return null;
        return (
          <EscapeScreen
            totalScore={totalScore}
            onGameOver={handleAct3GameOver}
            {...tutorialProps('act3')}
          />
        );
      case 'practice-result':
        if (!practice) return null;
        return (
          <PracticeResultScreen
            gameName={practice.name}
            summary={practiceSummary}
            onPlayAgain={() => startPractice(practice, false)}
            onLeave={leavePractice}
          />
        );
      case 'job-board':
        return <JobBoardScreen onSelect={beginHeistAt} onBack={() => setGameFlow('home')} />;
      case 'location-intro': {
        const location = getLocation(runConfigRef.current.locationId);
        const story = LOCATION_STORIES[location.id];
        if (!story) return null;
        return (
          <LocationIntroScreen
            location={location}
            story={story}
            onContinue={() => {
              useNotorietyStore.getState().markLocationIntroSeen(location.id);
              offerGearOrLaunch();
            }}
          />
        );
      }
      case 'gear-up':
        return (
          <GearUpScreen
            location={getLocation(runConfigRef.current.locationId)}
            blueprint={gearBlueprint}
            items={gearForRun()}
            onContinue={launchHeist}
          />
        );
      case 'act3-second-chance': {
        const jinxOnLoss = activeHeistCrew.includes('jinx');
        return (
          <SecondChanceScreen
            totalScore={heistHaul}
            takeFallGold={computeHeistPayout({ totalScore: heistHaul, won: false, jinxActive: jinxOnLoss }).payoutGold}
            takeFallRateLabel={`${Math.round((jinxOnLoss ? JINX_LOSS_PAYOUT_RATE : LOSS_PAYOUT_RATE) * 100)}% kept${jinxOnLoss ? ' with Jinx' : ''}`}
            obolBalance={obolBalance}
            options={secondChanceOptions(secondChance, obolBalance)}
            onRetry={handleSlipTheCuffs}
            onBuyout={handlePayTheFerryman}
            onTakeFall={() => setGameFlow('act3-gameover')}
          />
        );
      }
      case 'act3-gameover':
        const summaryCrewIds = devSummaryData?.crewIds ?? activeHeistCrew;
        const heistWon = heistEscaped(!!act3Won, secondChance);
        const jinxApplied = devSummaryData?.jinxApplied ?? (!heistWon && activeHeistCrew.includes('jinx'));
        const heistTip = !devLaunchAct && activeTip?.locationId === runConfigRef.current.locationId ? activeTip : null;
        const tipGold = tipPayout(heistTip, runConfigRef.current.locationId, heistWon);
        const totalGoldWon = computeHeistPayout({ totalScore: heistHaul, won: heistWon, jinxActive: jinxApplied, bankrolled: !!runConfigRef.current.bankroll }).payoutGold + tipGold;
        const luckyCoinApplied = !heistWon && gearActive('lucky-coin', activeHeistCrew);
        const notorietyBreakdown = act1Record && act2Record
          ? computeHeistNotoriety({
            locationId: runConfigRef.current.locationId,
            won: heistWon,
            act1: act1Record,
            act2: act2Record,
            act3: buildAct3Record(!!act3Won, jinxApplied),
            luckyCoinApplied,
            bankroll: runConfigRef.current.bankroll,
          })
          : null;
        return (
          <GameOverScreen
            variants={runConfigRef.current}
            totalScore={heistHaul}
            payoutMultiplier={getLocation(runConfigRef.current.locationId).payoutMultiplier}
            mintRates={rates}
            modifiers={runConfigRef.current.modifiers}
            entryFee={entryFeePaid}
            rerollGold={rerollGoldPaid}
            bankroll={runConfigRef.current.bankroll}
            tip={heistTip}
            workshopDrop={workshopDrop}
            won={heistWon}
            secondChance={secondChance}
            totalGoldWon={totalGoldWon}
            jinxApplied={jinxApplied}
            luckyCoinApplied={luckyCoinApplied}
            runNumber={currentRunNumber}
            act1Record={act1Record}
            act1Gold={act1Bonus}
            act2Record={act2Record}
            act2Gold={act2Score}
            act2VaultResults={act2VaultResults}
            crewIds={summaryCrewIds}
            buffsUsed={devSummaryData?.buffsUsed ?? usedBuffs}
            notoriety={notorietyBreakdown && {
              breakdown: notorietyBreakdown,
              reward: previewNotorietyGain(notorietyXp, notorietyBreakdown.total),
            }}
            onPlayAgain={handlePlayAgain}
            onHome={handleReturnHome}
          />
        );
      default:
        // Returning players get their own Calling Card on first load; new players get it after their first escape
        if (progressStoresHydrated && (returningPlayer || hasEscapedBefore) && !callingCardSeen) {
          return <CallingCardScreen returning={returningPlayer} onContinue={claimCallingCard} />;
        }
        if (progressStoresHydrated && hasEscapedMint && !lastPageSeen) {
          return <LastPageScreen onContinue={markLastPageSeen} />;
        }
        return <HomeScreen onStartGame={handleStartGame} />;
    }
  };

  const isInHeist = activeTab === 'home' && gameFlow !== 'home';
  const marketOpen = blackMarketOpen(levelForXp(notorietyXp), blackMarketIntroSeen);
  const shouldShowBlackMarketIntro = activeTab === 'market' && marketOpen && !blackMarketIntroSeen;
  const shouldShowBlackMarketUnlockedStory =
    activeTab === 'market' &&
    blackMarketIntroSeen &&
    !blackMarketUnlockedStorySeen;

  const isActTable = gameFlow === 'act1' || gameFlow === 'act2' || gameFlow === 'act3';

  const renderContent = () => {
    if (activeTab === 'settings') {
      if (__DEV__ && settingsScreen === 'development') {
        return (
          <DevelopmentScreen
            onBack={() => setSettingsScreen('main')}
            onResetHeistData={handleResetHeistData}
            onLaunchAct={handleLaunchActForTesting}
          />
        );
      }
      if (settingsScreen === 'ledger') return <LedgerScreen onBack={() => setSettingsScreen('main')} />;
      return (
        <SettingsScreen
          onResetTutorials={handleResetTutorials}
          onOpenDevelopment={() => setSettingsScreen('development')}
          onOpenLedger={featureReleased('ledgerInHideout') ? undefined : () => setSettingsScreen('ledger')}
        />
      );
    }
    if (activeTab === 'market') {
      if (shouldShowBlackMarketIntro) {
        return (
          <BlackMarketIntroScreen onContinue={() => setBlackMarketIntroSeen(true)} />
        );
      }
      if (shouldShowBlackMarketUnlockedStory) {
        return (
          <BlackMarketUnlockedScreen
            onContinue={() => {
              setBlackMarketUnlockedStorySeen(true);
            }}
          />
        );
      }
      return <MarketScreen />;
    }
    if (activeTab === 'hideout') {
      const level = levelForXp(notorietyXp);
      if (!hideoutOpen(level, hideoutIntroSeen) || !hideoutIntroSeen) {
        return (
          <HideoutIntroScreen
            locked={!hideoutOpen(level, hideoutIntroSeen)}
            requiredLevel={HIDEOUT_LEVEL}
            xpToGo={Math.max(0, xpForLevel(HIDEOUT_LEVEL) - notorietyXp)}
            price={hideoutPrice()}
            availableGold={availableGold}
            onContinue={() => {
              const price = hideoutPrice();
              if (availableGold < price) return;
              if (price > 0) spendGold(price);
              setHideoutIntroSeen(true);
            }}
          />
        );
      }
      const waiting = crewIntroShownThisVisit
        ? null
        : nextCrewIntro(level, crewIntrosSeen, hiredCrewIds, id => CREW_STORIES[id] !== undefined);
      if (waiting) {
        return (
          <CrewIntroScreen
            member={waiting}
            story={CREW_STORIES[waiting.id]!}
            onContinue={() => {
              markCrewIntroSeen(waiting.id);
              setCrewIntroShownThisVisit(true);
            }}
          />
        );
      }
      return <HideoutScreen initialView={hideoutReturnView} onStartPractice={startPractice} />;
    }
    return renderHomeTab();
  };

  return (
    <PaperProvider>
      <SafeAreaProvider>
        <SafeAreaView style={[styles.safeArea, !isInHeist && styles.safeAreaWithTabBar]}>
          <View style={styles.appShell}>
          <View style={styles.topAppBar}>
            <View style={styles.currencyRow}>
              <View style={styles.goldWrap}>
                <Text style={styles.goldLabel}>Gold</Text>
                <Text style={styles.goldValue}>{availableGold.toLocaleString()}</Text>
              </View>
              <View style={styles.goldWrap}>
                <Text style={styles.goldLabel}>Obols</Text>
                <Text style={styles.goldValue}>{obolBalance.toLocaleString()}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.bagButton}
              onPress={() => setInventoryVisible(true)}
              activeOpacity={0.85}
            >
              <Text style={styles.bagIcon}>👜</Text>
              <Text style={styles.bagCount}>{totalInventoryCount}</Text>
            </TouchableOpacity>

            {practice && gameFlow !== 'practice-result' && (
              <TouchableOpacity style={styles.devBackButton} onPress={leavePractice} activeOpacity={0.85}>
                <Text style={styles.devBackButtonText}>Leave Practice</Text>
              </TouchableOpacity>
            )}

            {devLaunchAct && gameFlow !== 'home' && (
              <TouchableOpacity
                style={styles.devBackButton}
                onPress={handleReturnToDevelopmentFromAct}
                activeOpacity={0.85}
              >
                <Text style={styles.devBackButtonText}>Back to Dev</Text>
              </TouchableOpacity>
            )}
          </View>

          <PracticeContext.Provider value={practice !== null}>
            <TableLocationContext.Provider value={isActTable ? runConfigRef.current.locationId : null}>
              <View style={styles.contentArea}>{renderContent()}</View>
            </TableLocationContext.Provider>
          </PracticeContext.Provider>
          {!isInHeist && <View style={styles.tabBar}>
            <TouchableOpacity
              style={[styles.tabItem, activeTab === 'home' && styles.tabItemActive]}
              onPress={() => setActiveTab('home')}
            >
              <Text style={[styles.tabLabel, activeTab === 'home' && styles.tabLabelActive]}>
                Home
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabItem, activeTab === 'market' && styles.tabItemActive]}
              onPress={() => setActiveTab('market')}
            >
              <Text style={[styles.tabLabel, activeTab === 'market' && styles.tabLabelActive]}>
                Market
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabItem, activeTab === 'hideout' && styles.tabItemActive]}
              onPress={() => setActiveTab('hideout')}
            >
              <Text style={[styles.tabLabel, activeTab === 'hideout' && styles.tabLabelActive]}>
                Hideout
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabItem, activeTab === 'settings' && styles.tabItemActive]}
              onPress={() => {
                setSettingsScreen('main');
                setActiveTab('settings');
              }}
            >
              <Text
                style={[styles.tabLabel, activeTab === 'settings' && styles.tabLabelActive]}
              >
                Settings
              </Text>
            </TouchableOpacity>
          </View>}
        </View>

          <CrewSelectionModal
            visible={crewModalVisible}
            run={runConfigRef.current}
            onApply={handleCrewModalApply}
          />

          <PerkSelectionModal
            visible={perkModalConfig !== null}
            perks={perkModalConfig?.perks ?? []}
            onApply={handlePerkModalApply}
          />

          <Modal
            visible={inventoryVisible}
            transparent
            animationType="slide"
            onRequestClose={() => setInventoryVisible(false)}
          >
            <View style={styles.inventoryOverlay}>
              <Pressable
                style={styles.inventoryBackdrop}
                onPress={() => setInventoryVisible(false)}
              />
              <View style={styles.inventorySheet}>
                <View style={styles.inventoryHandle} />
                <Text style={styles.inventoryTitle}>Inventory</Text>
                <Text style={styles.inventorySubtitle}>
                  Items on hand for your next heist.
                </Text>

                {inventoryRows.length === 0 ? (
                  <View style={styles.emptyInventoryCard}>
                    <Text style={styles.emptyInventoryIcon}>🧳</Text>
                    <Text style={styles.emptyInventoryTitle}>No items yet</Text>
                    <Text style={styles.emptyInventoryText}>
                      Buy tools from the market and they will appear here.
                    </Text>
                  </View>
                ) : (
                  <ScrollView
                    style={styles.inventoryList}
                    contentContainerStyle={styles.inventoryListContent}
                    showsVerticalScrollIndicator={false}
                  >
                    {activeInventoryRows.length > 0 && (
                      <View style={styles.activeSection}>
                        <Text style={styles.activeSectionLabel}>Active</Text>
                        {activeInventoryRows.map(({ item, quantity }) => (
                          <View key={item.id} style={styles.inventoryItemCard}>
                            <View style={styles.inventoryItemHeader}>
                              <Text style={styles.inventoryItemIcon}>{item.icon}</Text>
                              <View style={styles.inventoryItemMain}>
                                <Text style={styles.inventoryItemTitle}>{item.title}</Text>
                                <Text style={styles.inventoryItemAct}>{item.act}</Text>
                              </View>
                              <Text style={styles.inventoryItemQuantity}>x{quantity}</Text>
                            </View>
                            <Text style={styles.inventoryItemEffect}>{item.effect}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                    {otherInventoryRows.map(({ item, quantity }) => (
                      <View key={item.id} style={styles.inventoryItemCard}>
                        <View style={styles.inventoryItemHeader}>
                          <Text style={styles.inventoryItemIcon}>{item.icon}</Text>
                          <View style={styles.inventoryItemMain}>
                            <Text style={styles.inventoryItemTitle}>{item.title}</Text>
                            <Text style={styles.inventoryItemAct}>{item.act}</Text>
                          </View>
                          <Text style={styles.inventoryItemQuantity}>x{quantity}</Text>
                        </View>
                        <Text style={styles.inventoryItemEffect}>{item.effect}</Text>
                      </View>
                    ))}
                  </ScrollView>
                )}
              </View>
            </View>
          </Modal>
        </SafeAreaView>
      </SafeAreaProvider>
    </PaperProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.bgPrimary,
  },
  safeAreaWithTabBar: {
    backgroundColor: theme.colors.bgPanel,
  },
  appShell: {
    flex: 1,
    backgroundColor: theme.colors.bgPrimary,
  },
  topAppBar: {
    minHeight: 62,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: theme.borderWidths.thin,
    borderBottomColor: theme.colors.borderLight,
    backgroundColor: theme.colors.bgDeep,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  currencyRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.spacing.xl,
  },
  goldWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.spacing.sm,
  },
  goldLabel: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.bold,
    textTransform: 'uppercase',
    letterSpacing: 1.1,
  },
  goldValue: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.xxl2,
    fontWeight: theme.fontWeights.black,
    fontVariant: ['tabular-nums'],
  },
  bagButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    borderRadius: theme.radii.xl,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderFaint,
    backgroundColor: theme.colors.bgOverlaySoft,
    paddingVertical: theme.spacing.seven,
    paddingHorizontal: theme.spacing.md,
  },
  bagIcon: {
    fontSize: theme.fontSizes.title,
  },
  bagCount: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.heavy,
    minWidth: 22,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  devBackButton: {
    borderRadius: theme.radii.r8,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderLight,
    backgroundColor: theme.colors.bgOverlaySoft,
    paddingVertical: theme.spacing.seven,
    paddingHorizontal: theme.spacing.md,
  },
  devBackButtonText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.heavy,
  },
  contentArea: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: theme.colors.bgPanel,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingTop: theme.spacing.sm,
    paddingBottom: 10,
    gap: theme.spacing.sm,
  },
  tabItem: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabItemActive: {
    backgroundColor: theme.colors.greenPrimary,
  },
  tabLabel: {
    color: 'rgba(255,255,255,0.62)',
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
  },
  tabLabelActive: {
    color: theme.colors.textPrimary,
    fontWeight: theme.fontWeights.black,
  },
  inventoryOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: theme.colors.overlayModal,
  },
  inventoryBackdrop: {
    flex: 1,
  },
  inventorySheet: {
    backgroundColor: theme.colors.bgPanel,
    borderTopLeftRadius: theme.radii.xxl,
    borderTopRightRadius: theme.radii.xxl,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderLight,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.twentyEight,
    paddingHorizontal: theme.spacing.xl,
    height: '65%',
  },
  inventoryHandle: {
    alignSelf: 'center',
    width: 44,
    height: 4,
    borderRadius: theme.radii.xs,
    backgroundColor: theme.colors.borderStrong,
    marginBottom: theme.spacing.lg,
  },
  inventoryTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.h1,
    fontWeight: theme.fontWeights.black,
    marginBottom: theme.spacing.two,
  },
  inventorySubtitle: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.m,
    marginBottom: theme.spacing.lg,
  },
  emptyInventoryCard: {
    marginTop: theme.spacing.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.bgOverlaySoft,
    paddingVertical: theme.spacing.xxl,
    paddingHorizontal: theme.spacing.xl,
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  emptyInventoryIcon: {
    fontSize: theme.fontSizes.hero2,
  },
  emptyInventoryTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.heavy,
  },
  emptyInventoryText: {
    color: theme.colors.textDim,
    fontSize: theme.fontSizes.m,
    textAlign: 'center',
    lineHeight: 19,
  },
  inventoryList: {
    flex: 1,
  },
  inventoryListContent: {
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  inventoryItemCard: {
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.bgOverlaySoft,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    gap: theme.spacing.seven,
  },
  inventoryItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  inventoryItemIcon: {
    fontSize: theme.fontSizes.xxl,
  },
  inventoryItemMain: {
    flex: 1,
    gap: theme.spacing.two,
  },
  inventoryItemTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.heavy,
  },
  inventoryItemAct: {
    color: theme.colors.textDim,
    fontSize: theme.fontSizes.sm,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  inventoryItemQuantity: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.black,
    fontVariant: ['tabular-nums'],
  },
  inventoryItemEffect: {
    color: theme.colors.text78,
    fontSize: theme.fontSizes.m,
    lineHeight: 19,
  },
  activeSection: {
    borderWidth: 1.5,
    borderColor: theme.colors.gold,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  activeSectionLabel: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
    textTransform: 'uppercase',
    letterSpacing: 1.1,
  },
});
