import { useInventoryStore } from '../store/inventoryStore';
import { showroomRemainingMs, useShowroomStore } from '../store/showroomStore';
import { Rank } from '../types/card';
import { SimClock } from './clock';
import { jitter } from './rng';
import { ShowroomProfile } from './profiles';

export interface ShowroomBotResult {
  completed: boolean;
  timedOut: boolean;
  tripped: boolean;
  flips: number;
  mismatches: number;
  toolsUsed: string[];
}

const MAX_FLIPS = 400;
const TIME_FREEZE_AT_MS = 25_000;
const FALSE_ALARM_AT_MS = 15_000;
const PENLIGHT_MIN_HIDDEN = 8;
// The screen shows a mismatch for 900ms before flipping it back
const MISMATCH_LOOK_MS = 900;

const store = () => useShowroomStore.getState();

function owns(itemId: string): boolean {
  return useInventoryStore.getState().items.some(e => e.itemId === itemId && e.quantity > 0);
}

export function playShowroom(profile: ShowroomProfile, clock: SimClock): ShowroomBotResult {
  const toolsUsed: string[] = [];
  // What the player believes sits under each face-down card
  const memory = new Map<string, Rank>();
  const remember = (id: string, rank: Rank) => {
    if (Math.random() < profile.memory) memory.set(id, rank);
  };
  for (const c of store().cards) {
    if (c.known) memory.set(c.instanceId, c.card.rank);
    else if (store().magpieActive) remember(c.instanceId, c.card.rank);
  }

  const useTool = (id: string, apply: () => boolean) => {
    if (owns(id) && apply()) {
      useInventoryStore.getState().removeItem(id);
      toolsUsed.push(id);
      return true;
    }
    return false;
  };

  const live = () => store().phase === 'idle' || store().phase === 'playing';

  const tick = (ms: number) => {
    clock.advance(jitter(ms));
    const s = store();
    if (s.freezeUntilMs !== null && clock.now() >= s.freezeUntilMs) store().endTimeFreeze();
    const remaining = showroomRemainingMs(store(), clock.now());
    if (store().phase === 'playing') {
      if (remaining <= TIME_FREEZE_AT_MS && store().freezeUntilMs === null) useTool('time-freeze', () => store().activateTimeFreeze());
      if (remaining <= FALSE_ALARM_AT_MS) useTool('false-alarm', () => store().activateFalseAlarm());
      if (showroomRemainingMs(store(), clock.now()) <= 0) store().timeoutGame();
    }
  };

  const unmatched = () => store().cards.filter(c => !c.matched);
  const pickUnknown = (exclude: string[]) => {
    const pool = unmatched().filter(c => !memory.has(c.instanceId) && !exclude.includes(c.instanceId));
    const from = pool.length > 0 ? pool : unmatched().filter(c => !exclude.includes(c.instanceId));
    return from[Math.floor(Math.random() * from.length)]?.instanceId ?? null;
  };
  const knownTwin = (rank: Rank, except: string) =>
    unmatched().find(c => c.instanceId !== except && memory.get(c.instanceId) === rank)?.instanceId ?? null;

  const flip = (id: string) => {
    store().flipCard(id);
    tick(profile.flipMs);
    const card = store().cards.find(c => c.instanceId === id)!;
    remember(id, card.card.rank);
    return card;
  };

  let flips = 0;
  while (live() && flips < MAX_FLIPS) {
    if (store().mismatch) store().clearMismatch();
    const hidden = unmatched().filter(c => !memory.has(c.instanceId)).length;
    if (hidden >= PENLIGHT_MIN_HIDDEN && store().phase === 'playing') {
      if (store().activatePocketMirror() || useTool('penlight', () => store().activatePenlight())) {
        for (const c of unmatched()) remember(c.instanceId, c.card.rank);
      }
    }

    const knownPair = unmatched().find(c => {
      const rank = memory.get(c.instanceId);
      return rank !== undefined && knownTwin(rank, c.instanceId) !== null;
    });
    const firstId = knownPair?.instanceId ?? pickUnknown([]);
    if (!firstId) break;
    const first = flip(firstId);
    flips++;
    if (!live()) break;

    const secondId = knownTwin(first.card.rank, firstId) ?? pickUnknown([firstId]);
    if (!secondId) break;
    const second = flip(secondId);
    flips++;
    if (first.card.rank === second.card.rank) {
      memory.delete(firstId);
      memory.delete(secondId);
    } else {
      tick(MISMATCH_LOOK_MS);
    }
  }

  const phase = store().phase;
  return {
    completed: phase === 'done',
    timedOut: phase === 'timeout',
    tripped: phase === 'tripped',
    flips,
    mismatches: store().mismatches,
    toolsUsed,
  };
}
