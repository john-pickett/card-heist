import { botRandom } from './rng';
import { createDeck } from '../data/deck';
import { useTumblersStore } from '../store/tumblersStore';
import { Card } from '../types/card';
import { TumblerSafe } from '../types/tumblers';
import { betterCall, callOdds, CallOdds, hiLoValue, safeBag, tumblersScore } from '../utils/tumblerRules';
import { TumblersProfile } from './profiles';

export interface TumblersBotResult {
  score: number;
  calls: number;
  rightCalls: number;
  cracked: number;
  jammed: number;
}

const store = () => useTumblersStore.getState();
const FULL_DECK = createDeck();
// Average play puts a call on its deepest safe only when it is at least this safe
const SURE_THING = 0.7;

// Every call is made against a fresh deck's odds; counting the few flipped cards barely moves them
function naiveOdds(current: Card): CallOdds {
  return callOdds(current, FULL_DECK.filter(c => c.id !== current.id));
}

const bestChance = (odds: CallOdds) => Math.max(odds.higher, odds.lower);

type Move = { kind: 'call' | 'bank'; safe: TumblerSafe };

// Perfect play, solved exactly: each safe is its click count while open, or -1 once closed
const CLOSED = -1;
const optimalMemo = new Map<string, number>();

function nextCardChance(current: number, next: number): number {
  return (4 - (next === current ? 1 : 0)) / 51;
}

function bestFuture(ladders: number[][], current: number, codes: number[]): number {
  if (codes.every(c => c === CLOSED)) return 0;
  const key = `${ladders.map(l => l.join('.')).join('|')}#${current}#${codes.join(',')}`;
  const cached = optimalMemo.get(key);
  if (cached !== undefined) return cached;
  let best = -Infinity;
  codes.forEach((clicks, i) => {
    if (clicks === CLOSED) return;
    best = Math.max(best, moveValue(ladders, current, codes, i, 'bank'));
    best = Math.max(best, moveValue(ladders, current, codes, i, 'call'));
  });
  optimalMemo.set(key, best);
  return best;
}

function moveValue(ladders: number[][], current: number, codes: number[], safe: number, kind: Move['kind']): number {
  const clicks = codes[safe];
  const ladder = ladders[safe];
  const closeSafe = codes.map((c, i) => (i === safe ? CLOSED : c));
  if (kind === 'bank') return (clicks === 0 ? 0 : ladder[clicks - 1]) + bestFuture(ladders, current, closeSafe);
  let higher = 0;
  let lower = 0;
  for (let next = 1; next <= 13; next++) {
    const chance = nextCardChance(current, next);
    const jammed = chance * bestFuture(ladders, next, closeSafe);
    const clicked =
      clicks + 1 === ladder.length
        ? chance * (ladder[ladder.length - 1] + bestFuture(ladders, next, closeSafe))
        : chance * bestFuture(ladders, next, codes.map((c, i) => (i === safe ? clicks + 1 : c)));
    higher += next > current ? clicked : jammed;
    lower += next < current ? clicked : jammed;
  }
  return Math.max(higher, lower);
}

function optimalMove(open: TumblerSafe[], current: Card): Move {
  const { safes } = store();
  const ladders = safes.map(s => s.ladder);
  const codes = safes.map(s => (s.status === 'open' ? s.clicks : CLOSED));
  const value = hiLoValue(current);
  let best: Move = { kind: 'call', safe: open[0] };
  let bestValue = -Infinity;
  for (const safe of open) {
    for (const kind of ['call', 'bank'] as const) {
      const v = moveValue(ladders, value, codes, safes.indexOf(safe), kind);
      if (v > bestValue) {
        best = { kind, safe };
        bestValue = v;
      }
    }
  }
  return best;
}

function chooseMove(open: TumblerSafe[], profile: TumblersProfile, odds: CallOdds, current: Card): Move {
  const chance = bestChance(odds);
  switch (profile.strategy) {
    case 'naive': {
      const ready = open.find(s => s.clicks >= profile.bankAt);
      if (ready) return { kind: 'bank', safe: ready };
      return { kind: 'call', safe: open[Math.floor(botRandom() * open.length)] };
    }
    case 'one-step': {
      const ready = open.find(s => s.clicks > 0 && chance * s.ladder[s.clicks] < safeBag(s));
      if (ready) return { kind: 'bank', safe: ready };
      const byClicks = [...open].sort((a, b) => a.clicks - b.clicks);
      return { kind: 'call', safe: chance >= SURE_THING ? byClicks[byClicks.length - 1] : byClicks[0] };
    }
    case 'optimal':
      return optimalMove(open, current);
  }
}

export function playTumblers(profile: TumblersProfile): TumblersBotResult {
  while (store().phase === 'calling') {
    const { safes, current } = store();
    const open = safes.filter(s => s.status === 'open');
    if (open.length === 0 || !current) break;
    const odds = naiveOdds(current.card);

    const move = chooseMove(open, profile, odds, current.card);
    if (move.kind === 'bank') store().bankSafe(move.safe.id);
    else store().callSafe(move.safe.id, betterCall(odds));
  }
  const { safes, calls, rightCalls } = store();
  return {
    score: tumblersScore(safes),
    calls,
    rightCalls,
    cracked: safes.filter(s => s.status === 'cracked').length,
    jammed: safes.filter(s => s.status === 'jammed').length,
  };
}
