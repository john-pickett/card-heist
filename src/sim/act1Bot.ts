import { useSneakInStore } from '../store/sneakInStore';
import { AreaId, SneakInCard } from '../types/sneakin';
import { ACT1_TIME_LIMIT_MS } from '../utils/heistPayout';
import { SimClock } from './clock';
import { botRandom, jitter } from './rng';
import { Act1Profile } from './profiles';

export interface Act1BotResult {
  completed: boolean;
  timedOut: boolean;
  placements: number;
  backtracks: number;
}

interface Frame {
  candidates: SneakInCard[][];
  idx: number;
  rescanAt: number;
  scanMs: number;
}


const cardValue = (c: SneakInCard) => parseInt(c.card.rank, 10);
const store = () => useSneakInStore.getState();

export function findCombos(hand: SneakInCard[], target: number): SneakInCard[][] {
  const out: SneakInCard[][] = [];
  const seen = new Set<string>();
  const push = (cards: SneakInCard[]) => {
    const key = cards.map(cardValue).sort((a, b) => a - b).join(',');
    if (seen.has(key)) return;
    seen.add(key);
    out.push(cards);
  };
  for (let i = 0; i < hand.length; i++) {
    for (let j = i + 1; j < hand.length; j++) {
      if (cardValue(hand[i]) + cardValue(hand[j]) === target) push([hand[i], hand[j]]);
    }
  }
  for (let i = 0; i < hand.length; i++) {
    for (let j = i + 1; j < hand.length; j++) {
      for (let k = j + 1; k < hand.length; k++) {
        if (cardValue(hand[i]) + cardValue(hand[j]) + cardValue(hand[k]) === target) {
          push([hand[i], hand[j], hand[k]]);
        }
      }
    }
  }
  return out;
}

export function canSolve(values: number[], targets: number[]): boolean {
  if (targets.length === 0) return true;
  const [target, ...rest] = targets;
  const n = values.length;
  const without = (...idx: number[]) => values.filter((_, i) => !idx.includes(i));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const pair = values[i] + values[j];
      if (pair === target && canSolve(without(i, j), rest)) return true;
      for (let k = j + 1; k < n; k++) {
        if (pair + values[k] === target && canSolve(without(i, j, k), rest)) return true;
      }
    }
  }
  return false;
}

function shuffleInPlace<T>(items: T[]): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(botRandom() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
}

function containsValues(cards: SneakInCard[], required: number[]): boolean {
  const pool = cards.map(cardValue);
  return required.every(v => {
    const idx = pool.indexOf(v);
    if (idx === -1) return false;
    pool.splice(idx, 1);
    return true;
  });
}

export function playAct1(profile: Act1Profile, clock: SimClock): Act1BotResult {
  const result: Act1BotResult = {
    completed: false,
    timedOut: false,
    placements: 0,
    backtracks: 0,
  };

  const remainingMs = () => {
    const s = store();
    if (s.startTime === null) return Infinity;
    return ACT1_TIME_LIMIT_MS + s.timeBonusMs - (clock.now() - s.startTime);
  };

  const spend = (ms: number): boolean => {
    if (result.timedOut) return false;
    const cost = jitter(ms);
    const left = remainingMs();
    if (cost >= left) {
      clock.advance(left);
      store().timeoutGame();
      result.timedOut = true;
      return false;
    }
    clock.advance(cost);
    return true;
  };

  const hints = new Map<number, { values: number[] }>();
  const knuckles = store().knucklesHints;
  if (knuckles) {
    for (const [area, card] of Object.entries(knuckles)) {
      if (card) hints.set(Number(area), { values: [cardValue(card)] });
    }
  }

  const frames: (Frame | null)[] = [];
  let area = 0;
  while (area < 4 && store().areas[area].isSolved) {
    frames.push({ candidates: [], idx: 0, rescanAt: -1, scanMs: 0 });
    area++;
  }

  const buildFrame = (areaId: number): Frame | null => {
    const s = store();
    const target = s.areas[areaId].target;
    let candidates = findCombos(s.hand, target);
    if (profile.randomOrder) shuffleInPlace(candidates);

    // Knuckles' Field Notebook can hint an area after a failed combo
    const noted = s.knucklesHints?.[areaId as AreaId];
    if (noted && !hints.has(areaId)) hints.set(areaId, { values: [cardValue(noted)] });
    const hint = hints.get(areaId);
    if (hint) {
      const matching = candidates.filter(c => containsValues(c, hint.values));
      const others = candidates.filter(c => !containsValues(c, hint.values));
      candidates = [...matching, ...others];
    }

    const found: SneakInCard[][] = [];
    const missed: SneakInCard[][] = [];
    for (const c of candidates) {
      if (!hint && botRandom() < profile.missChance) missed.push(c);
      else found.push(c);
    }

    const baseScan = profile.scanMsPerCard * s.hand.length;
    const scanMs = hint ? baseScan * 0.5 : baseScan;
    if (!spend(scanMs)) return null;
    return {
      candidates: [...found, ...missed],
      idx: 0,
      rescanAt: missed.length > 0 ? found.length : -1,
      scanMs: baseScan,
    };
  };

  while (!result.timedOut && area < 4) {
    const phase = store().phase;
    if (phase === 'done' || phase === 'timeout') break;

    let frame = frames[area];
    if (!frame) {
      frame = buildFrame(area);
      if (!frame) break;
      frames[area] = frame;
    }

    let chosen: SneakInCard[] | null = null;
    while (frame.idx < frame.candidates.length) {
      if (frame.idx === frame.rescanAt && !spend(frame.scanMs)) break;
      const candidate = frame.candidates[frame.idx++];
      if (profile.lookahead === 'none' || area === 3) {
        chosen = candidate;
        break;
      }
      const s = store();
      const laterTargets = s.areas.slice(area + 1).map(a => a.target);
      const checked = profile.lookahead === 'next' ? laterTargets.slice(0, 1) : laterTargets;
      if (!spend(profile.lookaheadMsPerArea * checked.length)) break;
      const ids = new Set(candidate.map(c => c.instanceId));
      const remaining = s.hand.filter(c => !ids.has(c.instanceId)).map(cardValue);
      if (canSolve(remaining, checked)) {
        chosen = candidate;
        break;
      }
    }
    if (result.timedOut) break;

    if (!chosen) {
      frames.length = area;
      if (area === 0) {
        spend(remainingMs());
        break;
      }
      area -= 1;
      if (!spend(profile.placeMs)) break;
      store().returnAreaToHand(area as AreaId);
      result.backtracks++;
      continue;
    }

    if (chosen.length === 3 && !spend(profile.threeCardExtraMs)) break;
    for (const card of chosen) {
      if (!spend(profile.placeMs)) break;
      store().selectCard(card, 'hand');
      store().placeOnArea(area as AreaId);
      result.placements++;
    }
    if (result.timedOut) break;
    area += 1;
  }

  result.completed = store().phase === 'done';
  return result;
}
