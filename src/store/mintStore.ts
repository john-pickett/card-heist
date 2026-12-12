import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { rollMintJob, scoutMintJob } from '../data/locations';
import { FIXERS_CALL_PRICE, SCOUT_THE_JOB_PRICE } from '../constants/mintBalance';
import { ActVariants, MintJob } from '../types/location';
import { mintRerollPrice } from '../utils/mintJob';
import { useHistoryStore } from './historyStore';

// Tonight's Mint job. Kept until a Mint heist starts with it, so leaving never gives a free reroll
interface MintState {
  job: MintJob | null;
  rerolls: number;
  rerollGold: number;
  fixerCalled: boolean;
  scouted: boolean;
  ensureJob: (random?: () => number) => MintJob;
  rerollJob: (random?: () => number) => boolean;
  // Paid services, once each until a Mint heist starts. Neither raises the rework price; their gold counts as reroll gold
  callFixer: (random?: () => number) => boolean;
  scoutAct: (act: keyof ActVariants, random?: () => number) => boolean;
  takeJob: (random?: () => number) => { job: MintJob; rerollGold: number };
  resetMint: () => void;
}

const NO_JOB = { job: null, rerolls: 0, rerollGold: 0, fixerCalled: false, scouted: false };

function pay(price: number): boolean {
  const history = useHistoryStore.getState();
  if (history.lifetimeGold - history.spentGold < price) return false;
  history.spendGold(price);
  return true;
}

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
        if (!pay(price)) return false;
        set({ job: rollMintJob(random), rerolls: rerolls + 1, rerollGold: rerollGold + price });
        return true;
      },
      callFixer: (random = Math.random) => {
        const { job, fixerCalled, rerollGold } = get();
        if (!job || fixerCalled || !pay(FIXERS_CALL_PRICE)) return false;
        set({ job: rollMintJob(random), fixerCalled: true, rerollGold: rerollGold + FIXERS_CALL_PRICE });
        return true;
      },
      scoutAct: (act, random = Math.random) => {
        const { job, scouted, rerollGold } = get();
        if (!job || scouted || !pay(SCOUT_THE_JOB_PRICE)) return false;
        set({ job: scoutMintJob(job, act, random), scouted: true, rerollGold: rerollGold + SCOUT_THE_JOB_PRICE });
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
