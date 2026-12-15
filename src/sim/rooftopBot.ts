import { botRandom } from './rng';
import { canPlayOn, mostHeldSuit, useRooftopStore } from '../store/rooftopStore';
import { RooftopCard } from '../types/rooftop';
import { RooftopProfile } from './profiles';

export interface RooftopBotResult {
  won: boolean;
  turns: number;
  draws: number;
  hitTurnLimit: boolean;
}

const MAX_TURNS = 300;

const store = () => useRooftopStore.getState();

function pickCard(playable: RooftopCard[], strategy: RooftopProfile['strategy']): RooftopCard {
  if (strategy === 'random') return playable[Math.floor(botRandom() * playable.length)];
  const { discard, activeSuit, playerHand, spiderActive } = store();
  const top = discard[discard.length - 1].card;
  const nonEights = playable.filter(c => c.card.rank !== '8');
  if (nonEights.length === 0) return playable[0];
  if (strategy === 'greedy') return nonEights[0];
  if (spiderActive) {
    const leap = nonEights.find(c => c.card.rank === top.rank && c.card.suit !== activeSuit);
    if (leap) return leap;
  }
  // Leave the pile on the suit you hold most of
  const keepSuit = mostHeldSuit(playerHand, activeSuit);
  return nonEights.find(c => c.card.suit === keepSuit) ?? nonEights[0];
}

export function playRooftop(profile: RooftopProfile): RooftopBotResult {
  let turns = 0;
  let draws = 0;
  while (turns < MAX_TURNS) {
    const phase = store().phase;
    if (phase === 'won' || phase === 'lost') break;
    if (phase === 'police_turn') {
      store().runPoliceTurn();
      continue;
    }
    turns++;
    const { playerHand, discard, activeSuit } = store();

    const top = discard[discard.length - 1].card;
    const spotted = botRandom() >= profile.missChance;
    const playable = spotted ? playerHand.filter(c => canPlayOn(c.card, top, activeSuit)) : [];

    if (playable.length > 0) {
      const card = pickCard(playable, profile.strategy);
      const remaining = playerHand.filter(c => c.instanceId !== card.instanceId);
      store().playCard(card.instanceId, card.card.rank === '8' ? mostHeldSuit(remaining, activeSuit) : undefined);
      continue;
    }

    const { playerHand: { length: handBefore }, fireEscapeReady: escapeBefore } = store();
    store().drawCard();
    const fireEscaped = escapeBefore && !store().fireEscapeReady;
    // Fire Escape is quiet, so it isn't counted as a draw
    if (!fireEscaped) draws++;
    // A draw that keeps the turn (Fire Escape, or the second in a row with no play) isn't a turn of its own
    if (store().phase === 'player_turn' && store().playerHand.length > handBefore) {
      turns--;
      continue;
    }
    const choice = store().markedChoice;
    if (choice) {
      // Keep the wild 8 for later; otherwise keep the card it would rather play
      const pile = store().discard;
      const eight = profile.strategy === 'random' ? undefined : choice.find(c => c.card.rank === '8');
      const playableChoice = choice.filter(c => canPlayOn(c.card, pile[pile.length - 1].card, store().activeSuit));
      store().keepMarkedCard((eight ?? (playableChoice.length > 0 ? pickCard(playableChoice, profile.strategy) : choice[0])).instanceId);
    }
  }

  return { won: store().phase === 'won', turns, draws, hitTurnLimit: turns >= MAX_TURNS };
}
