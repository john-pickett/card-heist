import { AccountSnapshot, goldIsIdle } from './idleGold';
import { bankrollStake } from '../utils/bankroll';
import { crewMembers } from '../data/crew';
import { buildRunConfig, getLocation, isLocationPlayable, LOCATIONS, mintRunConfig, openLocations } from '../data/locations';
import { MARKET_ITEMS, MARKET_TIER_IDS, NOTARY_OFFER_SLOTS } from '../data/marketItems';
import { isCrewAvailable, useCrewStore } from '../store/crewStore';
import { useHideoutStore } from '../store/hideoutStore';
import { bestOpenLocation } from '../utils/tips';
import { HIDEOUT_ROOMS } from '../data/hideoutRooms';
import { CardBackId, GearId, HideoutRoomId } from '../types/hideout';
import { cosmeticsForSale } from '../utils/trophyRules';
import { CREW_GEAR, getGear } from '../data/crewGear';
import { BENCH_PACK_SIZE, benchOpen, benchPackPrice, canBuyGear, crewShift, itemsUsed, nextRoomTier, roomOpen } from '../utils/hideoutRules';
import { useHistoryStore } from '../store/historyStore';
import { useInventoryStore } from '../store/inventoryStore';
import { useNotorietyStore } from '../store/notorietyStore';
import { useObolStore } from '../store/obolStore';
import { useSettingsStore } from '../store/settingsStore';
import { useMintStore } from '../store/mintStore';
import { useTipStore } from '../store/tipStore';
import { recentPayouts } from '../utils/tips';
import { CrewMemberId } from '../types/crew';
import { LocationId } from '../types/location';
import { SimClock } from './clock';
import { BUYOUT_OBOL_COST, RETRY_OBOL_COST } from '../utils/secondChance';
import { HeistResult, ObolPolicy, runHeist } from './heist';
import { SkillProfile } from './profiles';
import { deriveSeed, mulberry32 } from './rng';
import { computeHeistNotoriety, levelForXp } from '../utils/notoriety';
import { dist, Dist, rate } from './stats';
import { crewHiringOpen, crewMet, crewWorksIn, hideoutOpen, hideoutOwned, hideoutPrice } from '../utils/crewRules';
import { featureReleased } from '../constants/release';
import { blackMarketOpen, heistShopItems, marketTierOpen, notaryOffer, perkPrice } from '../utils/marketRules';
import { GameVariantId } from '../types/market';
import { ActVariants, MintJob, RunConfig } from '../types/location';
import { getJobModifier } from '../data/jobModifiers';
import { mintRerollPrice } from '../utils/mintJob';
import { FIXERS_CALL_PRICE, SCOUT_THE_JOB_PRICE } from '../constants/mintBalance';
import { MintJobValues, mintJobValue, mintJobValuesFrom, MintRerollPolicy } from './mintJobs';

function locationVariants(id: LocationId): GameVariantId[] {
  const { act1, act2, act3 } = getLocation(id).variantPool;
  return [...act1, ...act2, ...act3];
}

// How the shopper ranks the Notary's picks: roughly gold per heist from the roi runs, strongest first
export const DEFAULT_ITEM_PRIORITY = [
  'rat-bait',
  'bonus-cut',
  'paste-swap',
  'smoke-bomb',
  'code-book',
  'smudge-powder',
  'nitro',
  'fire-escape',
  'wild-card',
  'spare-pick',
  'all-in',
  'feather-touch',
  'head-start',
  'ex-machina',
  'fuzzy-math',
  'false-trail',
  'vip-lanyard',
  'bypass-loop',
  'second-draw',
  'penlight',
  'quick-fingers',
];

// Crew are hired once met on the Notoriety ladder; specialists come last.
// Velvet and Wheels only show information the bots don't use, so they are never hired here
export const DEFAULT_CREW_PRIORITY: CrewMemberId[] = ['bishop', 'tico', 'fingers', 'deadlock', 'jinx', 'knuckles', 'spider', 'morrow', 'magpie', 'whisper'];

function inventoryCounts(): Record<string, number> {
  return Object.fromEntries(useInventoryStore.getState().items.map(e => [e.itemId, e.quantity]));
}

export function resetAccount(inventory: Record<string, number> = {}, obols = 0): void {
  useInventoryStore.setState({
    items: Object.entries(inventory)
      .filter(([, q]) => q > 0)
      .map(([itemId, quantity]) => ({ itemId, quantity })),
  });
  useHistoryStore.setState({ records: [], lifetimeGold: 0, spentGold: 0, unlockedPremiumTiers: [] });
  useNotorietyStore.setState({ xp: 0, rewardedLevel: 1, backfilled: true, callingCardSeen: false, lastPageSeen: false, locationIntrosSeen: [] });
  useObolStore.getState().resetObols();
  useTipStore.getState().resetTips();
  useMintStore.getState().resetMint();
  useHideoutStore.getState().resetHideout();
  if (obols > 0) useObolStore.getState().grantObols(obols, 'story');
  useCrewStore.setState({
    unlockedIds: [],
    consecutiveHeists: {},
    restHeistsRemaining: {},
    lastHeistCrew: [],
    activeHeistCrew: [],
  });
  useSettingsStore.setState({
    blackMarketIntroSeen: false,
    hideoutIntroSeen: false,
    crewLetterSeen: false,
  });
}

// ─── Fresh mode ──────────────────────────────────────────────────────────────

export interface Loadout {
  crew: CrewMemberId[];
  inventory: Record<string, number>;
  gear?: GearId[];
  obols?: number;
  obolPolicy?: ObolPolicy;
}

export function runFresh(params: {
  profile: SkillProfile;
  runs: number;
  seed: number;
  clock: SimClock;
  loadout?: Loadout;
  locationId?: LocationId;
}): HeistResult[] {
  const { profile, runs, seed, clock, loadout = { crew: [], inventory: {} }, locationId } = params;
  const results: HeistResult[] = [];
  for (let i = 0; i < runs; i++) {
    resetAccount(loadout.inventory, loadout.obols);
    if (loadout.gear) useHideoutStore.setState({ ownedGear: loadout.gear });
    results.push(
      runHeist({ profile, crew: loadout.crew, seed: deriveSeed(seed, i), clock, locationId, obolPolicy: loadout.obolPolicy }),
    );
  }
  return results;
}

// ─── ROI mode ────────────────────────────────────────────────────────────────

export interface RoiEntry {
  id: string;
  kind: 'item' | 'crew' | 'gear' | 'obol';
  cost: number;
  useRate: number;
  goldDeltaPerHeist: number;
  winRateDelta: number;
  goldPerUse: number | null;
  netPerUse: number | null;
  paybackHeists: number | null;
}

export interface RoiReport {
  skill: string;
  runs: number;
  baselinePayout: number;
  baselineWinRate: number;
  entries: RoiEntry[];
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0);

export function runRoi(params: {
  profile: SkillProfile;
  runs: number;
  seed: number;
  clock: SimClock;
  locationId?: LocationId;
}): RoiReport {
  const { profile, runs, seed, clock, locationId } = params;
  const baseline = runFresh({ profile, runs, seed, clock, locationId });
  const basePayout = mean(baseline.map(r => r.payoutGold));
  const baseWin = rate(baseline.map(r => r.won));
  const entries: RoiEntry[] = [];

  const pool = locationVariants(locationId ?? 'bank');
  for (const item of MARKET_ITEMS) {
    const cost = perkPrice(item);
    if (cost === null) continue;
    if (!item.variants.some(v => pool.includes(v))) continue;
    const results = runFresh({ profile, runs, seed, clock, locationId, loadout: { crew: [], inventory: { [item.id]: 1 } } });
    const used = results.filter(r => r.perksSelected.includes(item.id));
    const useRate = used.length / runs;
    const delta = mean(results.map(r => r.payoutGold)) - basePayout;
    const goldPerUse = useRate > 0 ? delta / useRate : null;
    entries.push({
      id: item.id,
      kind: 'item',
      cost,
      useRate,
      goldDeltaPerHeist: delta,
      winRateDelta: rate(results.map(r => r.won)) - baseWin,
      goldPerUse,
      netPerUse: goldPerUse === null ? null : goldPerUse - cost,
      paybackHeists: null,
    });
  }

  const crewPayout: Partial<Record<CrewMemberId, { payout: number; win: number }>> = {};
  for (const member of crewMembers) {
    // At the Mint a specialist helps only on jobs that roll their game; the ROI averages over every job
    if (locationId !== 'mint' && !crewWorksIn(member, buildRunConfig(locationId ?? 'bank', () => 0))) continue;
    const results = runFresh({ profile, runs, seed, clock, locationId, loadout: { crew: [member.id], inventory: {} } });
    crewPayout[member.id] = { payout: mean(results.map(r => r.payoutGold)), win: rate(results.map(r => r.won)) };
    const delta = mean(results.map(r => r.payoutGold)) - basePayout;
    entries.push({
      id: member.id,
      kind: 'crew',
      cost: member.cost,
      useRate: 1,
      goldDeltaPerHeist: delta,
      winRateDelta: rate(results.map(r => r.won)) - baseWin,
      goldPerUse: delta,
      netPerUse: null,
      paybackHeists: delta > 0 ? member.cost / delta : null,
    });
  }

  // Gear is measured against its crew member working without it, on the same seeds
  for (const gear of CREW_GEAR) {
    const withoutGear = crewPayout[gear.crewId];
    if (!withoutGear) continue;
    const results = runFresh({ profile, runs, seed, clock, locationId, loadout: { crew: [gear.crewId], inventory: {}, gear: [gear.id] } });
    const delta = mean(results.map(r => r.payoutGold)) - withoutGear.payout;
    entries.push({
      id: gear.id,
      kind: 'gear',
      cost: gear.cost,
      useRate: 1,
      goldDeltaPerHeist: delta,
      winRateDelta: rate(results.map(r => r.won)) - withoutGear.win,
      goldPerUse: delta,
      netPerUse: null,
      paybackHeists: delta > 0 ? gear.cost / delta : null,
    });
  }

  // Gold per Obol: each heist starts with just enough Obols for one use of the option
  const obolOptions: { id: string; obols: number; policy: ObolPolicy }[] = [
    { id: 'slip-the-cuffs', obols: RETRY_OBOL_COST, policy: { retry: true, buyoutMinScore: null } },
    { id: 'pay-the-ferryman', obols: BUYOUT_OBOL_COST, policy: { retry: false, buyoutMinScore: 0 } },
  ];
  for (const option of obolOptions) {
    const results = runFresh({
      profile, runs, seed, clock, locationId,
      loadout: { crew: [], inventory: {}, obols: option.obols, obolPolicy: option.policy },
    });
    const spent = results.reduce((sum, r) => sum + r.secondChance.obolsSpent, 0);
    const delta = mean(results.map(r => r.payoutGold)) - basePayout;
    const useRate = results.filter(r => r.secondChance.obolsSpent > 0).length / runs;
    entries.push({
      id: option.id,
      kind: 'obol',
      cost: option.obols,
      useRate,
      goldDeltaPerHeist: delta,
      winRateDelta: rate(results.map(r => r.won)) - baseWin,
      goldPerUse: useRate > 0 ? delta / useRate : null,
      netPerUse: spent > 0 ? (delta * runs) / spent : null,
      paybackHeists: null,
    });
  }

  return { skill: profile.level, runs, baselinePayout: basePayout, baselineWinRate: baseWin, entries };
}

// ─── Progression mode ────────────────────────────────────────────────────────

export interface ShopPolicy {
  // Share of banked gold the shopper will spend on the Notary's picks before a heist
  consumableBudgetFraction: number;
  // Picks bought in this order; a pick not listed is never bought
  itemPriority: string[];
  crewPriority: CrewMemberId[];
  obolPolicy: ObolPolicy;
  // Climb to the best open location whose fee is at most this share of banked gold
  maxFeeShare: number;
  // Take a tip whenever its location's fee fits the same budget
  followTips: boolean;
  // Rework a poor Mint job; null keeps every job as rolled
  mintRerolls: MintRerollPolicy | null;
  // Hideout rooms built in this order, a tier whenever its price fits banked gold above the fee reserve
  roomPriority: HideoutRoomId[];
  // Armory gear bought in this order once the Armory is built, under the same fee reserve; counted as hideout spend
  gearPriority: GearId[];
  // Once no room tier or gear piece is left to buy, buy Trophy Room cosmetics cheapest first under the same reserve
  buyCosmetics: boolean;
  // Bankroll a job when this share of the last BANKROLL_WINDOW heists were won and the stake fits the fee budget; null never does
  bankrollWinRate: number | null;
}

// Retry whenever possible; save up for buyouts on big hauls
export const DEFAULT_OBOL_POLICY: ObolPolicy = { retry: true, buyoutMinScore: 2_000 };

export const DEFAULT_SHOP_POLICY: ShopPolicy = {
  consumableBudgetFraction: 0.25,
  itemPriority: DEFAULT_ITEM_PRIORITY,
  crewPriority: DEFAULT_CREW_PRIORITY,
  obolPolicy: DEFAULT_OBOL_POLICY,
  maxFeeShare: 0.25,
  followTips: true,
  mintRerolls: { rerollBelow: -800, maxPrice: 1_000 },
  roomPriority: ['workshop', 'planning-room', 'bunk-room', 'armory'],
  gearPriority: ['signet-ring', 'gold-watch', 'field-notebook', 'pocket-mirror', 'velvet-tray', 'grappling-line', 'sleight-glove', 'lucky-coin', 'second-ear', 'scanner-radio', 'tension-wrench', 'marked-deck'],
  buyCosmetics: true,
  bankrollWinRate: 0.8,
};

const BANKROLL_WINDOW = 10;
export const IDLE_TARGET_HEISTS = 100;

export type Milestone = 'marketEntry' | 'tier1' | 'tier2' | 'hideout' | 'firstCrew' | 'allCrew' | 'allRooms';
export const MILESTONES: Milestone[] = ['marketEntry', 'tier1', 'tier2', 'hideout', 'firstCrew', 'allCrew', 'allRooms'];

export interface CampaignResult {
  payouts: number[];
  wins: boolean[];
  lifetimeGold: number[];
  bankedGold: number[];
  milestones: Record<Milestone, number | null>;
  spend: { consumables: number; crew: number; locationFees: number; mintRerolls: number; hideout: number; cosmetics: number };
  mint: { jobs: number; rerolls: number; fixerCalls: number; scouts: number };
  itemsBought: Record<string, number>;
  // Perks the Notary offered at Gear Up, and how many the shopper bought
  offers: { shown: number; bought: number };
  heistsByLocation: Partial<Record<LocationId, number>>;
  xp: number[];
  levels: number[];
  obolsEarned: number[];
  secondChance: { losses: number; covered: number; retries: number; retryEscapes: number; buyouts: number; obolsSpent: number };
  tips: { offered: number; taken: number; paid: number; gold: number };
  // Bankrolled jobs: count, wins, gold staked, and the extra cut paid on wins
  bankroll: { jobs: number; wins: number; staked: number; bonusGold: number };
  // Per heist, after shopping: was banked gold more than IDLE_GOLD_FACTOR × the cheapest thing left to buy
  idle: boolean[];
  // The same, counting only crew, room tiers and gear as things left to buy
  idleCore: boolean[];
}

// Notoriety levels that unlock a location, e.g. { level: 5, label: 'L5 jewelry' }
export const UNLOCK_LEVELS = LOCATIONS.filter(l => l.notorietyLevel > 1).map(l => ({
  level: l.notorietyLevel,
  label: `L${l.notorietyLevel} ${l.id}`,
}));

const availableGold = () => {
  const h = useHistoryStore.getState();
  return h.lifetimeGold - h.spentGold;
};

function spend(amount: number): void {
  useHistoryStore.getState().spendGold(amount);
}

function shop(policy: ShopPolicy, campaign: CampaignResult, heistIndex: number): void {
  const hit = (m: Milestone) => {
    if (campaign.milestones[m] === null) campaign.milestones[m] = heistIndex;
  };
  const level = levelForXp(useNotorietyStore.getState().xp);
  const marketOpen = blackMarketOpen(level);
  if (marketOpen) hit('marketEntry');
  for (const id of MARKET_TIER_IDS) {
    if (marketTierOpen(id, level)) hit(id);
  }

  const settings = useSettingsStore.getState();
  if (!settings.hideoutIntroSeen && hideoutOpen(level) && availableGold() >= hideoutPrice()) {
    const price = hideoutPrice();
    if (price > 0) {
      spend(price);
      campaign.spend.hideout += price;
    }
    settings.setHideoutIntroSeen(true);
  }
  const owned = hideoutOwned(useSettingsStore.getState().hideoutIntroSeen);
  if (owned) hit('hideout');

  if (crewHiringOpen(level)) {
    for (const id of policy.crewPriority) {
      const crew = useCrewStore.getState();
      if (crew.unlockedIds.includes(id)) continue;
      const member = crewMembers.find(m => m.id === id)!;
      if (!crewMet(member, level, owned)) continue;
      const cost = member.cost;
      if (availableGold() < cost) break;
      spend(cost);
      campaign.spend.crew += cost;
      crew.purchaseCrew(id);
      hit('firstCrew');
      if (policy.crewPriority.every(c => useCrewStore.getState().unlockedIds.includes(c))) hit('allCrew');
    }
  }

  if (owned) {
    // Keep enough to still afford the best open location under maxFeeShare, so rooms never stall the climb
    const reserve = getLocation(bestOpenLocation(level, owned)).entryFee / policy.maxFeeShare;
    for (const id of policy.roomPriority) {
      const hideout = useHideoutStore.getState();
      const tier = nextRoomTier(hideout.roomTiers, id);
      if (!tier || !roomOpen(id, level) || availableGold() - tier.cost < reserve) continue;
      hideout.buyRoomTier(id, level);
      campaign.spend.hideout += tier.cost;
    }
    for (const id of policy.gearPriority) {
      const hideout = useHideoutStore.getState();
      const cost = getGear(id).cost;
      const buyable = canBuyGear({ tiers: hideout.roomTiers, ownedGear: hideout.ownedGear, hiredCrew: useCrewStore.getState().unlockedIds, id });
      if (!buyable || availableGold() - cost < reserve) continue;
      hideout.buyGear(id, useCrewStore.getState().unlockedIds);
      campaign.spend.hideout += cost;
    }
    const { roomTiers: tiers, ownedGear } = useHideoutStore.getState();
    const roomsDone = HIDEOUT_ROOMS.every(r => nextRoomTier(tiers, r.id) === null);
    if (roomsDone) hit('allRooms');
    const hiredCrew = useCrewStore.getState().unlockedIds;
    const gearDone = policy.gearPriority.every(id => !canBuyGear({ tiers, ownedGear, hiredCrew, id }));
    if (policy.buyCosmetics && roomsDone && gearDone) {
      buyCosmetics(campaign, reserve);
    }
  }
}

// Gear Up: the Notary offers a few perks for tonight's games; buy the ones the policy ranks, within budget
function buyNotaryOffer(policy: ShopPolicy, campaign: CampaignResult, run: ActVariants, random: () => number): void {
  const level = levelForXp(useNotorietyStore.getState().xp);
  const packed = useInventoryStore.getState().items.filter(e => e.quantity > 0).map(e => e.itemId);
  const offer = notaryOffer(heistShopItems(MARKET_ITEMS, run, level), packed, NOTARY_OFFER_SLOTS, random);
  campaign.offers.shown += offer.length;
  const bench = benchOpen(useHideoutStore.getState().roomTiers);
  let budget = Math.floor(availableGold() * policy.consumableBudgetFraction);
  const ranked = [...offer]
    .filter(item => policy.itemPriority.includes(item.id))
    .sort((a, b) => policy.itemPriority.indexOf(a.id) - policy.itemPriority.indexOf(b.id));
  for (const item of ranked) {
    const cost = perkPrice(item);
    if (cost === null) continue;
    // The Bench counts as its discount only: buying in packs would change how the bot stocks up, not what the room is worth
    const paid = bench ? Math.round(benchPackPrice(cost) / BENCH_PACK_SIZE) : cost;
    if (paid > budget) continue;
    spend(paid);
    budget -= paid;
    campaign.offers.bought++;
    campaign.spend.consumables += paid;
    campaign.itemsBought[item.id] = (campaign.itemsBought[item.id] ?? 0) + 1;
    useInventoryStore.getState().addItem(item.id);
  }
}

function buyCosmetics(campaign: CampaignResult, reserve: number): void {
  const hideout = useHideoutStore.getState();
  const offers = cosmeticsForSale({ trophies: hideout.trophies, cardBacks: hideout.cardBacks, records: useHistoryStore.getState().records });
  for (const offer of offers) {
    if (availableGold() - offer.cost < reserve) break;
    const bought = offer.kind === 'trophy'
      ? useHideoutStore.getState().buyTrophy(offer.id as LocationId)
      : useHideoutStore.getState().buyCardBack(offer.id as CardBackId);
    if (bought) campaign.spend.cosmetics += offer.cost;
  }
}

function accountSnapshot(): AccountSnapshot {
  const hideout = useHideoutStore.getState();
  const level = levelForXp(useNotorietyStore.getState().xp);
  return {
    level,
    bankedGold: availableGold(),
    hideoutOwned: hideoutOwned(useSettingsStore.getState().hideoutIntroSeen),
    hiredCrew: useCrewStore.getState().unlockedIds,
    roomTiers: hideout.roomTiers,
    ownedGear: hideout.ownedGear,
    trophies: hideout.trophies,
    cardBacks: hideout.cardBacks,
    records: useHistoryStore.getState().records,
  };
}

// The stake to put up tonight, or 0: only on a hot streak, and only when fee and stake fit the fee budget
function chooseBankroll(policy: ShopPolicy, campaign: CampaignResult, fee: number): number {
  if (!featureReleased('bankroll') || policy.bankrollWinRate === null || campaign.wins.length < BANKROLL_WINDOW) return 0;
  const recent = campaign.wins.slice(-BANKROLL_WINDOW);
  if (recent.filter(Boolean).length / BANKROLL_WINDOW < policy.bankrollWinRate) return 0;
  const stake = bankrollStake(recentPayouts(useHistoryStore.getState().records));
  // The fee is already paid, so the budget is measured against gold before it
  return fee + stake <= (availableGold() + fee) * policy.maxFeeShare ? stake : 0;
}

export function pickLocation(policy: ShopPolicy): LocationId {
  const level = levelForXp(useNotorietyStore.getState().xp);
  const budget = availableGold() * policy.maxFeeShare;
  const { tip } = useTipStore.getState();
  if (policy.followTips && tip && getLocation(tip.locationId).entryFee <= budget) return tip.locationId;
  const affordable = openLocations(level, hideoutOwned(useSettingsStore.getState().hideoutIntroSeen)).filter(id => getLocation(id).entryFee <= budget);
  return affordable.reduce((best, id) =>
    getLocation(id).notorietyLevel > getLocation(best).notorietyLevel ? id : best, 'bank' as LocationId);
}

function pickCrew(policy: ShopPolicy, run: RunConfig): CrewMemberId[] {
  const { unlockedIds, consecutiveHeists, restHeistsRemaining } = useCrewStore.getState();
  const shift = crewShift(useHideoutStore.getState().roomTiers);
  const worksHere = (id: CrewMemberId) => crewWorksIn(crewMembers.find(m => m.id === id)!, run);
  // Specialists first wherever they work
  const order = [...policy.crewPriority].sort((a, b) => Number(!!crewMembers.find(m => m.id === b)!.locationId) - Number(!!crewMembers.find(m => m.id === a)!.locationId));
  return order
    .filter(id => worksHere(id) && isCrewAvailable(id, unlockedIds, consecutiveHeists, restHeistsRemaining, shift))
    .slice(0, shift.maxCrew);
}

const MINT_VALUE_RUNS = 3000;
const MINT_VALUE_SEED = 0x4d494e54;
const mintValueCache = new Map<string, MintJobValues>();

// The bot's own average for each game and modifier at the Mint, from fresh heists
export function mintJobValuesFor(profile: SkillProfile, clock: SimClock): MintJobValues {
  const cached = mintValueCache.get(profile.level);
  if (cached) return cached;
  const values = mintJobValuesFrom(
    runFresh({ profile, runs: MINT_VALUE_RUNS, seed: MINT_VALUE_SEED, clock, locationId: 'mint' }),
  );
  mintValueCache.set(profile.level, values);
  return values;
}

// Rework tonight's job while it looks poor and a reroll is affordable, keeping the fee in hand
export interface MintJobTaken {
  job: MintJob;
  rerollGold: number;
  rerolls: number;
  fixerCalls: number;
  scouts: number;
}

// Rework tonight's job while it looks poor: Fixer's Call first, then Scout the Job on the weakest act,
// then paid rerolls while affordable, keeping the fee in hand
export function takeMintJob(
  policy: MintRerollPolicy | null,
  values: MintJobValues | null,
  fee: number,
  random: () => number,
): MintJobTaken {
  const store = useMintStore.getState;
  const counts = { rerolls: 0, fixerCalls: 0, scouts: 0 };
  store().ensureJob(random);
  if (policy && values) {
    const affords = (price: number) => price <= policy.maxPrice && availableGold() - fee >= price;
    while (mintJobValue(store().job!, values) < policy.rerollBelow) {
      if (policy.fixer !== false && affords(FIXERS_CALL_PRICE) && store().callFixer(random)) {
        counts.fixerCalls++;
        continue;
      }
      if (policy.scout !== false && affords(SCOUT_THE_JOB_PRICE) && store().scoutAct(weakestAct(store().job!, values), random)) {
        counts.scouts++;
        continue;
      }
      const price = mintRerollPrice(store().rerolls);
      if (price > policy.maxPrice || availableGold() - fee < price) break;
      if (!store().rerollJob(random)) break;
      counts.rerolls++;
    }
  }
  return { ...store().takeJob(random), ...counts };
}

function weakestAct(job: MintJob, values: MintJobValues): keyof ActVariants {
  const acts: (keyof ActVariants)[] = ['act1', 'act2', 'act3'];
  const worth = (act: keyof ActVariants) => {
    const game = job[act];
    const heat = getJobModifier(job.modifier).variant === game ? (values.modifiers[job.modifier] ?? 0) : 0;
    return (values.games[game] ?? 0) + heat;
  };
  return acts.reduce((worst, act) => (worth(act) < worth(worst) ? act : worst));
}

export function runCampaign(params: {
  profile: SkillProfile;
  heists: number;
  seed: number;
  clock: SimClock;
  policy?: ShopPolicy;
  locationId?: LocationId;
}): CampaignResult {
  const { profile, heists, seed, clock, policy = DEFAULT_SHOP_POLICY, locationId } = params;
  // Measured before the account is set up, since it plays fresh heists of its own
  const mintValues = policy.mintRerolls && isLocationPlayable('mint') ? mintJobValuesFor(profile, clock) : null;
  resetAccount();
  const campaign: CampaignResult = {
    payouts: [],
    wins: [],
    lifetimeGold: [],
    bankedGold: [],
    milestones: { marketEntry: null, tier1: null, tier2: null, hideout: null, firstCrew: null, allCrew: null, allRooms: null },
    spend: { consumables: 0, crew: 0, locationFees: 0, mintRerolls: 0, hideout: 0, cosmetics: 0 },
    mint: { jobs: 0, rerolls: 0, fixerCalls: 0, scouts: 0 },
    itemsBought: {},
    offers: { shown: 0, bought: 0 },
    heistsByLocation: {},
    xp: [],
    levels: [],
    obolsEarned: [],
    secondChance: { losses: 0, covered: 0, retries: 0, retryEscapes: 0, buyouts: 0, obolsSpent: 0 },
    tips: { offered: 0, taken: 0, paid: 0, gold: 0 },
    bankroll: { jobs: 0, wins: 0, staked: 0, bonusGold: 0 },
    idle: [],
    idleCore: [],
  };

  for (let h = 0; h < heists; h++) {
    shop(policy, campaign, h + 1);
    const account = accountSnapshot();
    campaign.idle.push(goldIsIdle(account));
    campaign.idleCore.push(goldIsIdle(account, false));
    const heistLocation = locationId ?? pickLocation(policy);
    const fee = getLocation(heistLocation).entryFee;
    // Own RNG stream so Mint jobs never shift the heist seeds
    const mint = heistLocation === 'mint'
      ? takeMintJob(policy.mintRerolls, mintValues, fee, mulberry32(deriveSeed(seed, 200_000 + h)))
      : null;
    if (mint) {
      campaign.mint.jobs++;
      campaign.mint.rerolls += mint.rerolls;
      campaign.mint.fixerCalls += mint.fixerCalls;
      campaign.mint.scouts += mint.scouts;
      campaign.spend.mintRerolls += mint.rerollGold;
    }
    if (fee > 0) {
      spend(fee);
      campaign.spend.locationFees += fee;
    }
    const stake = chooseBankroll(policy, campaign, fee);
    if (stake > 0) {
      spend(stake);
      campaign.bankroll.jobs++;
      campaign.bankroll.staked += stake;
    }
    campaign.heistsByLocation[heistLocation] = (campaign.heistsByLocation[heistLocation] ?? 0) + 1;
    const run = mint ? mintRunConfig(mint.job) : buildRunConfig(heistLocation, () => 0);
    // Own RNG stream so the Notary's picks never shift the heist seeds
    buyNotaryOffer(policy, campaign, run, mulberry32(deriveSeed(seed, 300_000 + h)));
    const { tip } = useTipStore.getState();
    if (tip?.locationId === heistLocation) campaign.tips.taken++;
    const inventoryBefore = inventoryCounts();
    const result = runHeist({
      profile, crew: pickCrew(policy, run), seed: deriveSeed(seed, h), clock, locationId: heistLocation, obolPolicy: policy.obolPolicy, tip,
      ...(mint ? { job: mint.job, rerollGold: mint.rerollGold } : {}),
      ...(stake > 0 ? { bankroll: stake } : {}),
    });
    if (stake > 0 && result.won) {
      campaign.bankroll.wins++;
      campaign.bankroll.bonusGold += result.payoutGold - result.haul;
    }
    if (result.tipGold > 0) {
      campaign.tips.paid++;
      campaign.tips.gold += result.tipGold;
    }
    const sc = campaign.secondChance;
    if (!result.act3.won) sc.losses++;
    if (result.secondChance.retried) sc.retries++;
    if (result.retryAct3?.won) sc.retryEscapes++;
    if (result.secondChance.boughtOut) sc.buyouts++;
    sc.obolsSpent += result.secondChance.obolsSpent;
    if (result.secondChance.obolsSpent > 0) sc.covered++;
    useHistoryStore.getState().recordHeist(result.record);
    useCrewStore.getState().recordHeistEnd();
    // Own RNG stream so Workshop drops never shift the heist seeds
    useHideoutStore.getState().afterHeist({
      notorietyLevel: levelForXp(useNotorietyStore.getState().xp),
      won: result.won,
      usedItems: itemsUsed(inventoryBefore, inventoryCounts()),
      random: mulberry32(deriveSeed(seed, 300_000 + h)),
    });
    const xpGain = computeHeistNotoriety(result.record).total;
    useNotorietyStore.getState().awardXp(xpGain);
    campaign.xp.push(xpGain);
    campaign.levels.push(levelForXp(useNotorietyStore.getState().xp));
    // Own RNG stream so tips never shift the heist seeds
    useTipStore.getState().afterHeist(
      levelForXp(useNotorietyStore.getState().xp),
      hideoutOwned(useSettingsStore.getState().hideoutIntroSeen),
      recentPayouts(useHistoryStore.getState().records),
      mulberry32(deriveSeed(seed, 100_000 + h)),
    );
    if (useTipStore.getState().tip) campaign.tips.offered++;
    campaign.obolsEarned.push(useObolStore.getState().earnedTotal);
    campaign.payouts.push(result.payoutGold + result.tipGold);
    campaign.wins.push(result.won);
    campaign.lifetimeGold.push(useHistoryStore.getState().lifetimeGold);
    campaign.bankedGold.push(availableGold());
  }
  return campaign;
}

export interface ProgressionSummary {
  skill: string;
  campaigns: number;
  heistsPerCampaign: number;
  milestones: Record<Milestone, { reachedRate: number; heist: Dist | null }>;
  payoutByPhase: { heists: string; payout: Dist; winRate: number; idleRate: number; idleCoreRate: number }[];
  // Share of heists with idle gold: all of them, and the first IDLE_TARGET_HEISTS (the design target is under 30% there for average players)
  idleGold: { share: number; shareToTarget: number; coreShare: number; coreShareToTarget: number };
  lifetimeGoldAt: Record<string, Dist>;
  xpPerHeist: Dist;
  secondChance: {
    lossesCovered: number;
    retryEscapeRate: number;
    buyoutsPer100: number;
    obolsSpentPerCampaign: number;
  };
  notorietyUnlocks: { label: string; reachedRate: number; heist: Dist | null }[];
  levelAt: Record<string, Dist>;
  obolsEarnedAt: Record<string, Dist>;
  spendShare: { consumables: number; crew: number; locationFees: number; mintRerolls: number; hideout: number; cosmetics: number };
  mint: { jobsPerCampaign: number; rerollsPerJob: number; rerollGoldPerCampaign: number };
  heistShareByLocation: Partial<Record<LocationId, number>>;
  tips: { offeredPer100: number; takenRate: number; paidRate: number; goldPerCampaign: number };
  // Net gold per job = extra cut on wins minus the stake (heat's cost to the haul is not separated out here; see scripts/sim/bankroll.ts)
  bankroll: { jobsPer100: number; winRate: number; stakePerJob: number; bonusPerJob: number };
  itemsBoughtPerCampaign: Record<string, number>;
}

function phaseRanges(heists: number): [number, number][] {
  const edges = [0, 10, 25, 50, 100, 200, 500].filter(e => e < heists);
  return edges.map((start, i) => [start, i + 1 < edges.length ? edges[i + 1] : heists]);
}

export function summarizeProgression(skill: string, heists: number, campaigns: CampaignResult[]): ProgressionSummary {
  const milestones = {} as ProgressionSummary['milestones'];
  for (const m of MILESTONES) {
    const reached = campaigns.map(c => c.milestones[m]).filter((v): v is number => v !== null);
    milestones[m] = { reachedRate: reached.length / campaigns.length, heist: reached.length ? dist(reached) : null };
  }

  const payoutByPhase = phaseRanges(heists).map(([start, end]) => {
    const payouts = campaigns.flatMap(c => c.payouts.slice(start, end));
    const wins = campaigns.flatMap(c => c.wins.slice(start, end));
    const idle = campaigns.flatMap(c => c.idle.slice(start, end));
    const idleCore = campaigns.flatMap(c => c.idleCore.slice(start, end));
    return { heists: `${start + 1}-${end}`, payout: dist(payouts), winRate: rate(wins), idleRate: rate(idle), idleCoreRate: rate(idleCore) };
  });

  const lifetimeGoldAt: Record<string, Dist> = {};
  const levelAt: Record<string, Dist> = {};
  const obolsEarnedAt: Record<string, Dist> = {};
  for (const checkpoint of [10, 25, 50, 100, 200, 500]) {
    if (checkpoint > heists) continue;
    lifetimeGoldAt[String(checkpoint)] = dist(campaigns.map(c => c.lifetimeGold[checkpoint - 1]));
    levelAt[String(checkpoint)] = dist(campaigns.map(c => c.levels[checkpoint - 1]));
    obolsEarnedAt[String(checkpoint)] = dist(campaigns.map(c => c.obolsEarned[checkpoint - 1]));
  }

  const notorietyUnlocks = UNLOCK_LEVELS.map(({ level, label }) => {
    const reached = campaigns
      .map(c => c.levels.findIndex(l => l >= level))
      .filter(i => i >= 0)
      .map(i => i + 1);
    return { label, reachedRate: reached.length / campaigns.length, heist: reached.length ? dist(reached) : null };
  });

  const totals = { consumables: 0, crew: 0, locationFees: 0, mintRerolls: 0, hideout: 0, cosmetics: 0 };
  for (const c of campaigns) {
    totals.consumables += c.spend.consumables;
    totals.crew += c.spend.crew;
    totals.locationFees += c.spend.locationFees;
    totals.mintRerolls += c.spend.mintRerolls;
    totals.hideout += c.spend.hideout;
    totals.cosmetics += c.spend.cosmetics;
  }
  const spentAll = totals.consumables + totals.crew + totals.locationFees + totals.mintRerolls + totals.hideout + totals.cosmetics || 1;
  const spendShare = {
    consumables: totals.consumables / spentAll,
    crew: totals.crew / spentAll,
    locationFees: totals.locationFees / spentAll,
    mintRerolls: totals.mintRerolls / spentAll,
    hideout: totals.hideout / spentAll,
    cosmetics: totals.cosmetics / spentAll,
  };
  const mintJobs = campaigns.reduce((s, c) => s + c.mint.jobs, 0);
  const mint = {
    jobsPerCampaign: mintJobs / campaigns.length,
    rerollsPerJob: mintJobs ? campaigns.reduce((s, c) => s + c.mint.rerolls, 0) / mintJobs : 0,
    rerollGoldPerCampaign: totals.mintRerolls / campaigns.length,
  };

  const itemsBoughtPerCampaign: Record<string, number> = {};
  for (const c of campaigns) {
    for (const [id, q] of Object.entries(c.itemsBought)) {
      itemsBoughtPerCampaign[id] = (itemsBoughtPerCampaign[id] ?? 0) + q / campaigns.length;
    }
  }

  return {
    skill,
    campaigns: campaigns.length,
    heistsPerCampaign: heists,
    milestones,
    payoutByPhase,
    idleGold: {
      share: rate(campaigns.flatMap(c => c.idle)),
      shareToTarget: rate(campaigns.flatMap(c => c.idle.slice(0, IDLE_TARGET_HEISTS))),
      coreShare: rate(campaigns.flatMap(c => c.idleCore)),
      coreShareToTarget: rate(campaigns.flatMap(c => c.idleCore.slice(0, IDLE_TARGET_HEISTS))),
    },
    lifetimeGoldAt,
    xpPerHeist: dist(campaigns.flatMap(c => c.xp)),
    secondChance: (() => {
      const sum = (f: (c: CampaignResult) => number) => campaigns.reduce((s, c) => s + f(c), 0);
      const losses = sum(c => c.secondChance.losses);
      const retries = sum(c => c.secondChance.retries);
      const buyouts = sum(c => c.secondChance.buyouts);
      return {
        lossesCovered: losses > 0 ? sum(c => c.secondChance.covered) / losses : 0,
        retryEscapeRate: retries > 0 ? sum(c => c.secondChance.retryEscapes) / retries : 0,
        buyoutsPer100: (buyouts / (campaigns.length * heists)) * 100,
        obolsSpentPerCampaign: sum(c => c.secondChance.obolsSpent) / campaigns.length,
      };
    })(),
    notorietyUnlocks,
    levelAt,
    obolsEarnedAt,
    spendShare,
    mint,
    heistShareByLocation: (() => {
      const share: Partial<Record<LocationId, number>> = {};
      for (const c of campaigns) {
        for (const [id, n] of Object.entries(c.heistsByLocation) as [LocationId, number][]) {
          share[id] = (share[id] ?? 0) + n / (campaigns.length * heists);
        }
      }
      return share;
    })(),
    tips: (() => {
      const sum = (f: (c: CampaignResult) => number) => campaigns.reduce((s, c) => s + f(c), 0);
      const offered = sum(c => c.tips.offered);
      const taken = sum(c => c.tips.taken);
      return {
        offeredPer100: (offered / (campaigns.length * heists)) * 100,
        takenRate: offered ? taken / offered : 0,
        paidRate: taken ? sum(c => c.tips.paid) / taken : 0,
        goldPerCampaign: sum(c => c.tips.gold) / campaigns.length,
      };
    })(),
    bankroll: (() => {
      const sum = (f: (c: CampaignResult) => number) => campaigns.reduce((s, c) => s + f(c), 0);
      const jobs = sum(c => c.bankroll.jobs);
      return {
        jobsPer100: (jobs / (campaigns.length * heists)) * 100,
        winRate: jobs ? sum(c => c.bankroll.wins) / jobs : 0,
        stakePerJob: jobs ? sum(c => c.bankroll.staked) / jobs : 0,
        bonusPerJob: jobs ? sum(c => c.bankroll.bonusGold) / jobs : 0,
      };
    })(),
    itemsBoughtPerCampaign,
  };
}

