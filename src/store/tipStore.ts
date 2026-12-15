import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { TipState } from '../types/tip';
import { advanceTips, NO_TIPS } from '../utils/tips';

interface TipStore extends TipState {
  afterHeist: (level: number, hideoutOwned: boolean, payouts: number[], random?: () => number) => void;
  resetTips: () => void;
}

export const useTipStore = create<TipStore>()(
  persist(
    (set, get) => ({
      ...NO_TIPS,
      afterHeist: (level, hideoutOwned, payouts, random = Math.random) => {
        const { tip, upcoming, heistsSinceTip } = get();
        set(advanceTips({ tip, upcoming, heistsSinceTip }, level, hideoutOwned, payouts, random));
      },
      resetTips: () => set(NO_TIPS),
    }),
    { name: 'card-heist:tip-v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
