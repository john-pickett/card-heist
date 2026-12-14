import { botRandom } from './rng';
import { CHASE_TRICKS_TO_CATCH, CHASE_TRICKS_TO_ESCAPE } from '../constants/casinoBalance';
import { createDeck, shuffleDeck } from '../data/deck';
import { currentTrump, ledCard, nextTrump, routeChangesNext, routeTrick, useChaseStore } from '../store/chaseStore';
import { Card, Suit } from '../types/card';
import { ChaseCard, ChaseSide } from '../types/chase';
import { followerWins, legalPlays, policeChoice, trumpForTrick } from '../utils/chaseRules';
import { ChaseProfile } from './profiles';

export interface ChaseBotResult {
  won: boolean;
  playerTricks: number;
  policeTricks: number;
  tricksPlayed: number;
  trumpWins: number;
}

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const store = () => useChaseStore.getState();

type Held = { card: Card };

interface Sim {
  player: Held[];
  police: Held[];
  route: Suit[];
  trickNumber: number;
  leader: ChaseSide;
  playerCard: Card | null;
  policeCard: Card | null;
  played: Card[];
  playerTricks: number;
  policeTricks: number;
  playerVoids: Suit[];
  policeVoids: Suit[];
}

// Both sides play the police heuristic; the player's copy avoids leading into police voids
function rollout(sim: Sim): boolean {
  let { player, police, trickNumber, leader, playerCard, policeCard, playerTricks, policeTricks } = sim;
  const played = [...sim.played];
  const playerVoids = [...sim.playerVoids];
  const policeVoids = [...sim.policeVoids];

  for (;;) {
    const trump = trumpForTrick(sim.route, trickNumber);
    const order: ChaseSide[] = leader === 'player' ? ['player', 'police'] : ['police', 'player'];
    for (const side of order) {
      if ((side === 'player' ? playerCard : policeCard) !== null) continue;
      const led = side === leader ? null : leader === 'player' ? playerCard : policeCard;
      const hand = side === 'player' ? player : police;
      const choice = policeChoice({
        hand,
        led,
        trump,
        played,
        playerVoids: side === 'player' ? policeVoids : playerVoids,
      });
      if (led && choice.card.suit !== led.suit) (side === 'player' ? playerVoids : policeVoids).push(led.suit);
      if (side === 'player') {
        player = player.filter(c => c !== choice);
        playerCard = choice.card;
      } else {
        police = police.filter(c => c !== choice);
        policeCard = choice.card;
      }
    }
    const lead = leader === 'player' ? playerCard! : policeCard!;
    const follow = leader === 'player' ? policeCard! : playerCard!;
    const winner: ChaseSide = followerWins(lead, follow, trump) ? (leader === 'player' ? 'police' : 'player') : leader;
    if (winner === 'player') playerTricks++;
    else policeTricks++;
    if (playerTricks >= CHASE_TRICKS_TO_ESCAPE) return true;
    if (policeTricks >= CHASE_TRICKS_TO_CATCH || player.length === 0) return false;
    played.push(playerCard!, policeCard!);
    playerCard = null;
    policeCard = null;
    leader = winner;
    trickNumber++;
  }
}

// Deal the police a hand that fits what the player has seen, and guess the rest of the route
function sampleWorld(policeVoids: Suit[]): Pick<Sim, 'police' | 'route'> {
  const s = store();
  const seen = new Set([
    ...s.playerHand.map(c => c.card.id),
    ...s.played.map(c => c.card.id),
    ...[s.trick.playerCard, s.trick.policeCard].filter((c): c is ChaseCard => c !== null).map(c => c.card.id),
  ]);
  const unseen = shuffleDeck(createDeck().filter(c => !seen.has(c.id)));
  const allowed = unseen.filter(c => !policeVoids.includes(c.suit));
  const pool = allowed.length >= s.policeHand.length ? allowed : unseen;
  const police = pool.slice(0, s.policeHand.length).map(card => ({ card }));

  const stretch = s.route.indexOf(currentTrump(s));
  const known = s.route.slice(0, stretch + 1);
  const route = [...known, ...shuffleDeck(SUITS.filter(suit => !known.includes(suit)))];
  return { police, route };
}

function countingChoice(legal: ChaseCard[], policeVoids: Suit[], samples: number): ChaseCard {
  if (legal.length === 1) return legal[0];
  const s = store();
  const wins = new Map<string, number>(legal.map(c => [c.instanceId, 0]));
  for (let i = 0; i < samples; i++) {
    const world = sampleWorld(policeVoids);
    for (const card of legal) {
      const escaped = rollout({
        player: s.playerHand.filter(c => c.instanceId !== card.instanceId),
        police: world.police,
        route: world.route,
        trickNumber: routeTrick(s),
        leader: s.trick.leader,
        playerCard: card.card,
        policeCard: s.trick.policeCard?.card ?? null,
        played: s.played.map(c => c.card),
        playerTricks: s.playerTricks,
        policeTricks: s.policeTricks,
        playerVoids: s.playerVoids,
        policeVoids,
      });
      if (escaped) wins.set(card.instanceId, wins.get(card.instanceId)! + 1);
    }
  }
  return legal.reduce((best, c) => (wins.get(c.instanceId)! > wins.get(best.instanceId)! ? c : best));
}

function chooseCard(profile: ChaseProfile, policeVoids: Suit[]): ChaseCard {
  const s = store();
  const led = ledCard(s.trick);
  const legal = legalPlays(s.playerHand, led);
  switch (profile.strategy) {
    case 'random':
      return legal[Math.floor(botRandom() * legal.length)];
    case 'basic': {
      // Sensible trick play with no memory of what has gone
      const pick = policeChoice({ hand: s.playerHand, led, trump: currentTrump(s), played: [], playerVoids: [] });
      return legal.includes(pick) ? pick : policeChoice({ hand: legal, led: null, trump: currentTrump(s), played: [], playerVoids: [] });
    }
    case 'counting':
      return countingChoice(legal, policeVoids, profile.samples);
  }
}

export function playChase(profile: ChaseProfile): ChaseBotResult {
  const policeVoids: Suit[] = [];
  const smart = profile.strategy !== 'random';
  for (;;) {
    const { phase, trick } = store();
    if (phase === 'won' || phase === 'lost') break;
    if (phase === 'police_turn') store().runPoliceTurn();
    else if (phase === 'player_turn') {
      // Wheels' Scanner Radio holds a trump suit the bot is long in
      if (smart && store().radioReady && routeChangesNext(store())) {
        const held = (suit: Suit | null) => store().playerHand.filter(c => c.card.suit === suit).length;
        if (held(currentTrump(store())) > held(nextTrump(store()))) store().activateScannerRadio();
      }
      store().playCard(chooseCard(profile, policeVoids).instanceId);
    } else {
      const led = ledCard(trick);
      if (trick.leader === 'player' && led && trick.policeCard && trick.policeCard.card.suit !== led.suit && !policeVoids.includes(led.suit)) {
        policeVoids.push(led.suit);
      }
      store().collectTrick();
    }
  }
  const s = store();
  return {
    won: s.phase === 'won',
    playerTricks: s.playerTricks,
    policeTricks: s.policeTricks,
    tricksPlayed: s.trickNumber - 1,
    trumpWins: s.trumpWins,
  };
}
