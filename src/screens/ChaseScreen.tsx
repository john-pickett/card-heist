import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { ActTutorialOverlay } from '../components/ActTutorialOverlay';
import { PlayingCard } from '../components/jewelry/PlayingCard';
import {
  CHASE_TRICKS_PER_ROUTE,
  CHASE_TRICKS_TO_CATCH,
  CHASE_TRICKS_TO_ESCAPE,
} from '../constants/casinoBalance';
import { useCardSound } from '../hooks/useCardSound';
import { currentTrump, ledCard, useChaseStore } from '../store/chaseStore';
import { Suit } from '../types/card';
import { ChaseCard } from '../types/chase';
import { legalPlays, rankValue } from '../utils/chaseRules';
import theme from '../theme';

const POLICE_DELAY_MS = 800;
const TRICK_SHOW_MS = 1_100;
const SUIT_ORDER: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
const SUIT_SYMBOL: Record<Suit, string> = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };
const ROUTE_NAME: Record<Suit, string> = {
  spades: 'the highway',
  hearts: 'the back streets',
  diamonds: 'the river road',
  clubs: 'the industrial park',
};

const sortHand = (hand: ChaseCard[]) =>
  [...hand].sort(
    (a, b) => SUIT_ORDER.indexOf(a.card.suit) - SUIT_ORDER.indexOf(b.card.suit) || rankValue(a.card) - rankValue(b.card),
  );

interface Props {
  onGameOver: (won: boolean) => void;
  showTutorial: boolean;
  onDismissTutorial: () => void;
}

function Pips({ filled, total, color }: { filled: number; total: number; color: string }) {
  return (
    <View style={styles.pips}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.pip, i < filled && { backgroundColor: color }]} />
      ))}
    </View>
  );
}

export function ChaseScreen({ onGameOver, showTutorial, onDismissTutorial }: Props) {
  const phase = useChaseStore(s => s.phase);
  const playerHand = useChaseStore(s => s.playerHand);
  const policeCount = useChaseStore(s => s.policeHand.length);
  const route = useChaseStore(s => s.route);
  const trickNumber = useChaseStore(s => s.trickNumber);
  const trick = useChaseStore(s => s.trick);
  const playerTricks = useChaseStore(s => s.playerTricks);
  const policeTricks = useChaseStore(s => s.policeTricks);
  const playCard = useChaseStore(s => s.playCard);
  const runPoliceTurn = useChaseStore(s => s.runPoliceTurn);
  const collectTrick = useChaseStore(s => s.collectTrick);
  const { playTap } = useCardSound();
  const { width } = useWindowDimensions();

  useEffect(() => {
    if (phase !== 'police_turn') return;
    const timer = setTimeout(runPoliceTurn, POLICE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [phase, runPoliceTurn]);

  useEffect(() => {
    if (phase !== 'trick_complete') return;
    const timer = setTimeout(collectTrick, TRICK_SHOW_MS);
    return () => clearTimeout(timer);
  }, [phase, collectTrick]);

  const trump = currentTrump({ route, trickNumber });
  const led = ledCard(trick);
  const isPlayerTurn = phase === 'player_turn';
  const over = phase === 'won' || phase === 'lost';
  const legalIds = new Set(isPlayerTurn ? legalPlays(playerHand, led).map(c => c.instanceId) : []);
  const tricksLeftOnRoute = CHASE_TRICKS_PER_ROUTE - ((trickNumber - 1) % CHASE_TRICKS_PER_ROUTE);
  const hand = sortHand(playerHand);
  const cardWidth = Math.min(52, Math.floor((width - theme.spacing.md * 2) / Math.max(6, Math.ceil(hand.length / 2) + 1)) - theme.spacing.xs);

  const status =
    phase === 'won' ? '🏁 You lost them in traffic. Clean getaway!'
      : phase === 'lost' ? "🚓 They've boxed you in."
        : phase === 'trick_complete' ? (trick.winner === 'player' ? 'You take the trick and pull ahead.' : 'The police take the trick and close in.')
          : phase === 'police_turn' ? (trick.leader === 'police' ? 'The police pick a road…' : 'The police respond…')
            : led ? `Follow ${SUIT_SYMBOL[led.suit]} if you can.`
              : 'Your lead. Pick the road.';

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>THE CHASE</Text>
        <View style={styles.routeBadge}>
          <Text style={[styles.routeSuit, (trump === 'hearts' || trump === 'diamonds') && styles.suitRed]}>{SUIT_SYMBOL[trump]}</Text>
          <Text style={styles.routeText}>Trump</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.race}>
          <View style={styles.raceRow}>
            <Text style={styles.raceLabel}>🏁 YOU</Text>
            <Pips filled={playerTricks} total={CHASE_TRICKS_TO_ESCAPE} color={theme.colors.gold} />
            <Text style={styles.raceCount}>{playerTricks}/{CHASE_TRICKS_TO_ESCAPE}</Text>
          </View>
          <View style={styles.raceRow}>
            <Text style={styles.raceLabel}>🚓 POLICE</Text>
            <Pips filled={policeTricks} total={CHASE_TRICKS_TO_CATCH} color={theme.colors.errorRed} />
            <Text style={styles.raceCount}>{policeTricks}/{CHASE_TRICKS_TO_CATCH}</Text>
          </View>
          <Text style={styles.routeNote}>
            Trick {trickNumber} on {ROUTE_NAME[trump]}. The route changes in {tricksLeftOnRoute} {tricksLeftOnRoute === 1 ? 'trick' : 'tricks'}.
          </Text>
        </View>

        <View style={styles.table}>
          <View style={styles.slot}>
            <Text style={styles.slotLabel}>POLICE · {policeCount} cards</Text>
            {trick.policeCard ? (
              <PlayingCard card={trick.policeCard.card} width={60} style={trick.winner === 'police' && styles.cardWinner} />
            ) : (
              <View style={styles.emptySlot} />
            )}
          </View>
          <View style={styles.slot}>
            <Text style={styles.slotLabel}>YOU</Text>
            {trick.playerCard ? (
              <PlayingCard card={trick.playerCard.card} width={60} style={trick.winner === 'player' && styles.cardWinner} />
            ) : (
              <View style={styles.emptySlot} />
            )}
          </View>
        </View>

        <Text style={styles.status}>{status}</Text>

        <View style={styles.hand}>
          {hand.map(c => {
            const playable = legalIds.has(c.instanceId);
            return (
              <TouchableOpacity
                key={c.instanceId}
                disabled={!playable}
                activeOpacity={0.8}
                onPress={() => {
                  playTap();
                  playCard(c.instanceId);
                }}
              >
                <PlayingCard
                  card={c.card}
                  width={cardWidth}
                  style={[isPlayerTurn && !playable && styles.cardDim, c.card.suit === trump && styles.cardTrump]}
                />
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {over && (
        <View style={styles.dock}>
          <TouchableOpacity style={styles.btnPrimary} onPress={() => onGameOver(phase === 'won')}>
            <Text style={styles.btnPrimaryText}>Continue</Text>
          </TouchableOpacity>
        </View>
      )}

      {showTutorial && (
        <ActTutorialOverlay
          title="Act 3 Tutorial: The Chase"
          paragraph={`Each round is one trick against the police. Follow the led suit if you can; the highest card wins, unless someone plays trump. The trump suit is your route, and it changes every ${CHASE_TRICKS_PER_ROUTE} tricks. Take ${CHASE_TRICKS_TO_ESCAPE} tricks to get away before the police take ${CHASE_TRICKS_TO_CATCH}. They carry more cards than you, so keep track of what they've played.`}
          onDismiss={onDismissTutorial}
        >
          <View style={styles.tutorialCards}>
            <PlayingCard card={{ rank: 'K', suit: 'clubs', id: 't1' }} width={44} />
            <PlayingCard card={{ rank: '3', suit: 'hearts', id: 't2' }} width={44} style={styles.cardTrump} />
          </View>
        </ActTutorialOverlay>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.locationFelt.casino,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.ten,
    paddingBottom: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
    flex: 1,
  },
  routeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    backgroundColor: theme.colors.cardFace,
    borderRadius: theme.radii.r8,
    paddingHorizontal: theme.spacing.ten,
    paddingVertical: theme.spacing.xs,
  },
  routeSuit: {
    color: theme.colors.cardText,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.black,
  },
  routeText: {
    color: theme.colors.cardText,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1.2,
  },
  suitRed: {
    color: theme.colors.red,
  },
  content: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.lg,
  },
  race: {
    padding: theme.spacing.md,
    borderRadius: theme.radii.r12,
    backgroundColor: theme.locationPanel.casino,
    gap: theme.spacing.sm,
  },
  raceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  raceLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    width: 80,
  },
  raceCount: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    marginLeft: 'auto',
  },
  pips: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  pip: {
    width: 18,
    height: 18,
    borderRadius: theme.radii.r6,
    backgroundColor: theme.colors.xpTrack,
  },
  routeNote: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
  },
  table: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  slot: {
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  slotLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1.2,
  },
  emptySlot: {
    width: 60,
    height: 84,
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
    borderStyle: 'dashed',
  },
  status: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
    minHeight: 24,
  },
  hand: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: theme.spacing.xs,
  },
  cardDim: {
    opacity: 0.4,
  },
  cardTrump: {
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
  },
  cardWinner: {
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
    transform: [{ scale: 1.08 }],
  },
  dock: {
    padding: theme.spacing.md,
    borderTopWidth: theme.borderWidths.thin,
    borderTopColor: theme.colors.cardBorderSubtle,
    backgroundColor: theme.locationPanel.casino,
  },
  btnPrimary: {
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radii.r12,
    backgroundColor: theme.colors.gold,
  },
  btnPrimaryText: {
    color: theme.colors.cardText,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.black,
  },
  tutorialCards: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    marginVertical: theme.spacing.md,
  },
});
