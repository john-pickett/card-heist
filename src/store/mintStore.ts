import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { rollMintJob } from '../data/locations';
import { MintJob } from '../types/location';
import { mintRerollPrice } from '../utils/mintJob';
import { useHistoryStore } from './historyStore';

// Tonight's Mint job. Kept until a Mint heist starts with it, so leaving never gives a free reroll
interface MintState {
  job: MintJob | null;
  rerolls: number;
  rerollGold: number;
  ensureJob: (random?: () => number) => MintJob;
  rerollJob: (random?: () => number) => boolean;
  takeJob: (random?: () => number) => { job: MintJob; rerollGold: number };
  resetMint: () => void;
}

const NO_JOB = { job: null, rerolls: 0, rerollGold: 0 };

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
