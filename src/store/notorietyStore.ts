import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { HeistRecord } from '../types/history';
import { LocationId } from '../types/location';
import { LevelUpReward } from '../types/notoriety';
import {
  CALLING_CARD_OBOLS,
  levelForXp,
  RETURNING_PLAYER_LEVEL,
  reworkCatchUpLevel,
  rewardsForLevels,
  xpForLevel,
} from '../utils/notoriety';
import { useObolStore } from './obolStore';

interface NotorietyStore {
  xp: number;
  // Highest level whose Obols were paid out; guards against paying a level twice
  rewardedLevel: number;
  backfilled: boolean;
  // The 2026-12 ladder rework has been applied to this save
  ladderReworked: boolean;
  // Had heists on record when the ladder arrived; sees the returning-player Calling Card
  returningPlayer: boolean;
  callingCardSeen: boolean;
  // The Last Page, shown once after the first Mint escape
  lastPageSeen: boolean;
  locationIntrosSeen: LocationId[];
  awardXp: (amount: number) => LevelUpReward;
  backfillFromHistory: (records: HeistRecord[]) => void;
  applyLadderRework: () => void;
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
      ladderReworked: false,
      returningPlayer: false,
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
      // Runs once, on the first launch with the ladder. Past heists put a player at RETURNING_PLAYER_LEVEL, never higher
      backfillFromHistory: (records) => {
        if (get().backfilled) return;
        set({ backfilled: true });
        if (records.length === 0) return;
        set({ returningPlayer: true });
        get().awardXp(Math.max(0, xpForLevel(RETURNING_PLAYER_LEVEL) - get().xp));
      },
      // Runs once per save after the backfill: locations moved up the ladder stay open for saves that had them
      applyLadderRework: () => {
        if (get().ladderReworked) return;
        set({ ladderReworked: true });
        const level = levelForXp(get().xp);
        const target = reworkCatchUpLevel(level);
        if (target > level) get().awardXp(xpForLevel(target) - get().xp);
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
        set({ xp: 0, rewardedLevel: 1, backfilled: true, ladderReworked: true, returningPlayer: false, callingCardSeen: false, lastPageSeen: false, locationIntrosSeen: [] }),
    }),
    { name: 'card-heist:notoriety-v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
