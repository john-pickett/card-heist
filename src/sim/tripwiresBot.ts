import { tripwiresRemainingMs, useTripwiresStore } from '../store/tripwiresStore';
import { TripwiresState } from '../types/tripwires';
import {
  COVERED_BY,
  isMatch,
  isUncovered,
  playableSlots,
  SENSOR_SLOTS,
  sensorsDown,
  tripwiresScore,
  uncoveredSlots,
} from '../utils/tripwiresRules';
import { SimClock } from './clock';
import { TripwiresProfile } from './profiles';
import { botRandom, jitter } from './rng';

export interface TripwiresBotResult {
  completed: boolean;
  timedOut: boolean;
  score: number;
  sensors: number;
  cleared: number;
  elapsedMs: number | null;
  // Ms left on the clock at the end (0 on a timeout)
  remainingMs: number;
}

const store = () => useTripwiresStore.getState();

const MAX_PLAN_DEPTH = 12;

type Board = Pick<TripwiresState, 'tableau' | 'faceUp' | 'discard' | 'bypassActive'>;

// Cards this clear would free up to play next
function opened(tableau: Board['tableau'], slot: number): number {
  const next = tableau.map((c, i) => (i === slot ? null : c));
  return COVERED_BY.reduce((n, covers, i) => n + (covers.includes(slot) && next[i] !== null && isUncovered(next, i) ? 1 : 0), 0);
}

const sensorValue = (slot: number) => (SENSOR_SLOTS.includes(slot) ? 3 : 0);

// One step ahead: what this clear opens up next
function greedyPick(board: Board, options: number[]): number {
  let best = options[0];
  let bestScore = -Infinity;
  for (const slot of options) {
    const after = { ...board, tableau: board.tableau.map((c, i) => (i === slot ? null : c)), discard: [...board.discard, board.tableau[slot]!] };
    const next = playableSlots(after).filter(s => board.faceUp[s]).length;
    const score = next + opened(board.tableau, slot) * 2 + sensorValue(slot);
    if (score > bestScore) {
      best = slot;
      bestScore = score;
    }
  }
  return best;
}

// Search the face-up cards for the longest run of clears, counting cards it turns over and sensors it takes
function planPick(board: Board, options: number[]): number {
  let best = options[0];
  let bestScore = -Infinity;
  const search = (tableau: Board['tableau'], top: Board['discard'][number], depth: number, value: number): number => {
    let deepest = value;
    if (depth >= MAX_PLAN_DEPTH) return deepest;
    for (const slot of uncoveredSlots(tableau)) {
      if (!board.faceUp[slot] || !isMatch(tableau[slot]!.card, top.card, board.bypassActive)) continue;
      const next = tableau.map((c, i) => (i === slot ? null : c));
      // A freed card might match too, so it's worth almost a clear
      deepest = Math.max(deepest, search(next, tableau[slot]!, depth + 1, value + 1 + opened(tableau, slot) * 0.8 + sensorValue(slot)));
    }
    return deepest;
  };
  for (const slot of options) {
    const next = board.tableau.map((c, i) => (i === slot ? null : c));
    const score = search(next, board.tableau[slot]!, 1, 1 + opened(board.tableau, slot) * 0.8 + sensorValue(slot));
    if (score > bestScore) {
      best = slot;
      bestScore = score;
    }
  }
  return best;
}

function chooseClear(profile: TripwiresProfile, options: number[]): number {
  const s = store();
  if (profile.strategy === 'random') return options[Math.floor(botRandom() * options.length)];
  if (profile.strategy === 'greedy') return greedyPick(s, options);
  return planPick(s, options);
}

export function playTripwires(profile: TripwiresProfile, clock: SimClock): TripwiresBotResult {
  while (store().phase === 'idle' || store().phase === 'playing') {
    clock.advance(jitter(profile.actionMs));
    if (store().phase === 'playing' && tripwiresRemainingMs(store(), clock.now()) <= 0) {
      store().timeoutGame();
      break;
    }
    const options = playableSlots(store());
    const missed = options.length > 0 && store().stock.length > 0 && botRandom() < profile.missChance;
    if (options.length > 0 && !missed) {
      store().clearCard(chooseClear(profile, options));
      continue;
    }
    if (!store().drawCard()) break;
  }

  const s = store();
  return {
    completed: s.phase === 'done',
    timedOut: s.phase === 'timeout',
    score: tripwiresScore(s),
    sensors: sensorsDown(s.tableau),
    cleared: s.cleared,
    elapsedMs: s.startTime !== null && s.endTime !== null ? s.endTime - s.startTime : null,
    remainingMs: s.phase === 'timeout' ? 0 : tripwiresRemainingMs(s, s.endTime ?? clock.now()),
  };
}
