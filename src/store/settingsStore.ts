import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface SettingsStore {
  soundEnabled: boolean;
  blackMarketIntroSeen: boolean;
  hideoutIntroSeen: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  setBlackMarketIntroSeen: (seen: boolean) => void;
  setHideoutIntroSeen: (seen: boolean) => void;
}

export const useSettingsStore = create(
  persist<SettingsStore>(
    (set) => ({
      soundEnabled: true,
      blackMarketIntroSeen: false,
      hideoutIntroSeen: false,
      setSoundEnabled: (enabled) => set({ soundEnabled: enabled }),
      setBlackMarketIntroSeen: (seen) => set({ blackMarketIntroSeen: seen }),
      setHideoutIntroSeen: (seen) => set({ hideoutIntroSeen: seen }),
    }),
    {
      name: 'solitaire:settings-v1',
      storage: createJSONStorage(() => AsyncStorage),
      merge: (persisted, current) => {
        // Saves from when the Hideout was bought with gold: buying it counts as seeing its intro.
        // relaxUnlocked belonged to the retired Relax games, blackMarketUnlockedStorySeen to the retired Market
        const { hideoutPurchased, relaxUnlocked: _relaxUnlocked, blackMarketUnlockedStorySeen: _unlockedStory, ...saved } =
          (persisted ?? {}) as Partial<SettingsStore> & { hideoutPurchased?: boolean; relaxUnlocked?: unknown; blackMarketUnlockedStorySeen?: unknown };
        return {
          ...current,
          ...saved,
          hideoutIntroSeen: saved.hideoutIntroSeen ?? hideoutPurchased ?? false,
        };
      },
    }
  )
);
