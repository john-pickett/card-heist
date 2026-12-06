import { useInventoryStore } from '../store/inventoryStore';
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
import { jitter } from './rng';

export interface TripwiresBotResult {
  completed: boolean;
  timedOut: boolean;
  score: number;
  sensors: number;
  cleared: number;
  elapsedMs: number | null;
  // Ms left on the clock at the end (0 on a timeout)
  remainingMs: number;
  toolsUsed: string[];
}

const store = () => useTripwiresStore.getState();
const owns = (id: string) => useInventoryStore.getState().items.some(e => e.itemId === id && e.quantity > 0);

const MAX_PLAN_DEPTH = 12;
// Time-saving tools come out when the clock is this low
const LOW_CLOCK_MS = 12_000;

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
  if (profile.strategy === 'random') return options[Math.floor(Math.random() * options.length)];
  if (profile.strategy === 'greedy') return greedyPick(s, options);
  return planPick(s, options);
}

// Spare Key is left alone: setting a card aside needs a plan this bot doesn't make
export function playTripwires(profile: TripwiresProfile, clock: SimClock): TripwiresBotResult {
  const toolsUsed: string[] = [];
  const useTool = (id: string, apply: () => boolean) => {
    if (owns(id) && apply()) {
      useInventoryStore.getState().removeItem(id);
      toolsUsed.push(id);
    }
  };
  useTool('thermal-goggles', () => store().activateThermalGoggles(1));

  while (store().phase === 'idle' || store().phase === 'playing') {
    clock.advance(jitter(profile.actionMs));
    if (store().freezeUntilMs !== null && clock.now() >= store().freezeUntilMs!) store().endTimeFreeze();
    if (store().phase === 'playing') {
      if (tripwiresRemainingMs(store(), clock.now()) < LOW_CLOCK_MS) {
        if (store().freezeUntilMs === null) useTool('time-freeze', () => store().activateTimeFreeze());
        useTool('false-alarm', () => store().activateFalseAlarm());
      }
      if (store().freezeUntilMs === null && tripwiresRemainingMs(store(), clock.now()) <= 0) {
        store().timeoutGame();
        break;
      }
    }
    const options = playableSlots(store());
    const missed = options.length > 0 && store().stock.length > 0 && Math.random() < profile.missChance;
    if (options.length > 0 && !missed) {
      store().clearCard(chooseClear(profile, options));
      continue;
    }
    // Stuck near the end of the pile: cut a sensor loose if one is open
    if (options.length === 0 && store().stock.length <= 2) {
      const sensor = SENSOR_SLOTS.find(slot => isUncovered(store().tableau, slot));
      const target = sensor ?? uncoveredSlots(store().tableau).sort((a, b) => COVERED_BY[a].length - COVERED_BY[b].length)[0];
      if (target !== undefined) useTool('wire-cutters', () => store().activateWireCutters(target));
      if (store().phase !== 'idle' && store().phase !== 'playing') break;
      if (playableSlots(store()).length > 0) continue;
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
    toolsUsed,
  };
}
