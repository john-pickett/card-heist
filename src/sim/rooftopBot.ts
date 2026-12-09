import { ROOFTOP_ALERT_THRESHOLD, ROOFTOP_EXIT_POSITION } from '../constants/jewelryBalance';
import { useInventoryStore } from '../store/inventoryStore';
import { canPlayOn, mostHeldSuit, useRooftopStore } from '../store/rooftopStore';
import { RooftopCard } from '../types/rooftop';
import { RooftopProfile } from './profiles';

export interface RooftopBotResult {
  won: boolean;
  turns: number;
  draws: number;
  hitTurnLimit: boolean;
  toolsUsed: string[];
}

const MAX_TURNS = 300;

const store = () => useRooftopStore.getState();

function owns(itemId: string): boolean {
  return useInventoryStore.getState().items.some(e => e.itemId === itemId && e.quantity > 0);
}

function pickCard(playable: RooftopCard[], strategy: RooftopProfile['strategy']): RooftopCard {
  if (strategy === 'random') return playable[Math.floor(Math.random() * playable.length)];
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
  const toolsUsed: string[] = [];
  const useTool = (id: string, apply: () => boolean) => {
    if (owns(id) && apply()) {
      useInventoryStore.getState().removeItem(id);
      toolsUsed.push(id);
      return true;
    }
    return false;
  };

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
    const { playerPosition, policePosition, playerHand, discard, activeSuit, alertLevel, parkourActive } = store();
    const gap = policePosition - playerPosition;

    if (playerPosition - 1 <= ROOFTOP_EXIT_POSITION && useTool('ex-machina', () => store().activateExMachina())) continue;
    if (gap <= 1) {
      if (!useTool('false-trail', () => store().activateFalseTrail())) {
        if (!useTool('smoke-bomb', () => store().activateSmokeBomb())) useTool('banana-peel', () => store().activateBananaPeel());
      }
    }

    const top = discard[discard.length - 1].card;
    const spotted = Math.random() >= profile.missChance;
    const playable = spotted ? playerHand.filter(c => canPlayOn(c.card, top, activeSuit)) : [];

    if (parkourActive && profile.strategy !== 'random') {
      const pair = playable
        .map(first => ({ first, second: playerHand.find(c => c.instanceId !== first.instanceId && c.card.rank === first.card.rank) }))
        .find(p => p.second && p.first.card.rank !== '8');
      if (pair?.second) {
        store().playPair(pair.first.instanceId, pair.second.instanceId);
        continue;
      }
    }

    if (playable.length > 0) {
      const card = pickCard(playable, profile.strategy);
      const remaining = playerHand.filter(c => c.instanceId !== card.instanceId);
      store().playCard(card.instanceId, card.card.rank === '8' ? mostHeldSuit(remaining, activeSuit) : undefined);
      continue;
    }

    if (useTool('wild-card', () => store().activateWildCard())) {
      turns--;
      continue;
    }
    const alertMoveComing = alertLevel + 1 >= ROOFTOP_ALERT_THRESHOLD;
    if ((alertMoveComing || gap <= 2) && useTool('fire-escape', () => store().activateFireEscape())) continue;
    store().drawCard();
    draws++;
    const choice = store().markedChoice;
    if (choice) {
      // Keep the wild 8 for later; otherwise keep the card it would rather play
      const pile = store().discard;
      const eight = profile.strategy === 'random' ? undefined : choice.find(c => c.card.rank === '8');
      const playableChoice = choice.filter(c => canPlayOn(c.card, pile[pile.length - 1].card, store().activeSuit));
      store().keepMarkedCard((eight ?? (playableChoice.length > 0 ? pickCard(playableChoice, profile.strategy) : choice[0])).instanceId);
    }
  }

  return { won: store().phase === 'won', turns, draws, hitTurnLimit: turns >= MAX_TURNS, toolsUsed };
}
