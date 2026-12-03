import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type RelaxGameId = 'pattern-recognition' | 'getaway' | 'drop';

interface SettingsStore {
  soundEnabled: boolean;
  blackMarketIntroSeen: boolean;
  blackMarketUnlockedStorySeen: boolean;
  hideoutIntroSeen: boolean;
  relaxUnlocked: Record<RelaxGameId, boolean>;
  setSoundEnabled: (enabled: boolean) => void;
  setBlackMarketIntroSeen: (seen: boolean) => void;
  setBlackMarketUnlockedStorySeen: (seen: boolean) => void;
  setHideoutIntroSeen: (seen: boolean) => void;
  unlockRelaxGame: (id: RelaxGameId) => void;
}

export const useSettingsStore = create(
  persist<SettingsStore>(
    (set, get) => ({
      soundEnabled: true,
      blackMarketIntroSeen: false,
      blackMarketUnlockedStorySeen: false,
      hideoutIntroSeen: false,
      relaxUnlocked: { 'pattern-recognition': false, 'getaway': false, 'drop': false },
      setSoundEnabled: (enabled) => set({ soundEnabled: enabled }),
      setBlackMarketIntroSeen: (seen) => set({ blackMarketIntroSeen: seen }),
      setBlackMarketUnlockedStorySeen: (seen) => set({ blackMarketUnlockedStorySeen: seen }),
      setHideoutIntroSeen: (seen) => set({ hideoutIntroSeen: seen }),
      unlockRelaxGame: (id) => set({
        relaxUnlocked: { ...get().relaxUnlocked, [id]: true },
      }),
    }),
    {
      name: 'solitaire:settings-v1',
      storage: createJSONStorage(() => AsyncStorage),
      merge: (persisted, current) => {
        // Saves from when the Hideout was bought with gold: buying it counts as seeing its intro
        const { hideoutPurchased, ...saved } = (persisted ?? {}) as Partial<SettingsStore> & { hideoutPurchased?: boolean };
        return {
          ...current,
          ...saved,
          hideoutIntroSeen: saved.hideoutIntroSeen ?? hideoutPurchased ?? false,
          // Ensure relaxUnlocked always has all three keys even for existing saves
          relaxUnlocked: {
            'pattern-recognition': false,
            'getaway': false,
            'drop': false,
            ...(saved.relaxUnlocked ?? {}),
          },
        };
      },
    }
  )
);
