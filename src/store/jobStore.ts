import { create } from 'zustand';
import { JobModifierId } from '../types/jobModifier';

// Tonight's job modifiers. Set before the heist's first act; act stores read it in initGame
interface JobState {
  modifiers: JobModifierId[];
  setModifiers: (ids: JobModifierId[]) => void;
}

export const useJobStore = create<JobState>()(set => ({
  modifiers: [],
  setModifiers: ids => set({ modifiers: ids }),
}));

export const modifierActive = (id: JobModifierId): boolean => useJobStore.getState().modifiers.includes(id);
