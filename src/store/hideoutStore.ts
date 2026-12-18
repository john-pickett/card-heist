import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getGear } from '../data/crewGear';
import { getCardBack, getTrophyPiece } from '../data/cosmetics';
import { CardBackId, GearId, HideoutRoomId, WorkshopDrop } from '../types/hideout';
import { LocationId } from '../types/location';
import { canBuyGear, gearOnJob, nextRoomTier, RoomTiers, roomOpen, roomTier, workshopReturns } from '../utils/hideoutRules';
import { canBuyTrophy, cardBackOwned, SHELF_REWARD_BACK, shelfComplete } from '../utils/trophyRules';
import { useHistoryStore } from './historyStore';
import { useInventoryStore } from './inventoryStore';

interface HideoutState {
  roomTiers: RoomTiers;
  ownedGear: GearId[];
  // What the Workshop left after the last heist, shown on its card
  lastDrop: WorkshopDrop | null;
  // Trophy Room display pieces bought, by location
  trophies: LocationId[];
  // Card backs bought; House Red is always owned
  cardBacks: CardBackId[];
  cardBack: CardBackId;
  buyRoomTier: (id: HideoutRoomId, notorietyLevel: number) => boolean;
  buyGear: (id: GearId, hiredCrew: readonly string[]) => boolean;
  buyTrophy: (id: LocationId) => boolean;
  buyCardBack: (id: CardBackId) => boolean;
  selectCardBack: (id: CardBackId) => void;
  // Gives the Collector's Mark once the shelf is full and puts it on the table; true when it was just given
  claimShelfReward: () => boolean;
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
      trophies: [],
      cardBacks: [],
      cardBack: 'classic',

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

      buyGear: (id, hiredCrew) => {
        const { roomTiers, ownedGear } = get();
        if (!canBuyGear({ tiers: roomTiers, ownedGear, hiredCrew, id })) return false;
        const cost = getGear(id).cost;
        const history = useHistoryStore.getState();
        if (history.lifetimeGold - history.spentGold < cost) return false;
        history.spendGold(cost);
        set({ ownedGear: [...ownedGear, id] });
        return true;
      },

      buyTrophy: id => {
        const { trophies } = get();
        const history = useHistoryStore.getState();
        if (!canBuyTrophy(id, trophies, history.records)) return false;
        const cost = getTrophyPiece(id).cost;
        if (history.lifetimeGold - history.spentGold < cost) return false;
        history.spendGold(cost);
        set({ trophies: [...trophies, id] });
        get().claimShelfReward();
        return true;
      },

      buyCardBack: id => {
        const { cardBacks } = get();
        const back = getCardBack(id);
        if (cardBackOwned(id, cardBacks) || back.shelfReward) return false;
        const cost = back.cost;
        const history = useHistoryStore.getState();
        if (history.lifetimeGold - history.spentGold < cost) return false;
        history.spendGold(cost);
        set({ cardBacks: [...cardBacks, id], cardBack: id });
        return true;
      },

      selectCardBack: id => {
        if (cardBackOwned(id, get().cardBacks)) set({ cardBack: id });
      },

      claimShelfReward: () => {
        const { trophies, cardBacks } = get();
        if (cardBacks.includes(SHELF_REWARD_BACK) || !shelfComplete(trophies)) return false;
        set({ cardBacks: [...cardBacks, SHELF_REWARD_BACK], cardBack: SHELF_REWARD_BACK });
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

      resetHideout: () => set({ roomTiers: {}, ownedGear: [], lastDrop: null, trophies: [], cardBacks: [], cardBack: 'classic' }),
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
