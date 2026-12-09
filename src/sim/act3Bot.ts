import {
  ESCAPE_EXIT_POSITION,
  ESCAPE_POLICE_ALERT_THRESHOLD,
  getEscapePoliceAutoMoveChancePct,
} from '../constants/escapeBalance';
import { createDeck } from '../data/deck';
import { useEscapeStore } from '../store/escapeStore';
import { useInventoryStore } from '../store/inventoryStore';
import { Card, Rank } from '../types/card';
import { EscapeCard } from '../types/escape';
import { Act3Profile } from './profiles';

export interface Act3BotResult {
  won: boolean;
  turns: number;
  melds: number;
  fourCardMelds: number;
  discardTurns: number;
  cardsDiscarded: number;
  toolsUsed: string[];
  hitTurnLimit: boolean;
}

const MAX_STEPS = 400;
const MC_SAMPLES = 60;
const MAX_DISCARD = 6;
const RANK_ORDER: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const rankIdx = (c: Card) => RANK_ORDER.indexOf(c.rank);

const store = () => useEscapeStore.getState();

function owns(itemId: string): boolean {
  return useInventoryStore.getState().items.some(e => e.itemId === itemId && e.quantity > 0);
}

export function meldType(cards: Card[]): 'set' | 'run' | null {
  if (cards.length < 3 || cards.length > 4) return null;
  if (cards.every(c => c.rank === cards[0].rank)) return 'set';
  const idx = cards.map(rankIdx).sort((a, b) => a - b);
  return idx.every((v, i) => i === 0 || v === idx[i - 1] + 1) ? 'run' : null;
}

export function findMelds<T extends { card: Card }>(hand: T[]): T[][] {
  const out: T[][] = [];
  const n = hand.length;
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      for (let c = b + 1; c < n; c++) {
        const three = [hand[a], hand[b], hand[c]];
        if (meldType(three.map(x => x.card))) out.push(three);
        for (let d = c + 1; d < n; d++) {
          const four = [...three, hand[d]];
          if (meldType(four.map(x => x.card))) out.push(four);
        }
      }
    }
  }
  return out;
}

function hasMeld(cards: Card[]): { any: boolean; four: boolean } {
  const melds = findMelds(cards.map(card => ({ card })));
  return { any: melds.length > 0, four: melds.some(m => m.length === 4) };
}

export function usefulness(card: Card, hand: Card[]): number {
  let score = 0;
  for (const other of hand) {
    if (other === card) continue;
    const diff = Math.abs(rankIdx(other) - rankIdx(card));
    if (diff === 0) score += 2;
    else if (diff === 1) score += 1.5;
    else if (diff === 2) score += 0.75;
  }
  return score;
}

function byUsefulness(hand: EscapeCard[]): EscapeCard[] {
  const cards = hand.map(h => h.card);
  return [...hand].sort((a, b) => usefulness(a.card, cards) - usefulness(b.card, cards));
}

function sample<T>(pool: T[], k: number): T[] {
  const copy = [...pool];
  for (let i = 0; i < k && i < copy.length; i++) {
    const j = i + Math.floor(Math.random() * (copy.length - i));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, k);
}

function unseenCards(): Card[] {
  const s = store();
  const known = new Set([...s.playerHand, ...s.outOfPlay].map(ec => ec.card.id));
  const unseen = createDeck().filter(c => !known.has(c.id));
  if (unseen.length >= MAX_DISCARD) return unseen;
  const inHand = new Set(s.playerHand.map(ec => ec.card.id));
  return createDeck().filter(c => !inHand.has(c.id));
}

function chooseDiscard(profile: Act3Profile, hand: EscapeCard[]): EscapeCard[] {
  const sorted = byUsefulness(hand);
  const cards = hand.map(h => h.card);

  if (profile.discardPolicy === 'random') {
    const k = 1 + Math.floor(Math.random() * 3);
    return sample(sorted.slice(0, 4), k);
  }

  if (profile.discardPolicy === 'dead-cards') {
    const dead = sorted.filter(h => usefulness(h.card, cards) === 0);
    return dead.length > 0 ? dead.slice(0, MAX_DISCARD) : sorted.slice(0, 1);
  }

  const pool = unseenCards();
  let best = sorted.slice(0, 1);
  let bestScore = -1;
  for (let k = 1; k <= MAX_DISCARD; k++) {
    const keep = sorted.slice(k).map(h => h.card);
    let score = 0;
    for (let i = 0; i < MC_SAMPLES; i++) {
      const result = hasMeld([...keep, ...sample(pool, k)]);
      if (result.any) score += 1;
      if (result.four) score += 0.5;
    }
    if (score > bestScore) {
      bestScore = score;
      best = sorted.slice(0, k);
    }
  }
  return best;
}

function chooseMeld(profile: Act3Profile, hand: EscapeCard[]): EscapeCard[] | null {
  const hideRuns = Math.random() < profile.missRunChance;
  const hideFours = Math.random() < profile.missFourChance;
  const visible = findMelds(hand).filter(m => {
    if (hideFours && m.length === 4) return false;
    if (hideRuns && meldType(m.map(x => x.card)) === 'run') return false;
    return true;
  });
  if (visible.length === 0) return null;
  const longest = Math.max(...visible.map(m => m.length));
  const scoreRemaining = (meld: EscapeCard[]) => {
    const ids = new Set(meld.map(m => m.instanceId));
    const rest = hand.filter(h => !ids.has(h.instanceId)).map(h => h.card);
    return rest.reduce((sum, c) => sum + usefulness(c, rest), 0);
  };
  return visible
    .filter(m => m.length === longest)
    .reduce((a, b) => (scoreRemaining(b) > scoreRemaining(a) ? b : a));
}

// Worst-case projection of whether this action ends in capture.
export function projectCaught(advance: number, smokeBomb: boolean): boolean {
  const s = store();
  const newPlayer = s.playerPosition - advance;
  if (newPlayer <= ESCAPE_EXIT_POSITION) return false;
  const alert = Math.min(ESCAPE_POLICE_ALERT_THRESHOLD, s.policeAlertLevel + 1);
  const police = alert >= ESCAPE_POLICE_ALERT_THRESHOLD ? Math.max(newPlayer, s.policePosition - 1) : s.policePosition;
  if (police <= newPlayer) return true;
  const autoMove = !smokeBomb && getEscapePoliceAutoMoveChancePct(s.turnsPlayed + 1) > 0;
  return autoMove && police - 1 <= newPlayer;
}

export function playAct3(profile: Act3Profile): Act3BotResult {
  const result: Act3BotResult = {
    won: false,
    turns: 0,
    melds: 0,
    fourCardMelds: 0,
    discardTurns: 0,
    cardsDiscarded: 0,
    toolsUsed: [],
    hitTurnLimit: false,
  };
  const consume = (itemId: string) => {
    useInventoryStore.getState().removeItem(itemId);
    result.toolsUsed.push(itemId);
  };

  let step = 0;
  for (; step < MAX_STEPS; step++) {
    const s = store();
    if (s.phase === 'won' || s.phase === 'lost') break;
    if (s.phase === 'police_thinking') {
      store().runPoliceTurn();
      continue;
    }
    if (s.phase === 'awaiting_continue') {
      store().endPoliceTurn();
      continue;
    }
    if (s.phase === 'marked_return') {
      store().returnMarkedCard(byUsefulness(s.playerHand)[0].instanceId);
      continue;
    }

    const meld = chooseMeld(profile, s.playerHand);
    const advance = meld ? (meld.length === 4 ? 2 : 1) : 0;

    let smoke = s.smokeBombActive;
    const toolOrder = ['smoke-bomb', 'false-trail', 'ex-machina'] as const;
    for (const tool of toolOrder) {
      if (!projectCaught(advance, smoke)) break;
      if (!owns(tool)) continue;
      if (tool === 'smoke-bomb') {
        store().activateSmokeBomb();
        smoke = true;
      } else if (tool === 'false-trail') {
        store().activateFalseTrail();
      } else {
        store().activateExMachina();
      }
      consume(tool);
    }
    if (store().phase === 'won') break;

    const cards = meld ?? chooseDiscard(profile, s.playerHand);
    for (const card of cards) store().toggleSelect(card.instanceId);
    if (meld) {
      store().layMeld();
      result.melds++;
      if (meld.length === 4) result.fourCardMelds++;
    } else {
      store().discard();
      result.discardTurns++;
      result.cardsDiscarded += cards.length;
    }
  }

  const final = store();
  result.won = final.phase === 'won';
  result.turns = final.turnsPlayed;
  result.hitTurnLimit = step >= MAX_STEPS;
  return result;
}
