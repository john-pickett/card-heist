import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { HeistRecord } from '../types/history';
import { LocationId } from '../types/location';
import { LevelUpReward } from '../types/notoriety';
import {
  CALLING_CARD_OBOLS,
  computeHeistNotoriety,
  levelForXp,
  rewardsForLevels,
} from '../utils/notoriety';
import { useObolStore } from './obolStore';

interface NotorietyStore {
  xp: number;
  // Highest level whose Obols were paid out; guards against paying a level twice
  rewardedLevel: number;
  backfilled: boolean;
  callingCardSeen: boolean;
  // The Last Page, shown once after the first Mint escape
  lastPageSeen: boolean;
  locationIntrosSeen: LocationId[];
  awardXp: (amount: number) => LevelUpReward;
  backfillFromHistory: (records: HeistRecord[]) => void;
  claimCallingCard: () => void;
  markLocationIntroSeen: (id: LocationId) => void;
  markLastPageSeen: () => void;
  resetNotoriety: () => void;
}

export const useNotorietyStore = create<NotorietyStore>()(
  persist(
    (set, get) => ({
      xp: 0,
      rewardedLevel: 1,
      backfilled: false,
      callingCardSeen: false,
      lastPageSeen: false,
      locationIntrosSeen: [],
      awardXp: (amount) => {
        const { xp, rewardedLevel } = get();
        const gain = Math.max(0, Math.round(amount));
        const newXp = xp + gain;
        const newLevel = levelForXp(newXp);
        const reward = rewardsForLevels(rewardedLevel, Math.max(rewardedLevel, newLevel));
        set({ xp: newXp, rewardedLevel: Math.max(rewardedLevel, newLevel) });
        if (reward.obols > 0) useObolStore.getState().grantObols(reward.obols, 'notoriety');
        return reward;
      },
      backfillFromHistory: (records) => {
        if (get().backfilled) return;
        const total = records.reduce((sum, r) => sum + computeHeistNotoriety(r).total, 0);
        set({ backfilled: true });
        if (total > 0) get().awardXp(total);
      },
      claimCallingCard: () => {
        if (get().callingCardSeen) return;
        set({ callingCardSeen: true });
        useObolStore.getState().grantObols(CALLING_CARD_OBOLS, 'story');
      },
      markLocationIntroSeen: (id) => {
        if (get().locationIntrosSeen.includes(id)) return;
        set({ locationIntrosSeen: [...get().locationIntrosSeen, id] });
      },
      markLastPageSeen: () => set({ lastPageSeen: true }),
      resetNotoriety: () =>
        set({ xp: 0, rewardedLevel: 1, backfilled: true, callingCardSeen: false, lastPageSeen: false, locationIntrosSeen: [] }),
    }),
    { name: 'card-heist:notoriety-v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
