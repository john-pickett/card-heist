import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { CrewMemberId } from '../types/crew';
import { CrewShift } from '../types/hideout';
import { crewShift } from '../utils/hideoutRules';
import { useHideoutStore } from './hideoutStore';

interface CrewStore {
  unlockedIds: CrewMemberId[];
  consecutiveHeists: Record<string, number>;
  restHeistsRemaining: Record<string, number>;
  lastHeistCrew: CrewMemberId[];
  activeHeistCrew: CrewMemberId[];
  introsSeen: CrewMemberId[];

  purchaseCrew: (id: CrewMemberId) => void;
  setActiveHeistCrew: (ids: CrewMemberId[]) => void;
  recordHeistEnd: () => void;
  markIntroSeen: (id: CrewMemberId) => void;
}

export const useCrewStore = create(
  persist<CrewStore>(
    (set, get) => ({
      unlockedIds: [],
      consecutiveHeists: {},
      restHeistsRemaining: {},
      lastHeistCrew: [],
      activeHeistCrew: [],
      introsSeen: [],

      purchaseCrew: (id) => {
        if (get().unlockedIds.includes(id)) return;
        set({ unlockedIds: [...get().unlockedIds, id] });
      },

      setActiveHeistCrew: (ids) => {
        set({ activeHeistCrew: ids });
      },

      recordHeistEnd: () => {
        const { unlockedIds, activeHeistCrew, consecutiveHeists, restHeistsRemaining } = get();
        const { maxStreak, restHeists } = crewShift(useHideoutStore.getState().roomTiers);
        const updatedStreaks: Record<string, number> = { ...consecutiveHeists };
        const updatedRest: Record<string, number>    = { ...restHeistsRemaining };

        for (const id of unlockedIds) {
          const wasActive = activeHeistCrew.includes(id);
          const streak    = updatedStreaks[id] ?? 0;
          const restLeft  = updatedRest[id]   ?? 0;

          if (wasActive) {
            const newStreak = streak + 1;
            updatedStreaks[id] = newStreak;
            if (newStreak >= maxStreak) updatedRest[id] = restHeists;
          } else {
            // Any heist where crew is not taken counts as a rest heist
            if (restLeft > 0) {
              // Currently in mandatory rest; a shorter rest bought mid-rest applies at once
              const newRestLeft = Math.min(restLeft, restHeists) - 1;
              updatedRest[id] = newRestLeft;
              if (newRestLeft === 0) {
                updatedStreaks[id] = 0; // fully rested, reset streak
              }
            } else {
              // Not resting — voluntary skip resets streak
              updatedStreaks[id] = 0;
            }
          }
        }

        set({
          consecutiveHeists:   updatedStreaks,
          restHeistsRemaining: updatedRest,
          lastHeistCrew: activeHeistCrew,
          activeHeistCrew: [],
        });
      },

      markIntroSeen: (id) => {
        if (get().introsSeen.includes(id)) return;
        set({ introsSeen: [...get().introsSeen, id] });
      },
    }),
    {
      name: 'solitaire:crew-v1',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

export const DEFAULT_CREW_SHIFT: CrewShift = { maxCrew: 2, maxStreak: 2, restHeists: 2 };

export function isCrewAvailable(
  id: CrewMemberId,
  unlockedIds: CrewMemberId[],
  consecutiveHeists: Record<string, number>,
  restHeistsRemaining: Record<string, number> = {},
  shift: CrewShift = DEFAULT_CREW_SHIFT,
): boolean {
  return unlockedIds.includes(id)
    && (restHeistsRemaining[id] ?? 0) === 0
    && (consecutiveHeists[id] ?? 0) < shift.maxStreak;
}
