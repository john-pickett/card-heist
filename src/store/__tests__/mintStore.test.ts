import { FIXERS_CALL_PRICE, SCOUT_THE_JOB_PRICE } from '../../constants/mintBalance';
import { MintJob } from '../../types/location';
import { useHistoryStore } from '../historyStore';
import { useInventoryStore } from '../inventoryStore';
import { useMintStore } from '../mintStore';

const JOB: MintJob = { act1: 'disguise', act2: 'combination', act3: 'rooftop-run', modifier: 'sharp-eyes' };

// Steps through a fixed list so each roll is predictable
function sequence(values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

function resetStores(gold: number, overrides: Partial<ReturnType<typeof useMintStore.getState>> = {}) {
  useHistoryStore.setState({ records: [], lifetimeGold: gold, spentGold: 0, unlockedPremiumTiers: [] });
  useMintStore.setState({ job: null, rerolls: 0, rerollGold: 0, fixerCalled: false, scouted: false, ...overrides });
  useInventoryStore.setState({ items: [] });
}


describe('mintStore', () => {
  beforeEach(() => resetStores(10_000));

  test('ensureJob rolls tonight\'s job once and keeps it', () => {
    const first = useMintStore.getState().ensureJob(() => 0);
    expect(first).toEqual({ act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape', modifier: 'silent-alarm' });
    expect(useMintStore.getState().ensureJob(() => 0.99)).toBe(first);
  });

  test('rerollJob charges the next price and rolls a new job', () => {
    resetStores(10_000, { job: JOB });
    expect(useMintStore.getState().rerollJob(() => 0)).toBe(true);
    const state = useMintStore.getState();
    expect(state.job).toEqual({ act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape', modifier: 'silent-alarm' });
    expect(state.rerolls).toBe(1);
    expect(state.rerollGold).toBe(500);
    expect(useHistoryStore.getState().spentGold).toBe(500);
  });

  test('each reroll of the same job costs more, up to 2,000', () => {
    resetStores(10_000, { job: JOB });
    const random = sequence([0.1, 0.5, 0.9, 0.3]);
    for (let i = 0; i < 4; i++) expect(useMintStore.getState().rerollJob(random)).toBe(true);
    expect(useMintStore.getState().rerollGold).toBe(500 + 1_000 + 2_000 + 2_000);
    expect(useHistoryStore.getState().spentGold).toBe(5_500);
  });

  test('rerollJob refuses when the gold is short, and changes nothing', () => {
    resetStores(1_200, { job: JOB, rerolls: 1, rerollGold: 500 });
    useHistoryStore.setState({ spentGold: 500 });
    expect(useMintStore.getState().rerollJob(() => 0)).toBe(false);
    expect(useMintStore.getState().job).toBe(JOB);
    expect(useMintStore.getState().rerolls).toBe(1);
    expect(useHistoryStore.getState().spentGold).toBe(500);
  });

  test('rerollJob does nothing before a job is rolled', () => {
    expect(useMintStore.getState().rerollJob()).toBe(false);
    expect(useHistoryStore.getState().spentGold).toBe(0);
  });

  test('takeJob hands over the job with its reroll gold, then resets the price', () => {
    resetStores(10_000, { job: JOB, rerolls: 2, rerollGold: 1_500 });
    expect(useMintStore.getState().takeJob()).toEqual({ job: JOB, rerollGold: 1_500 });
    expect(useMintStore.getState()).toMatchObject({ job: null, rerolls: 0, rerollGold: 0 });
  });

  test('takeJob rolls a job when none was shown', () => {
    const { job, rerollGold } = useMintStore.getState().takeJob(() => 0);
    expect(job.act1).toBe('sneak-in');
    expect(rerollGold).toBe(0);
    expect(useMintStore.getState().job).toBeNull();
  });

  test("the Fixer reworks the whole job for a fee, once a night, and leaves the rework price alone", () => {
    resetStores(10_000, { job: JOB, rerolls: 1, rerollGold: 500 });
    expect(useMintStore.getState().callFixer(() => 0)).toBe(true);
    expect(useMintStore.getState()).toMatchObject({
      job: { act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape', modifier: 'silent-alarm' },
      rerolls: 1,
      rerollGold: 500 + FIXERS_CALL_PRICE,
      fixerCalled: true,
    });
    expect(useHistoryStore.getState().spentGold).toBe(FIXERS_CALL_PRICE);
    expect(useMintStore.getState().callFixer(() => 0.5)).toBe(false);
    expect(useHistoryStore.getState().spentGold).toBe(FIXERS_CALL_PRICE);
  });

  test('scouting swaps one act for a fee, once a night', () => {
    resetStores(10_000, { job: JOB });
    expect(useMintStore.getState().scoutAct('act3', () => 0)).toBe(true);
    expect(useMintStore.getState().job).toEqual({ ...JOB, act3: 'escape' });
    expect(useMintStore.getState()).toMatchObject({ scouted: true, rerollGold: SCOUT_THE_JOB_PRICE });
    expect(useHistoryStore.getState().spentGold).toBe(SCOUT_THE_JOB_PRICE);
    expect(useMintStore.getState().scoutAct('act1', () => 0)).toBe(false);
  });

  test('the services need a job and the gold to pay', () => {
    expect(useMintStore.getState().callFixer()).toBe(false);
    expect(useMintStore.getState().scoutAct('act1')).toBe(false);
    resetStores(FIXERS_CALL_PRICE - 1, { job: JOB });
    expect(useMintStore.getState().callFixer()).toBe(false);
    expect(useMintStore.getState().scoutAct('act1')).toBe(false);
    expect(useMintStore.getState().job).toBe(JOB);
    expect(useHistoryStore.getState().spentGold).toBe(0);
  });

  test('taking the job makes the services available again tomorrow', () => {
    resetStores(10_000, { job: JOB, fixerCalled: true, scouted: true });
    useMintStore.getState().takeJob();
    expect(useMintStore.getState()).toMatchObject({ fixerCalled: false, scouted: false });
  });
});
