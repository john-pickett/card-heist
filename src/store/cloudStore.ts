import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { CloudLink, SaveChoice, SyncState } from '../types/cloud';

interface CloudStore {
  // When this phone's progress last changed; only ever goes up
  savedAt: number;
  // What this phone and the cloud last agreed on; null when signed out
  link: CloudLink | null;
  syncState: SyncState;
  // Two separate games, waiting for the player to pick one
  choice: SaveChoice | null;
  touch: () => void;
  setSavedAt: (savedAt: number) => void;
  setLink: (link: CloudLink | null) => void;
  setSync: (syncState: SyncState, choice?: SaveChoice | null) => void;
}

export const useCloudStore = create<CloudStore>()(
  persist(
    (set, get) => ({
      savedAt: 0,
      link: null,
      syncState: 'off',
      choice: null,
      touch: () => set({ savedAt: Math.max(Date.now(), get().savedAt + 1) }),
      setSavedAt: savedAt => set({ savedAt }),
      setLink: link => set({ link }),
      setSync: (syncState, choice = null) => set({ syncState, choice }),
    }),
    {
      name: 'card-heist:cloud-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ savedAt, link }) => ({ savedAt, link }) as CloudStore,
    },
  ),
);
