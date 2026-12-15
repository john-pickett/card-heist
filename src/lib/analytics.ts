import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import { expo } from '../../app.json';
import { createEventQueue, type Props } from './eventQueue';

const apiUrl = process.env.EXPO_PUBLIC_FIVEAM_API_URL?.replace(/\/$/, '');
const eventsKey = process.env.EXPO_PUBLIC_FIVEAM_EVENTS_KEY;

const QUEUE_KEY = 'card-heist:events-v1';
const HISTORY_KEY = 'solitaire:history-v1';

function hasHeistsOnRecord(history: string | null): boolean {
  try {
    return JSON.parse(history ?? 'null')?.state?.records?.length > 0;
  } catch {
    return false;
  }
}

async function openQueue() {
  const [saved, history] = await Promise.all([
    AsyncStorage.getItem(QUEUE_KEY).catch(() => null),
    AsyncStorage.getItem(HISTORY_KEY).catch(() => null),
  ]);
  return createEventQueue({
    load: () => saved,
    save: value => void AsyncStorage.setItem(QUEUE_KEY, value).catch(() => {}),
    existingPlayer: () => hasHeistsOnRecord(history),
    send: async batch => {
      const abort = new AbortController();
      const timeout = setTimeout(() => abort.abort(), 15_000);
      try {
        const res = await fetch(`${apiUrl}/v1/events`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${eventsKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ platform: Platform.OS, app_version: expo.version, ...batch }),
          signal: abort.signal,
        });
        return res.status;
      } finally {
        clearTimeout(timeout);
      }
    },
  });
}

// Dev builds only log, so playtesting doesn't skew the numbers. The web build is only for development.
const queue = apiUrl && eventsKey && !__DEV__ && Platform.OS !== 'web' ? openQueue() : null;

// analytics must never break the game
function withQueue(run: (queue: Awaited<ReturnType<typeof openQueue>>) => void) {
  queue?.then(run).catch(e => console.warn('[analytics]', e));
}

if (queue) {
  withQueue(q => q.resume());
  AppState.addEventListener('change', state => {
    if (state === 'active') withQueue(q => q.resume());
    else if (state === 'background') withQueue(q => void q.flush());
  });
}

export function track(event: string, props?: Props) {
  if (__DEV__) console.log('[analytics]', event, props ?? '');
  withQueue(q => q.track(event, { props }));
}

export function trackScreen(path: string) {
  if (__DEV__) console.log('[analytics] screen', path);
  withQueue(q => q.track('screen', { path }));
}
