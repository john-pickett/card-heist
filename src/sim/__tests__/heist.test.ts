import { useSettingsStore } from '../../store/settingsStore';
import { useInventoryStore } from '../../store/inventoryStore';
import { installSimClock, SimClock } from '../clock';
import { runHeist } from '../heist';
import { DEFAULT_SHOP_POLICY, pickLocation, resetAccount, runCampaign, runFresh, runRoi } from '../modes';
import { useHistoryStore } from '../../store/historyStore';
import { SKILL_PROFILES } from '../profiles';
import { mulberry32 } from '../rng';
import { computeHeistPayout } from '../../utils/heistPayout';
import { levelForXp, rewardsForLevels } from '../../utils/notoriety';
import { BUYOUT_OBOL_COST, RETRY_OBOL_COST } from '../../utils/secondChance';
import { useNotorietyStore } from '../../store/notorietyStore';
import { useObolStore } from '../../store/obolStore';
import { useTipStore } from '../../store/tipStore';
import { useEscapeStore } from '../../store/escapeStore';

let clock: SimClock;

beforeEach(() => {
  clock = installSimClock();
  resetAccount();
});

afterEach(() => {
  clock.restore();
});

const mean = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;

// Valuing the Mint plays thousands of heists; these campaigns never reach it
const NO_MINT_REROLLS = { ...DEFAULT_SHOP_POLICY, mintRerolls: null };

describe('rng', () => {
  test('mulberry32 is deterministic per seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe('runHeist', () => {
  test('payout matches the shared payout util and the record', () => {
    const r = runHeist({ profile: SKILL_PROFILES.average, crew: [], seed: 5, clock });
    expect(r.totalScore).toBe(r.act1.gold + r.act2.gold);
    expect(r.haul).toBe(r.totalScore);
    expect(r.payoutGold).toBe(computeHeistPayout({ totalScore: r.haul, won: r.won, jinxActive: false }).payoutGold);
    expect(r.record.totalGold).toBe(r.payoutGold);
  });

  test('same seed gives the same heist', () => {
    const a = runHeist({ profile: SKILL_PROFILES.novice, crew: [], seed: 99, clock });
    resetAccount();
    const b = runHeist({ profile: SKILL_PROFILES.novice, crew: [], seed: 99, clock });
    expect(b.payoutGold).toBe(a.payoutGold);
    expect(b.act2.vaults).toEqual(a.act2.vaults);
    expect(b.act1.elapsedMs).toBe(a.act1.elapsedMs);
  });

  test('defaults to the Bank and tags the record with its run', () => {
    const r = runHeist({ profile: SKILL_PROFILES.average, crew: [], seed: 5, clock });
    expect(r.run).toEqual({ locationId: 'bank', act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape' });
    expect(r.record.locationId).toBe('bank');
    expect(r.record.variants).toEqual({ act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape' });
    expect(r.record.act1.variant).toBe('sneak-in');
    expect(r.record.act2.variant).toBe('crack-the-vaults');
    expect(r.record.act3?.variant).toBe('escape');
  });

  test('at the Mint it plays the job it is given and records the reroll gold', () => {
    const job = { act1: 'showroom', act2: 'tumblers', act3: 'sewer-tunnels', modifier: 'flooded-tunnel' } as const;
    const r = runHeist({ profile: SKILL_PROFILES.average, crew: [], seed: 5, clock, locationId: 'mint', job, rerollGold: 1_500 });
    expect(r.run).toEqual({
      locationId: 'mint', act1: 'showroom', act2: 'tumblers', act3: 'sewer-tunnels', modifiers: ['flooded-tunnel'],
    });
    expect(r.record.rerollGold).toBe(1_500);
    expect(runHeist({ profile: SKILL_PROFILES.average, crew: [], seed: 5, clock, locationId: 'mint', job }).record.rerollGold)
      .toBeUndefined();
  });

  test('explicit bank location plays the same heist as the default', () => {
    const a = runHeist({ profile: SKILL_PROFILES.average, crew: [], seed: 8, clock });
    resetAccount();
    const b = runHeist({ profile: SKILL_PROFILES.average, crew: [], seed: 8, clock, locationId: 'bank' });
    expect(b.payoutGold).toBe(a.payoutGold);
  });

  test('a Casino heist plays all three Casino games and records them', () => {
    const r = runHeist({ profile: SKILL_PROFILES.expert, crew: [], seed: 3, clock, locationId: 'casino' });
    expect(r.record.variants).toEqual({ act1: 'disguise', act2: 'tumblers', act3: 'the-chase' });
    expect(r.record.act1.variant).toBe('disguise');
    expect(r.record.act2.variant).toBe('tumblers');
    expect(r.record.act3?.variant).toBe('the-chase');
    expect(r.haul).toBe(Math.round(r.totalScore * 2.75));
  });

  test('Casino bots pick the lanyard line and every packed Casino perk goes to work', () => {
    const perks = ['vip-lanyard', 'feather-touch', 'spare-pick', 'head-start', 'nitro'];
    resetAccount(Object.fromEntries(perks.map(id => [id, 1])));
    const r = runHeist({ profile: SKILL_PROFILES.expert, crew: [], seed: 1, clock, locationId: 'casino' });
    expect(r.record.act1.variant).toBe('disguise');
    expect([...r.perksSelected].sort()).toEqual([...perks].sort());
    expect(useInventoryStore.getState().items).toEqual([]);
  });

  test('a Museum heist plays all three Museum games and records them', () => {
    const r = runHeist({ profile: SKILL_PROFILES.expert, crew: ['bishop', 'professor'], seed: 4, clock, locationId: 'museum' });
    expect(r.record.variants).toEqual({ act1: 'tripwires', act2: 'combination', act3: 'sewer-tunnels' });
    expect(r.record.act1.variant).toBe('tripwires');
    expect(r.record.act2.variant).toBe('combination');
    expect(r.record.act3?.variant).toBe('sewer-tunnels');
    expect(r.payoutGold).toBe(r.record.totalGold - r.tipGold);
  });

  test('a retry hands back the Act 3 perks the caught escape used, on for the replay and spent once', () => {
    let retried = 0;
    for (let seed = 1; seed <= 40; seed++) {
      resetAccount({ 'false-trail': 1 }, RETRY_OBOL_COST);
      const r = runHeist({ profile: SKILL_PROFILES.novice, crew: [], seed, clock, obolPolicy: { retry: true, buyoutMinScore: null } });
      if (!r.retryAct3) continue;
      retried++;
      expect(useEscapeStore.getState().falseTrailActive).toBe(true);
      expect(useEscapeStore.getState().pathLength).toBe(8);
      expect(useInventoryStore.getState().items.find(e => e.itemId === 'false-trail')?.quantity ?? 0).toBe(0);
    }
    expect(retried).toBeGreaterThan(0);
  });

  test('without an Obol policy, Obols are never spent', () => {
    resetAccount({}, 10);
    const losses = runFresh({ profile: SKILL_PROFILES.novice, runs: 40, seed: 3, clock, loadout: { crew: [], inventory: {}, obols: 10 } })
      .filter(r => !r.won);
    expect(losses.length).toBeGreaterThan(0);
    expect(losses.every(r => r.secondChance.obolsSpent === 0)).toBe(true);
  });

  test('retry policy spends the retry cost per capture and replays the escape', () => {
    const results = runFresh({
      profile: SKILL_PROFILES.novice, runs: 40, seed: 3, clock,
      loadout: { crew: [], inventory: {}, obols: RETRY_OBOL_COST, obolPolicy: { retry: true, buyoutMinScore: null } },
    });
    const caught = results.filter(r => !r.act3.won);
    expect(caught.length).toBeGreaterThan(0);
    for (const r of caught) {
      expect(r.secondChance).toEqual({ retried: true, boughtOut: false, obolsSpent: RETRY_OBOL_COST });
      expect(r.retryAct3).not.toBeNull();
      expect(r.won).toBe(r.retryAct3!.won);
      expect(r.record.secondChance).toEqual(r.secondChance);
    }
    expect(results.filter(r => r.act3.won).every(r => r.retryAct3 === null && r.record.secondChance === undefined)).toBe(true);
  });

  test('buyout pays the full haul and counts as escaped', () => {
    const results = runFresh({
      profile: SKILL_PROFILES.novice, runs: 40, seed: 3, clock,
      loadout: { crew: [], inventory: {}, obols: 5, obolPolicy: { retry: false, buyoutMinScore: 0 } },
    });
    const bought = results.filter(r => r.secondChance.boughtOut);
    expect(bought.length).toBeGreaterThan(0);
    for (const r of bought) {
      expect(r.won).toBe(true);
      expect(r.payoutGold).toBe(r.totalScore);
      expect(r.record.won).toBe(true);
      expect(r.record.act3?.won).toBe(false);
    }
  });

  test('buyout respects the minimum haul', () => {
    const results = runFresh({
      profile: SKILL_PROFILES.novice, runs: 40, seed: 3, clock,
      loadout: { crew: [], inventory: {}, obols: 5, obolPolicy: { retry: false, buyoutMinScore: 1_000_000 } },
    });
    expect(results.some(r => r.secondChance.boughtOut)).toBe(false);
  });

  test('records carry alert moves from the escape', () => {
    const r = runHeist({ profile: SKILL_PROFILES.average, crew: [], seed: 5, clock });
    const act3 = r.record.act3;
    expect(act3?.variant).toBe('escape');
    if (act3?.variant === 'escape') expect(typeof act3.alertMoves).toBe('number');
  });

  test('Act 2 perks are consumed by initGame, bonus cut only when it pays out', () => {
    resetAccount({ 'fuzzy-math': 1, 'bonus-cut': 1 });
    const r = runHeist({ profile: SKILL_PROFILES.expert, crew: [], seed: 3, clock });
    const items = useInventoryStore.getState().items;
    expect(items.find(i => i.itemId === 'fuzzy-math')).toBeUndefined();
    expect(r.perksSelected).toEqual(['bonus-cut', 'fuzzy-math']);
    expect(items.some(i => i.itemId === 'bonus-cut')).toBe(r.act1.gold === 0);
  });
});

describe('skill ordering', () => {
  test('expert out-earns average, which out-earns novice', () => {
    const payout = (level: 'novice' | 'average' | 'expert') =>
      mean(runFresh({ profile: SKILL_PROFILES[level], runs: 150, seed: 11, clock }).map(r => r.payoutGold));
    const novice = payout('novice');
    const average = payout('average');
    const expert = payout('expert');
    expect(average).toBeGreaterThan(novice);
    expect(expert).toBeGreaterThan(average);
  });

  test('expert always finishes Act 1 in time', () => {
    const results = runFresh({ profile: SKILL_PROFILES.expert, runs: 100, seed: 2, clock });
    expect(results.every(r => r.act1.completed)).toBe(true);
  });
});

describe('modes', () => {
  test('campaign respects the market heist gate and never overspends', () => {
    const c = runCampaign({ profile: SKILL_PROFILES.average, heists: 20, seed: 1, clock, policy: NO_MINT_REROLLS });
    expect(c.milestones.marketEntry).not.toBeNull();
    expect(c.milestones.marketEntry!).toBeGreaterThan(3);
    expect(c.bankedGold.every(g => g >= 0)).toBe(true);
    expect(c.lifetimeGold[19]).toBe(c.payouts.reduce((s, v) => s + v, 0));
  });

  test('campaign tracks notoriety: levels climb and Obols match the rewards', () => {
    const c = runCampaign({ profile: SKILL_PROFILES.average, heists: 20, seed: 1, clock, policy: NO_MINT_REROLLS });
    expect(c.xp).toHaveLength(20);
    expect(c.xp.every(x => x > 0)).toBe(true);
    expect(c.levels.every((l, i) => i === 0 || l >= c.levels[i - 1])).toBe(true);
    const totalXp = c.xp.reduce((sum, x) => sum + x, 0);
    expect(c.levels[19]).toBe(levelForXp(totalXp));
    expect(c.obolsEarned[19]).toBe(rewardsForLevels(1, c.levels[19]).obols);
  });

  test('resetAccount clears notoriety and Obols', () => {
    runCampaign({ profile: SKILL_PROFILES.average, heists: 10, seed: 2, clock, policy: NO_MINT_REROLLS });
    resetAccount();
    expect(useNotorietyStore.getState().xp).toBe(0);
    expect(useObolStore.getState().balance).toBe(0);
  });

  test('campaign Obol tracking stays consistent', () => {
    const c = runCampaign({ profile: SKILL_PROFILES.novice, heists: 40, seed: 4, clock, policy: NO_MINT_REROLLS });
    const sc = c.secondChance;
    expect(sc.retries).toBeLessThanOrEqual(sc.losses);
    expect(sc.covered).toBeLessThanOrEqual(sc.losses);
    expect(sc.obolsSpent).toBe(RETRY_OBOL_COST * sc.retries + BUYOUT_OBOL_COST * sc.buyouts);
    expect(useObolStore.getState().spentTotal).toBe(sc.obolsSpent);
  });

  test('roi includes both Obol options', () => {
    const report = runRoi({ profile: SKILL_PROFILES.novice, runs: 10, seed: 1, clock });
    expect(report.entries.filter(e => e.kind === 'obol').map(e => e.id)).toEqual(['slip-the-cuffs', 'pay-the-ferryman']);
  });

  test('campaign counts every heist by location and pays each fee', () => {
    const c = runCampaign({ profile: SKILL_PROFILES.average, heists: 15, seed: 6, clock, policy: NO_MINT_REROLLS });
    const counts = c.heistsByLocation as Record<string, number>;
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(15);
    expect(c.spend.locationFees).toBe((counts.jewelry ?? 0) * 300);
  });

  test('pickLocation climbs to the best open location it can afford', () => {
    useSettingsStore.setState({ hideoutIntroSeen: true });
    useNotorietyStore.setState({ xp: 1_000_000 });
    useHistoryStore.setState({ lifetimeGold: 1_000_000, spentGold: 0 });
    expect(pickLocation(DEFAULT_SHOP_POLICY)).toBe('mint');
    useHistoryStore.setState({ lifetimeGold: 15_000, spentGold: 0 });
    expect(pickLocation(DEFAULT_SHOP_POLICY)).toBe('museum');
    useHistoryStore.setState({ lifetimeGold: 9_000, spentGold: 0 });
    expect(pickLocation(DEFAULT_SHOP_POLICY)).toBe('casino');
    useHistoryStore.setState({ lifetimeGold: 2_000, spentGold: 0 });
    expect(pickLocation(DEFAULT_SHOP_POLICY)).toBe('jewelry');
    useHistoryStore.setState({ lifetimeGold: 1_000, spentGold: 0 });
    expect(pickLocation(DEFAULT_SHOP_POLICY)).toBe('bank');
  });

  test('pickLocation stays at the Jewelers without the Hideout', () => {
    useSettingsStore.setState({ hideoutIntroSeen: false });
    useNotorietyStore.setState({ xp: 1_000_000 });
    useHistoryStore.setState({ lifetimeGold: 1_000_000, spentGold: 0 });
    expect(pickLocation(DEFAULT_SHOP_POLICY)).toBe('jewelry');
  });

  test('pickLocation follows a tip back to an older location', () => {
    useSettingsStore.setState({ hideoutIntroSeen: true });
    useNotorietyStore.setState({ xp: 1_000_000 });
    useHistoryStore.setState({ lifetimeGold: 1_000_000, spentGold: 0 });
    useTipStore.setState({ tip: { locationId: 'bank', bonus: 1_500 }, heistsSinceTip: 3 });
    expect(pickLocation(DEFAULT_SHOP_POLICY)).toBe('bank');
    expect(pickLocation({ ...DEFAULT_SHOP_POLICY, followTips: false })).toBe('mint');
    useTipStore.getState().resetTips();
  });

  test('a tip pays on top of the haul only when the heist is won', () => {
    const tip = { locationId: 'bank' as const, bonus: 1_500 };
    for (let seed = 1; seed <= 20; seed++) {
      const r = runHeist({ profile: SKILL_PROFILES.expert, crew: [], seed, clock, tip });
      expect(r.tipGold).toBe(r.won ? 1_500 : 0);
      expect(r.record.totalGold).toBe(r.payoutGold + r.tipGold);
    }
  });

  test('campaigns offer tips once a second location opens', () => {
    const c = runCampaign({ profile: SKILL_PROFILES.expert, heists: 60, seed: 5, clock, policy: NO_MINT_REROLLS });
    expect(c.tips.offered).toBeGreaterThan(0);
    expect(c.tips.taken).toBeGreaterThan(0);
    expect(c.tips.paid).toBeLessThanOrEqual(c.tips.taken);
  });

  test('a Jewelry Store heist plays all three of its games', () => {
    for (const profile of Object.values(SKILL_PROFILES)) {
      const r = runHeist({ profile, crew: [], seed: 11, clock, locationId: 'jewelry' });
      expect(r.record.variants).toEqual({ act1: 'showroom', act2: 'jewel-cases', act3: 'rooftop-run' });
      expect(r.record.act1.variant).toBe('showroom');
      expect(r.record.act2.variant).toBe('jewel-cases');
      expect(r.record.act3?.variant).toBe('rooftop-run');
      expect(r.act2.hands).toHaveLength(3);
      expect(r.haul).toBe(Math.round(r.totalScore * 1.6));
    }
  });

  test('Jewelry Store heists are deterministic per seed', () => {
    const a = runHeist({ profile: SKILL_PROFILES.average, crew: [], seed: 21, clock, locationId: 'jewelry' });
    const b = runHeist({ profile: SKILL_PROFILES.average, crew: [], seed: 21, clock, locationId: 'jewelry' });
    expect(b.totalScore).toBe(a.totalScore);
    expect(b.won).toBe(a.won);
  });

  test('roi at the Jewelry Store covers its items and specialists, not Bank-only ones', () => {
    const report = runRoi({ profile: SKILL_PROFILES.average, runs: 3, seed: 1, clock, locationId: 'jewelry' });
    const ids = report.entries.map(e => e.id);
    expect(ids).toEqual(expect.arrayContaining(['penlight', 'paste-swap', 'second-draw', 'fire-escape', 'wild-card', 'bonus-cut', 'spider', 'morrow', 'magpie']));
    expect(ids).not.toContain('all-in');
  });

  test('roi lists every modeled item and crew member', () => {
    const report = runRoi({ profile: SKILL_PROFILES.average, runs: 5, seed: 1, clock });
    expect(report.entries.some(e => e.id === 'all-in')).toBe(true);
    expect(report.entries.some(e => e.id === 'inside-switch')).toBe(false);
    expect(report.entries.filter(e => e.kind === 'crew')).toHaveLength(6);
  });
});
