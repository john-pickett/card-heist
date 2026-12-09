import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getGear } from '../data/crewGear';
import { GearId, HideoutRoomId, WorkshopDrop } from '../types/hideout';
import { canBuyGear, gearOnJob, nextRoomTier, RoomTiers, roomOpen, roomTier, workshopReturns } from '../utils/hideoutRules';
import { useCrewStore } from './crewStore';
import { useHistoryStore } from './historyStore';
import { useInventoryStore } from './inventoryStore';

interface HideoutState {
  roomTiers: RoomTiers;
  ownedGear: GearId[];
  // What the Workshop left after the last heist, shown on its card
  lastDrop: WorkshopDrop | null;
  buyRoomTier: (id: HideoutRoomId, notorietyLevel: number) => boolean;
  buyGear: (id: GearId) => boolean;
  // The Workshop's Supplier and Salvage put their items in the inventory
  afterHeist: (params: { notorietyLevel: number; won: boolean; usedItems: Record<string, number>; random?: () => number }) => WorkshopDrop;
  applyDrop: (drop: WorkshopDrop) => void;
  resetHideout: () => void;
}

export const useHideoutStore = create<HideoutState>()(
  persist(
    (set, get) => ({
      roomTiers: {},
      ownedGear: [],
      lastDrop: null,

      buyRoomTier: (id, notorietyLevel) => {
        const { roomTiers } = get();
        const tier = nextRoomTier(roomTiers, id);
        if (!tier || !roomOpen(id, notorietyLevel)) return false;
        const history = useHistoryStore.getState();
        if (history.lifetimeGold - history.spentGold < tier.cost) return false;
        history.spendGold(tier.cost);
        set({ roomTiers: { ...roomTiers, [id]: roomTier(roomTiers, id) + 1 } });
        return true;
      },

      buyGear: id => {
        const { roomTiers, ownedGear } = get();
        if (!canBuyGear({ tiers: roomTiers, ownedGear, hiredCrew: useCrewStore.getState().unlockedIds, id })) return false;
        const cost = getGear(id).cost;
        const history = useHistoryStore.getState();
        if (history.lifetimeGold - history.spentGold < cost) return false;
        history.spendGold(cost);
        set({ ownedGear: [...ownedGear, id] });
        return true;
      },

      afterHeist: ({ notorietyLevel, won, usedItems, random }) => {
        const drop = workshopReturns({ tiers: get().roomTiers, notorietyLevel, won, usedItems, random });
        get().applyDrop(drop);
        return drop;
      },

      applyDrop: drop => {
        const inventory = useInventoryStore.getState();
        if (drop.supplied) inventory.addItem(drop.supplied);
        drop.salvaged.forEach(id => inventory.addItem(id));
        set({ lastDrop: drop.supplied || drop.salvaged.length ? drop : null });
      },

      resetHideout: () => set({ roomTiers: {}, ownedGear: [], lastDrop: null }),
    }),
    {
      name: 'card-heist:hideout-v1',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

// For act stores and payouts: is this gear working on the job with these crew?
export function gearActive(id: GearId, crewIds: readonly string[]): boolean {
  return gearOnJob(useHideoutStore.getState().ownedGear, crewIds, id);
}
