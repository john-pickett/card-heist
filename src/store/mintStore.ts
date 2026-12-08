import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { rollMintJob, scoutMintJob } from '../data/locations';
import { FIXERS_CALL_ID, SCOUT_THE_JOB_ID } from '../data/marketItems';
import { ActVariants, MintJob } from '../types/location';
import { mintRerollPrice } from '../utils/mintJob';
import { useHistoryStore } from './historyStore';
import { useInventoryStore } from './inventoryStore';

// Tonight's Mint job. Kept until a Mint heist starts with it, so leaving never gives a free reroll
interface MintState {
  job: MintJob | null;
  rerolls: number;
  rerollGold: number;
  ensureJob: (random?: () => number) => MintJob;
  rerollJob: (random?: () => number) => boolean;
  // Job items: used up only when the job changes, and never raise the rework price
  callFixer: (random?: () => number) => boolean;
  scoutAct: (act: keyof ActVariants, random?: () => number) => boolean;
  takeJob: (random?: () => number) => { job: MintJob; rerollGold: number };
  resetMint: () => void;
}

const NO_JOB = { job: null, rerolls: 0, rerollGold: 0 };

const ownsItem = (id: string) => useInventoryStore.getState().items.some(e => e.itemId === id && e.quantity > 0);

export const useMintStore = create<MintState>()(
  persist(
    (set, get) => ({
      ...NO_JOB,
      ensureJob: (random = Math.random) => {
        const { job } = get();
        if (job) return job;
        const rolled = rollMintJob(random);
        set({ job: rolled });
        return rolled;
      },
      rerollJob: (random = Math.random) => {
        const { job, rerolls, rerollGold } = get();
        if (!job) return false;
        const price = mintRerollPrice(rerolls);
        const history = useHistoryStore.getState();
        if (history.lifetimeGold - history.spentGold < price) return false;
        history.spendGold(price);
        set({ job: rollMintJob(random), rerolls: rerolls + 1, rerollGold: rerollGold + price });
        return true;
      },
      callFixer: (random = Math.random) => {
        const { job } = get();
        if (!job || !ownsItem(FIXERS_CALL_ID)) return false;
        set({ job: rollMintJob(random) });
        useInventoryStore.getState().removeItem(FIXERS_CALL_ID);
        return true;
      },
      scoutAct: (act, random = Math.random) => {
        const { job } = get();
        if (!job || !ownsItem(SCOUT_THE_JOB_ID)) return false;
        set({ job: scoutMintJob(job, act, random) });
        useInventoryStore.getState().removeItem(SCOUT_THE_JOB_ID);
        return true;
      },
      takeJob: (random = Math.random) => {
        const job = get().ensureJob(random);
        const { rerollGold } = get();
        set(NO_JOB);
        return { job, rerollGold };
      },
      resetMint: () => set(NO_JOB),
    }),
    { name: 'card-heist:mint-v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
