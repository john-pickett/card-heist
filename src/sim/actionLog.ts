import { useSneakInStore } from '../store/sneakInStore';
import { useReckoningStore } from '../store/vaultStore';
import { useEscapeStore } from '../store/escapeStore';
import { Card } from '../types/card';
import { cardLabel } from '../utils/cardLabel';
import { SimClock } from './clock';

// What a bot did in one act, step by step, so a clip can replay it by touch in the app.
// Cards are named by rank and suit: instance ids come from module counters and differ between runs.
export type ClipStore = 'sneakIn' | 'vault' | 'escape';

export interface LoggedAction {
  store: ClipStore;
  action: string;
  args: unknown[];
  // Sim clock ms since the act started, the bot's modeled pace
  t: number;
  // What the act looks like afterwards; the recorder checks the app shows the same
  after: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyStore = { getState: () => any; setState: (partial: any) => void };

const STORES: Record<ClipStore, AnyStore> = {
  sneakIn: useSneakInStore,
  vault: useReckoningStore,
  escape: useEscapeStore,
};

// Actions the screens run on their own (timers, auto-flip, clearing toasts): logged, then replayed by waiting
export const SCREEN_DRIVEN: Record<ClipStore, string[]> = {
  sneakIn: ['timeoutGame'],
  vault: ['flipCard'],
  escape: ['runPoliceTurn', 'clearError', 'clearInfo'],
};

function findCard(state: unknown, instanceId: string): Card | null {
  const seen = new Set<unknown>();
  const walk = (node: unknown): Card | null => {
    if (!node || typeof node !== 'object' || seen.has(node)) return null;
    seen.add(node);
    const n = node as { instanceId?: string; card?: Card };
    if (n.instanceId === instanceId && n.card) return n.card;
    for (const v of Object.values(node)) {
      const hit = walk(v);
      if (hit) return hit;
    }
    return null;
  };
  return walk(state);
}

function describeArg(state: unknown, arg: unknown): unknown {
  if (typeof arg === 'string') {
    const card = findCard(state, arg);
    return card ? { card: cardLabel(card) } : arg;
  }
  if (arg && typeof arg === 'object' && 'card' in arg && 'instanceId' in arg) {
    return { card: cardLabel((arg as { card: Card }).card) };
  }
  return arg;
}

export function snapshot(store: ClipStore): string {
  const s = STORES[store].getState();
  switch (store) {
    case 'sneakIn':
      return [
        s.phase,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        s.areas.map((a: any) => `${a.target}:${a.cards.map((c: any) => cardLabel(c.card)).join('+')}${a.isSolved ? '✓' : ''}`).join(' '),
      ].join(' | ');
    case 'vault':
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return [s.phase, s.currentCard ? cardLabel(s.currentCard) : '-', s.vaults.map((v: any) => `${v.sum}/${v.target}${v.isBusted ? 'X' : v.isStood ? 'S' : ''}`).join(' ')].join(' | ');
    case 'escape':
      return [
        s.phase,
        `turn ${s.turnsPlayed} you ${s.playerPosition} cops ${s.policePosition} alert ${s.policeAlertLevel}`,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        s.playerHand.map((c: any) => cardLabel(c.card)).join(' '),
      ].join(' | ');
  }
}

// Logs every action a bot calls on the act stores while fn runs; nested calls inside an action are not logged
export function recordActions<T>(clock: SimClock, fn: () => T): { result: T; actions: LoggedAction[] } {
  const actions: LoggedAction[] = [];
  const restores: (() => void)[] = [];
  let depth = 0;
  let actStart = clock.now();
  for (const [name, store] of Object.entries(STORES) as [ClipStore, AnyStore][]) {
    const state = store.getState();
    const originals: Record<string, (...args: unknown[]) => unknown> = {};
    for (const [key, value] of Object.entries(state)) {
      if (typeof value !== 'function') continue;
      originals[key] = value as (...args: unknown[]) => unknown;
      const wrapped = (...args: unknown[]) => {
        if (depth > 0) return originals[key](...args);
        const described = args.map(a => describeArg(store.getState(), a));
        depth++;
        try {
          return originals[key](...args);
        } finally {
          depth--;
          if (key === 'initGame') actStart = clock.now();
          actions.push({ store: name, action: key, args: described, t: clock.now() - actStart, after: snapshot(name) });
        }
      };
      store.setState({ [key]: wrapped });
    }
    restores.push(() => store.setState(originals));
  }
  try {
    return { result: fn(), actions };
  } finally {
    restores.forEach(r => r());
  }
}
