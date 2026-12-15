import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface SettingsStore {
  soundEnabled: boolean;
  blackMarketIntroSeen: boolean;
  hideoutIntroSeen: boolean;
  // The Notary's letter at CREW_HIRE_LEVEL: crew can be hired
  crewLetterSeen: boolean;
  // The Notary's letter when a scouted target needs the Hideout
  hideoutLetterSeen: boolean;
  // The last release whose What's New screen was shown
  whatsNewSeenVersion: string | null;
  setSoundEnabled: (enabled: boolean) => void;
  setBlackMarketIntroSeen: (seen: boolean) => void;
  setHideoutIntroSeen: (seen: boolean) => void;
  setCrewLetterSeen: (seen: boolean) => void;
  setHideoutLetterSeen: (seen: boolean) => void;
  setWhatsNewSeenVersion: (version: string) => void;
}

export const useSettingsStore = create(
  persist<SettingsStore>(
    (set) => ({
      soundEnabled: true,
      blackMarketIntroSeen: false,
      hideoutIntroSeen: false,
      crewLetterSeen: false,
      hideoutLetterSeen: false,
      whatsNewSeenVersion: null,
      setSoundEnabled: (enabled) => set({ soundEnabled: enabled }),
      setBlackMarketIntroSeen: (seen) => set({ blackMarketIntroSeen: seen }),
      setHideoutIntroSeen: (seen) => set({ hideoutIntroSeen: seen }),
      setCrewLetterSeen: (seen) => set({ crewLetterSeen: seen }),
      setHideoutLetterSeen: (seen) => set({ hideoutLetterSeen: seen }),
      setWhatsNewSeenVersion: (version) => set({ whatsNewSeenVersion: version }),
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
