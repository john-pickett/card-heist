import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { MARKET_ITEMS } from '../data/marketItems';

// Saves from before the perks-only market hold tools and job items; they go without a refund
export function keepPerks(items: InventoryEntry[]): InventoryEntry[] {
  return items.filter(entry => MARKET_ITEMS.some(item => item.id === entry.itemId));
}

export interface InventoryEntry {
  itemId: string;
  quantity: number;
}

interface InventoryStore {
  items: InventoryEntry[];
  addItem: (itemId: string, quantity?: number) => void;
  removeItem: (itemId: string, quantity?: number) => void;
  clearInventory: () => void;
}

export const useInventoryStore = create(
  persist<InventoryStore>(
    (set, get) => ({
      items: [],
      addItem: (itemId, quantity = 1) => {
        if (quantity <= 0) return;
        const existing = get().items.find(entry => entry.itemId === itemId);
        if (!existing) {
          set({ items: [...get().items, { itemId, quantity }] });
          return;
        }
        set({
          items: get().items.map(entry =>
            entry.itemId === itemId
              ? { ...entry, quantity: entry.quantity + quantity }
              : entry
          ),
        });
      },
      removeItem: (itemId, quantity = 1) => {
        if (quantity <= 0) return;
        const existing = get().items.find(entry => entry.itemId === itemId);
        if (!existing) return;
        if (existing.quantity - quantity <= 0) {
          set({ items: get().items.filter(entry => entry.itemId !== itemId) });
        } else {
          set({
            items: get().items.map(entry =>
              entry.itemId === itemId
                ? { ...entry, quantity: entry.quantity - quantity }
                : entry
            ),
          });
        }
      },
      clearInventory: () => set({ items: [] }),
    }),
    {
      name: 'solitaire:inventory-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      migrate: (persisted) => {
        const saved = (persisted ?? {}) as Partial<InventoryStore>;
        return { ...saved, items: keepPerks(saved.items ?? []) } as InventoryStore;
      },
    }
  )
);
