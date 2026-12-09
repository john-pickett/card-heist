import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { ActTutorialOverlay } from '../components/ActTutorialOverlay';
import { BuffChip, BuffChipBar } from '../components/BuffChipBar';
import { BuffInfo, BuffInfoModal } from '../components/BuffInfoModal';
import { PlayingCard } from '../components/jewelry/PlayingCard';
import { ROOFTOP_ALERT_THRESHOLD, ROOFTOP_EXIT_POSITION, ROOFTOP_POLICE_START } from '../constants/jewelryBalance';
import { crewMembers } from '../data/crew';
import { MARKET_ITEMS } from '../data/marketItems';
import { useCardSound } from '../hooks/useCardSound';
import { useCrewStore } from '../store/crewStore';
import { useHeistInventory } from '../hooks/useHeistInventory';
import { canPlayOn, useRooftopStore } from '../store/rooftopStore';
import { getGear } from '../data/crewGear';
import { gearChipInitials, gearInfo } from '../utils/buffInfo';
import { Suit } from '../types/card';
import { CrewMemberId } from '../types/crew';
import theme from '../theme';
import { useTableStyles } from '../hooks/useTableStyles';

const POLICE_DELAY_MS = 900;
const SUITS: { suit: Suit; symbol: string }[] = [
  { suit: 'spades', symbol: '♠' },
  { suit: 'hearts', symbol: '♥' },
  { suit: 'diamonds', symbol: '♦' },
  { suit: 'clubs', symbol: '♣' },
];
const SUIT_SYMBOL: Record<Suit, string> = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };

const TOOL_CHIPS: { id: string; icon: string; initials: string }[] = [
  { id: 'wild-card', icon: '🎴', initials: 'WC' },
  { id: 'fire-escape', icon: '🪜', initials: 'FE' },
  { id: 'banana-peel', icon: '🍌', initials: 'BP' },
  { id: 'false-trail', icon: '🧭', initials: 'FT' },
  { id: 'smoke-bomb', icon: '💨', initials: 'SB' },
  { id: 'ex-machina', icon: '🪄', initials: 'EM' },
];
const CREW_CHIPS: { id: CrewMemberId; icon: string; initials: string }[] = [
  { id: 'spider', icon: '🕷️', initials: 'SP' },
  { id: 'fingers', icon: '🖐️', initials: 'FI' },
];

interface Props {
  onGameOver: (won: boolean) => void;
  showTutorial: boolean;
  onDismissTutorial: () => void;
}

export function RooftopRunScreen({ onGameOver, showTutorial, onDismissTutorial }: Props) {
  const styles = useTableStyles(baseStyles, 'jewelry');
  const phase = useRooftopStore(s => s.phase);
  const discard = useRooftopStore(s => s.discard);
  const deckCount = useRooftopStore(s => s.deck.length);
  const activeSuit = useRooftopStore(s => s.activeSuit);
  const playerHand = useRooftopStore(s => s.playerHand);
  const policeCount = useRooftopStore(s => s.policeHand.length);
  const playerPosition = useRooftopStore(s => s.playerPosition);
  const policePosition = useRooftopStore(s => s.policePosition);
  const alertLevel = useRooftopStore(s => s.alertLevel);
  const policeSkipTurns = useRooftopStore(s => s.policeSkipTurns);
  const lastPoliceAction = useRooftopStore(s => s.lastPoliceAction);
  const parkourActive = useRooftopStore(s => s.parkourActive);
  const grappleReady = useRooftopStore(s => s.grappleReady);
  const markedDeckActive = useRooftopStore(s => s.markedDeckActive);
  const markedChoice = useRooftopStore(s => s.markedChoice);
  const keepMarkedCard = useRooftopStore(s => s.keepMarkedCard);
  const playCard = useRooftopStore(s => s.playCard);
  const playPair = useRooftopStore(s => s.playPair);
  const drawCard = useRooftopStore(s => s.drawCard);
  const runPoliceTurn = useRooftopStore(s => s.runPoliceTurn);
  const activeHeistCrew = useCrewStore(s => s.activeHeistCrew);
  const { items: inventoryItems, removeItem } = useHeistInventory();
  const { playTap } = useCardSound();
  const { width } = useWindowDimensions();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [buffInfoVisible, setBuffInfoVisible] = useState(false);

  useEffect(() => {
    if (phase !== 'police_turn') return;
    const timer = setTimeout(runPoliceTurn, POLICE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [phase, runPoliceTurn]);

  useEffect(() => {
    setSelectedId(null);
  }, [phase]);

  const top = discard[discard.length - 1]?.card;
  const isPlayerTurn = phase === 'player_turn';
  const over = phase === 'won' || phase === 'lost';
  const selected = playerHand.find(c => c.instanceId === selectedId) ?? null;
  const selectedPlayable = !!(selected && top && canPlayOn(selected.card, top, activeSuit));
  const pairMate = selected && parkourActive
    ? playerHand.find(c => c.instanceId !== selected.instanceId && c.card.rank === selected.card.rank) ?? null
    : null;
  const anyPlayable = !!top && playerHand.some(c => canPlayOn(c.card, top, activeSuit));
  const qty = (id: string) => inventoryItems.find(e => e.itemId === id)?.quantity ?? 0;
  const cardWidth = Math.min(54, Math.floor((width - theme.spacing.md * 2) / Math.max(7, playerHand.length)) - theme.spacing.xs);

  const applyTool = (id: string) => {
    const store = useRooftopStore.getState();
    const actions: Record<string, () => boolean> = {
      'wild-card': store.activateWildCard,
      'fire-escape': store.activateFireEscape,
      'banana-peel': store.activateBananaPeel,
      'false-trail': store.activateFalseTrail,
      'smoke-bomb': store.activateSmokeBomb,
      'ex-machina': store.activateExMachina,
    };
    if (actions[id]()) removeItem(id);
  };

  const play = (chosenSuit?: Suit, pair = false) => {
    if (!selected) return;
    playTap();
    if (pair && pairMate) playPair(selected.instanceId, pairMate.instanceId, chosenSuit);
    else playCard(selected.instanceId, chosenSuit);
  };

  // 8s need a suit and Parkour pairs need a choice, so those wait in the dock; anything else plays on tap
  const tapCard = (instanceId: string) => {
    if (instanceId === selectedId) {
      setSelectedId(null);
      return;
    }
    const tapped = playerHand.find(c => c.instanceId === instanceId);
    if (!tapped || !top || !canPlayOn(tapped.card, top, activeSuit)) return;
    const hasMate = parkourActive && playerHand.some(c => c.instanceId !== instanceId && c.card.rank === tapped.card.rank);
    if (tapped.card.rank === '8' || hasMate) {
      setSelectedId(instanceId);
      return;
    }
    playTap();
    playCard(instanceId);
  };

  const chips: BuffChip[] = [];
  for (const tool of TOOL_CHIPS) {
    if (qty(tool.id) === 0) continue;
    chips.push({ ...tool, isActive: false, isPassive: false, isDisabled: !isPlayerTurn, onPress: () => applyTool(tool.id) });
  }
  if (parkourActive) chips.push({ id: 'parkour', icon: '🤸', initials: 'PK', isActive: true, isPassive: true, isDisabled: false });
  if (markedDeckActive) chips.push({ id: 'marked-deck', icon: getGear('marked-deck').icon, initials: gearChipInitials('marked-deck'), isActive: true, isPassive: true, isDisabled: false });
  if (grappleReady) chips.push({ id: 'grappling-line', icon: getGear('grappling-line').icon, initials: gearChipInitials('grappling-line'), isActive: true, isPassive: true, isDisabled: false });
  for (const crew of CREW_CHIPS) {
    if (activeHeistCrew.includes(crew.id)) chips.push({ ...crew, isActive: true, isPassive: true, isDisabled: false, isCrew: true });
  }

  const buffList: BuffInfo[] = [
    ...MARKET_ITEMS.filter(item => chips.some(c => c.id === item.id)).map(item => ({
      icon: item.icon,
      initials: chips.find(c => c.id === item.id)!.initials,
      name: item.title,
      effect: item.effect,
      label: item.type === 'perk' ? ('perk' as const) : undefined,
    })),
    ...(grappleReady ? [gearInfo('grappling-line')] : []),
    ...(markedDeckActive ? [gearInfo('marked-deck')] : []),
    ...CREW_CHIPS.filter(c => activeHeistCrew.includes(c.id)).map(c => {
      const member = crewMembers.find(m => m.id === c.id)!;
      return { icon: c.icon, initials: c.initials, name: member.nickname, effect: member.summary, label: 'crew' as const };
    }),
  ];

  const roofs = Array.from({ length: ROOFTOP_POLICE_START - ROOFTOP_EXIT_POSITION + 1 }, (_, i) => ROOFTOP_EXIT_POSITION + i);

  const status =
    phase === 'won' ? '🏁 You made it off the rooftops!'
      : phase === 'lost' ? "🚓 They've caught you."
        : phase === 'marked_pick' ? '🎴 Marked Deck: keep one card. The other goes to the bottom of the deck.'
        : phase === 'police_turn' ? (policeSkipTurns > 0 ? 'The police are searching the wrong roof…' : 'The police are moving…')
          : lastPoliceAction ?? 'Play a card that matches the suit or rank. 8s are wild.';

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>ROOFTOP RUN</Text>
        <View style={styles.alertBadge}>
          <Text style={styles.alertLabel}>ALERT</Text>
          {Array.from({ length: ROOFTOP_ALERT_THRESHOLD }, (_, i) => (
            <View key={i} style={[styles.alertPip, i < alertLevel && styles.alertPipLit]} />
          ))}
        </View>
      </View>

      {chips.length > 0 && (
        <View style={styles.chipBar}>
          <BuffChipBar chips={chips} onInfoPress={() => setBuffInfoVisible(true)} />
        </View>
      )}

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.track}>
          {roofs.map(pos => (
            <View key={pos} style={[styles.roof, pos === ROOFTOP_EXIT_POSITION && styles.roofExit]}>
              <Text style={styles.roofIcon}>
                {pos === playerPosition && pos === policePosition ? '🚨'
                  : pos === playerPosition ? '🏃'
                    : pos === policePosition ? '🚓'
                      : pos === ROOFTOP_EXIT_POSITION ? '🏁' : ''}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.table}>
          <View style={styles.pile}>
            <Text style={styles.pileLabel}>POLICE</Text>
            <Text style={styles.pileCount}>{policeCount} cards</Text>
          </View>
          <View style={styles.pile}>
            {top && <PlayingCard card={top} width={56} />}
            <Text style={styles.suitLabel}>Suit {SUIT_SYMBOL[activeSuit]}</Text>
          </View>
          <View style={styles.pile}>
            <Text style={styles.pileLabel}>DECK</Text>
            <Text style={styles.pileCount}>{deckCount}</Text>
          </View>
        </View>

        <Text style={styles.status}>{status}</Text>

        <View style={styles.hand}>
          {playerHand.map(c => {
            const playable = isPlayerTurn && !!top && canPlayOn(c.card, top, activeSuit);
            const isSelected = c.instanceId === selectedId;
            return (
              <TouchableOpacity
                key={c.instanceId}
                disabled={!isPlayerTurn}
                activeOpacity={0.8}
                onPress={() => tapCard(c.instanceId)}
              >
                <PlayingCard
                  card={c.card}
                  width={cardWidth}
                  style={[!playable && styles.cardDim, isSelected && styles.cardSelected]}
                />
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.dock}>
        {over ? (
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.btnPrimary} onPress={() => onGameOver(phase === 'won')}>
              <Text style={styles.btnPrimaryText}>Continue</Text>
            </TouchableOpacity>
          </View>
        ) : markedChoice ? (
          <View style={styles.actionRow}>
            {markedChoice.map(c => (
              <TouchableOpacity key={c.instanceId} onPress={() => { playTap(); keepMarkedCard(c.instanceId); }}>
                <PlayingCard card={c.card} width={52} />
              </TouchableOpacity>
            ))}
          </View>
        ) : selected && selectedPlayable && selected.card.rank === '8' ? (
          <View style={styles.suitRow}>
            {SUITS.map(({ suit, symbol }) => (
              <TouchableOpacity key={suit} style={styles.suitBtn} onPress={() => play(suit)}>
                <Text style={[styles.suitBtnText, (suit === 'hearts' || suit === 'diamonds') && styles.suitRed]}>{symbol}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={styles.actionRow}>
            {isPlayerTurn && pairMate && selectedPlayable && (
              <>
                <TouchableOpacity style={styles.btnPrimary} onPress={() => play()}>
                  <Text style={styles.btnPrimaryText}>Play One</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.btnPrimary} onPress={() => play(undefined, true)}>
                  <Text style={styles.btnPrimaryText}>Play Pair</Text>
                </TouchableOpacity>
              </>
            )}
            <TouchableOpacity
              style={[styles.btnSecondary, !isPlayerTurn && styles.btnDisabled]}
              disabled={!isPlayerTurn}
              onPress={() => {
                playTap();
                drawCard();
              }}
            >
              <Text style={styles.btnSecondaryText}>{anyPlayable ? 'Draw' : 'Draw (no play)'}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {buffInfoVisible && (
        <BuffInfoModal visible actTitle="Rooftop Run" buffList={buffList} onClose={() => setBuffInfoVisible(false)} />
      )}

      {showTutorial && (
        <ActTutorialOverlay
          title="Act 3 Tutorial: Rooftop Run"
          paragraph={`Race the police across the rooftops to the 🏁. Tap a card that matches the top card's suit or rank to play it and jump one roof. 8s are wild and let you pick the next suit. If you can't play, draw, but noise builds the alert and ${ROOFTOP_ALERT_THRESHOLD} draws send the police a roof closer. The police play from the same pile.`}
          onDismiss={onDismissTutorial}
        >
          <View style={styles.tutorialCards}>
            <PlayingCard card={{ rank: '9', suit: 'hearts', id: 't1' }} width={44} />
            <PlayingCard card={{ rank: '4', suit: 'hearts', id: 't2' }} width={44} style={styles.cardSelected} />
            <PlayingCard card={{ rank: '8', suit: 'clubs', id: 't3' }} width={44} />
          </View>
        </ActTutorialOverlay>
      )}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.locationFelt.jewelry,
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
  alertBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    backgroundColor: theme.locationPanel.jewelry,
    borderRadius: theme.radii.r8,
    paddingHorizontal: theme.spacing.ten,
    paddingVertical: theme.spacing.xs,
  },
  alertLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1.2,
  },
  alertPip: {
    width: 12,
    height: 12,
    borderRadius: theme.radii.r6,
    backgroundColor: theme.colors.xpTrack,
  },
  alertPipLit: {
    backgroundColor: theme.colors.errorRed,
  },
  chipBar: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
  },
  content: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.lg,
  },
  track: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  roof: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radii.r6,
    backgroundColor: theme.locationPanel.jewelry,
  },
  roofExit: {
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.gold,
  },
  roofIcon: {
    fontSize: theme.fontSizes.lg,
  },
  table: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  pile: {
    alignItems: 'center',
    gap: theme.spacing.xs,
    minWidth: 72,
  },
  pileLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1.2,
  },
  pileCount: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  suitLabel: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
  },
  status: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
    minHeight: 40,
  },
  hand: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: theme.spacing.xs,
  },
  cardDim: {
    opacity: 0.5,
  },
  cardSelected: {
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
    transform: [{ translateY: -theme.spacing.sm }],
  },
  dock: {
    padding: theme.spacing.md,
    borderTopWidth: theme.borderWidths.thin,
    borderTopColor: theme.colors.cardBorderSubtle,
    backgroundColor: theme.locationPanel.jewelry,
  },
  actionRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  btnPrimary: {
    flex: 1,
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
  btnSecondary: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radii.r12,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
  },
  btnSecondaryText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  btnDisabled: {
    opacity: 0.4,
  },
  suitRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  suitBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radii.r12,
    backgroundColor: theme.colors.cardFace,
  },
  suitBtnText: {
    color: theme.colors.cardText,
    fontSize: theme.fontSizes.xl,
  },
  suitRed: {
    color: theme.colors.red,
  },
  tutorialCards: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    marginVertical: theme.spacing.md,
  },
});
