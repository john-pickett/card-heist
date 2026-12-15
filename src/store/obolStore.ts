import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ObolSource } from '../types/notoriety';

interface ObolStore {
  balance: number;
  earnedTotal: number;
  purchasedTotal: number;
  spentTotal: number;
  // Obols paid out per store transaction, so none is ever paid twice
  transactions: Record<string, number>;
  // Device only: older purchases come back with the cloud save, not from the store
  purchasesFrom: number | null;
  startPurchaseHistory: (at: number) => void;
  payPurchase: (transactionId: string, obols: number) => boolean;
  grantObols: (amount: number, source: ObolSource) => void;
  spendObols: (amount: number) => boolean;
  resetObols: () => void;
}

const INITIAL = { balance: 0, earnedTotal: 0, purchasedTotal: 0, spentTotal: 0 };

export const useObolStore = create<ObolStore>()(
  persist(
    (set, get) => ({
      ...INITIAL,
      transactions: {},
      purchasesFrom: null,
      startPurchaseHistory: at => {
        if (get().purchasesFrom === null) set({ purchasesFrom: at });
      },
      payPurchase: (transactionId, obols) => {
        const { transactions, balance, purchasedTotal } = get();
        if (transactionId in transactions || !Number.isInteger(obols) || obols <= 0) return false;
        set({
          transactions: { ...transactions, [transactionId]: obols },
          balance: balance + obols,
          purchasedTotal: purchasedTotal + obols,
        });
        return true;
      },
      grantObols: (amount, _source) => {
        if (!Number.isInteger(amount) || amount <= 0) return;
        const state = get();
        set({
          balance: state.balance + amount,
          earnedTotal: state.earnedTotal + amount,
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
