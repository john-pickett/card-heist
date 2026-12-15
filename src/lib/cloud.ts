import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useCloudStore } from '../store/cloudStore';
import { applySave, onSaveChange, onSavesHydrated, readSave, savesHydrated } from '../store/saveData';
import { track } from './analytics';
import { createCloudSync } from './cloudSync';
import { uuid } from './eventQueue';
import { apiConfigured, apiRequest } from './fiveamApi';
import { supabase } from './supabase';

const PUSH_DELAY_MS = 15_000;

let onHome = false;
let paused = false;

const cloud = createCloudSync({
  session: async () => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session ? { token: data.session.access_token, userId: data.session.user.id } : null;
  },
  request: (token, init) => apiRequest('/v1/saves', token, init),
  read: () => ({ savedAt: useCloudStore.getState().savedAt, data: readSave() }),
  apply: applySave,
  link: () => useCloudStore.getState().link,
  setLink: link => useCloudStore.getState().setLink(link),
  setState: (state, choice) => useCloudStore.getState().setSync(state, choice),
  canSync: () => onHome && !paused && savesHydrated() && !!supabase && apiConfigured(),
  newId: uuid,
  onConflict: () => track('cloud_conflict'),
  onError: error => {
    if (__DEV__) console.warn('[cloud]', error);
  },
});

export const syncNow = cloud.syncNow;
export const chooseSave = cloud.choose;
export const forgetCloud = cloud.forget;

export function pauseCloud(value: boolean) {
  paused = value;
}

// Mounted once in App. `ready` is false during a heist: the save only changes hands between jobs
export function useCloudSync(ready: boolean) {
  useEffect(() => {
    onHome = ready;
    if (ready) void syncNow();
    return () => {
      onHome = false;
    };
  }, [ready]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let offChange = () => {};
    const offHydrated = onSavesHydrated(() => {
      offChange = onSaveChange(() => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => void syncNow(), PUSH_DELAY_MS);
      });
      void syncNow();
    });
    const app = AppState.addEventListener('change', state => {
      if (state === 'active' || state === 'background') void syncNow();
    });
    return () => {
      if (timer) clearTimeout(timer);
      offHydrated();
      offChange();
      app.remove();
    };
  }, []);
}
