// Stores usage events on the device until fiveam-api has them, so offline play still counts.
// The request format is docs/events.md in fiveam-api.

export type Props = Record<string, string | number | boolean | null>;

type QueuedEvent = { id: string; name: string; occurred_at: string; session_id: string; path?: string; props?: Props };
type State = { installId: string; session: { id: string; lastAt: number } | null; queue: QueuedEvent[] };
export type Batch = { visitor_id: string; sent_at: string; events: QueuedEvent[] };

type Deps = {
  load: () => string | null;
  save: (value: string) => void;
  // resolves to the HTTP status, or rejects when offline
  send: (batch: Batch) => Promise<number>;
  existingPlayer: () => boolean;
  now?: () => number;
};

export const SESSION_GAP_MS = 30 * 60_000;
export const BATCH_SIZE = 50;
export const MAX_QUEUED = 500;
const FLUSH_AT = 20;
const FLUSH_DELAY_MS = 30_000;
const RETRY_DELAY_MS = 60_000;

// Only has to be unique, not secret, so it needs no native crypto module.
export function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r % 4) + 8).toString(16);
  });
}

export function createEventQueue({ load, save, send, existingPlayer, now = Date.now }: Deps) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let retryAt = 0;
  let sending: Promise<void> | null = null;
  let isFirstSession = false;
  const state = restore();

  function restore(): State {
    try {
      const saved = JSON.parse(load() ?? 'null') as State | null;
      if (saved && typeof saved.installId === 'string' && Array.isArray(saved.queue)) return saved;
    } catch {
      // unreadable: start again
    }
    isFirstSession = true;
    return { installId: uuid(), session: null, queue: [] };
  }

  function persist() {
    try {
      save(JSON.stringify(state));
    } catch {
      // the events stay in memory and can still be sent
    }
  }

  function add(name: string, event: { path?: string; props?: Props }, at: number) {
    state.queue.push({ id: uuid(), name, occurred_at: new Date(at).toISOString(), session_id: state.session!.id, ...event });
    if (state.queue.length > MAX_QUEUED) state.queue.splice(0, state.queue.length - MAX_QUEUED);
  }

  function continueSession(at: number) {
    // a clock set backwards also starts a new session, rather than stretching one out
    const idle = state.session ? at - state.session.lastAt : Infinity;
    if (idle >= 0 && idle <= SESSION_GAP_MS) {
      state.session!.lastAt = at;
      return;
    }
    state.session = { id: uuid(), lastAt: at };
    // people who played before this version also get a new install ID, so flag them for the retention numbers
    add('session_started', { props: isFirstSession ? { first: true, existing_player: existingPlayer() } : { first: false } }, at);
    isFirstSession = false;
  }

  function schedule(delay: number) {
    timer ??= setTimeout(() => {
      timer = null;
      void flush();
    }, delay);
  }

  function sendSoon() {
    if (state.queue.length >= FLUSH_AT && now() >= retryAt) void flush();
    else schedule(FLUSH_DELAY_MS);
  }

  async function drain() {
    while (state.queue.length > 0) {
      const events = state.queue.slice(0, BATCH_SIZE);
      let status = 0;
      try {
        status = await send({ visitor_id: state.installId, sent_at: new Date(now()).toISOString(), events });
      } catch {
        // offline
      }
      // 400 and 413 can never succeed; everything else is worth another try
      if (status !== 200 && status !== 400 && status !== 413) {
        retryAt = now() + RETRY_DELAY_MS;
        return schedule(RETRY_DELAY_MS);
      }
      retryAt = 0;
      const done = new Set(events.map((e) => e.id));
      state.queue = state.queue.filter((e) => !done.has(e.id));
      persist();
    }
  }

  function flush(): Promise<void> {
    if (timer) clearTimeout(timer);
    timer = null;
    sending ??= drain().finally(() => {
      sending = null;
    });
    return sending;
  }

  return {
    track(name: string, event: { path?: string; props?: Props } = {}) {
      const at = now();
      continueSession(at);
      add(name, event, at);
      persist();
      sendSoon();
    },
    // the app came to the front
    resume() {
      continueSession(now());
      persist();
      void flush();
    },
    flush,
  };
}
