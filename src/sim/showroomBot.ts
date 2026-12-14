import { showroomRemainingMs, useShowroomStore } from '../store/showroomStore';
import { Rank } from '../types/card';
import { SimClock } from './clock';
import { botRandom, jitter } from './rng';
import { ShowroomProfile } from './profiles';

export interface ShowroomBotResult {
  completed: boolean;
  timedOut: boolean;
  tripped: boolean;
  flips: number;
  mismatches: number;
}

const MAX_FLIPS = 400;
const MIRROR_MIN_HIDDEN = 8;
// The screen shows a mismatch for 900ms before flipping it back
const MISMATCH_LOOK_MS = 900;

const store = () => useShowroomStore.getState();

export function playShowroom(profile: ShowroomProfile, clock: SimClock): ShowroomBotResult {
  // What the player believes sits under each face-down card
  const memory = new Map<string, Rank>();
  const remember = (id: string, rank: Rank) => {
    if (botRandom() < profile.memory) memory.set(id, rank);
  };
  for (const c of store().cards) {
    if (c.known) memory.set(c.instanceId, c.card.rank);
    else if (store().magpieActive || store().penlightActive) remember(c.instanceId, c.card.rank);
  }

  const live = () => store().phase === 'idle' || store().phase === 'playing';

  const tick = (ms: number) => {
    clock.advance(jitter(ms));
    if (store().phase === 'playing' && showroomRemainingMs(store(), clock.now()) <= 0) store().timeoutGame();
  };

  const unmatched = () => store().cards.filter(c => !c.matched);
  const pickUnknown = (exclude: string[]) => {
    const pool = unmatched().filter(c => !memory.has(c.instanceId) && !exclude.includes(c.instanceId));
    const from = pool.length > 0 ? pool : unmatched().filter(c => !exclude.includes(c.instanceId));
    return from[Math.floor(botRandom() * from.length)]?.instanceId ?? null;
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
    if (hidden >= MIRROR_MIN_HIDDEN && store().phase === 'playing') {
      if (store().activatePocketMirror()) {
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
  };
}
