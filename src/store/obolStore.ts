import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ObolSource } from '../types/notoriety';

interface ObolStore {
  balance: number;
  earnedTotal: number;
  purchasedTotal: number;
  spentTotal: number;
  grantObols: (amount: number, source: ObolSource) => void;
  spendObols: (amount: number) => boolean;
  resetObols: () => void;
}

const INITIAL = { balance: 0, earnedTotal: 0, purchasedTotal: 0, spentTotal: 0 };

export const useObolStore = create<ObolStore>()(
  persist(
    (set, get) => ({
      ...INITIAL,
      grantObols: (amount, source) => {
        if (!Number.isInteger(amount) || amount <= 0) return;
        const state = get();
        set({
          balance: state.balance + amount,
          earnedTotal: source === 'purchase' ? state.earnedTotal : state.earnedTotal + amount,
          purchasedTotal: source === 'purchase' ? state.purchasedTotal + amount : state.purchasedTotal,
        });
      },
      spendObols: (amount) => {
        const { balance, spentTotal } = get();
        if (!Number.isInteger(amount) || amount <= 0 || amount > balance) return false;
        set({ balance: balance - amount, spentTotal: spentTotal + amount });
        return true;
      },
      resetObols: () => set(INITIAL),
    }),
    { name: 'card-heist:obols-v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
