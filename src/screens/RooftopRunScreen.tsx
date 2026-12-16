import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { ActTutorialOverlay } from '../components/ActTutorialOverlay';
import { BuffChip, BuffChipBar } from '../components/BuffChipBar';
import { PerkCallout } from '../components/PerkCallout';
import { GetawayScene } from '../components/GetawayScene';
import { getawayMood } from '../utils/getaway';
import { usePerkCallout } from '../hooks/usePerkCallout';
import { BuffInfo, BuffInfoModal } from '../components/BuffInfoModal';
import { PlayingCard } from '../components/jewelry/PlayingCard';
import { ROOFTOP_ALERT_THRESHOLD, ROOFTOP_EXIT_POSITION, ROOFTOP_POLICE_START } from '../constants/jewelryBalance';
import { crewMembers } from '../data/crew';
import { useCardSound } from '../hooks/useCardSound';
import { useCrewStore } from '../store/crewStore';
import { canPlayOn, useRooftopStore } from '../store/rooftopStore';
import { getGear } from '../data/crewGear';
import { gearChipInitials, gearInfo, perkChip, perkInfo } from '../utils/buffInfo';
import { Suit } from '../types/card';
import { CrewMemberId } from '../types/crew';
import theme from '../theme';
import { useTableStyles } from '../hooks/useTableStyles';
import { useHandSlots } from '../hooks/useHandSlots';

const POLICE_DELAY_MS = 900;
const HAND_ROW_SIZE = 7;
const SUITS: { suit: Suit; symbol: string }[] = [
  { suit: 'spades', symbol: '♠' },
  { suit: 'hearts', symbol: '♥' },
  { suit: 'diamonds', symbol: '♦' },
  { suit: 'clubs', symbol: '♣' },
];
const SUIT_SYMBOL: Record<Suit, string> = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };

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
  const alertMoves = useRooftopStore(s => s.alertMoves);
  const escapeGap = useRooftopStore(s => s.escapeGap);
  const lastPoliceAction = useRooftopStore(s => s.lastPoliceAction);
  const fireEscapeActive = useRooftopStore(s => s.fireEscapeActive);
  const fireEscapeReady = useRooftopStore(s => s.fireEscapeReady);
  const wildCardActive = useRooftopStore(s => s.wildCardActive);
  const grappleReady = useRooftopStore(s => s.grappleReady);
  const markedDeckActive = useRooftopStore(s => s.markedDeckActive);
  const markedChoice = useRooftopStore(s => s.markedChoice);
  const keepMarkedCard = useRooftopStore(s => s.keepMarkedCard);
  const playCard = useRooftopStore(s => s.playCard);
  const drawCard = useRooftopStore(s => s.drawCard);
  const runPoliceTurn = useRooftopStore(s => s.runPoliceTurn);
  const activeHeistCrew = useCrewStore(s => s.activeHeistCrew);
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
  const selected = playerHand.find(c => c.instanceId === selectedId) ?? null;
  const selectedPlayable = !!(selected && top && canPlayOn(selected.card, top, activeSuit));
  const anyPlayable = !!top && playerHand.some(c => canPlayOn(c.card, top, activeSuit));
  const cardWidth = Math.min(54, Math.floor((width - theme.spacing.md * 2) / HAND_ROW_SIZE) - theme.spacing.xs);
  const handRows = useHandSlots(playerHand, HAND_ROW_SIZE);

  const play = (chosenSuit?: Suit) => {
    if (!selected) return;
    playTap();
    playCard(selected.instanceId, chosenSuit);
  };

  // 8s need a suit, so they wait in the dock; anything else plays on tap
  const tapCard = (instanceId: string) => {
    if (instanceId === selectedId) {
      setSelectedId(null);
      return;
    }
    const tapped = playerHand.find(c => c.instanceId === instanceId);
    if (!tapped || !top || !canPlayOn(tapped.card, top, activeSuit)) return;
    if (tapped.card.rank === '8') {
      setSelectedId(instanceId);
      return;
    }
    playTap();
    playCard(instanceId);
  };

  const perkIds = [wildCardActive && 'wild-card', fireEscapeActive && 'fire-escape'].filter((id): id is string => !!id);
  const { callout: perkCallout, dismiss: dismissPerkCallout, pulseId: perkPulseId } = usePerkCallout(perkIds, { fired: fireEscapeActive ? [{ id: 'fire-escape', ready: fireEscapeReady }] : [] });
  const chips: BuffChip[] = [];
  if (wildCardActive) chips.push(perkChip('wild-card'));
  if (fireEscapeActive) chips.push(perkChip('fire-escape', !fireEscapeReady));
  if (markedDeckActive) chips.push({ id: 'marked-deck', icon: getGear('marked-deck').icon, initials: gearChipInitials('marked-deck'), isActive: true, isPassive: true, isDisabled: false });
  if (grappleReady) chips.push({ id: 'grappling-line', icon: getGear('grappling-line').icon, initials: gearChipInitials('grappling-line'), isActive: true, isPassive: true, isDisabled: false });
  for (const crew of CREW_CHIPS) {
    if (activeHeistCrew.includes(crew.id)) chips.push({ ...crew, isActive: true, isPassive: true, isDisabled: false, isCrew: true });
  }

  const buffList: BuffInfo[] = [
    ...perkIds.map(perkInfo),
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
        : phase === 'police_turn' ? 'The police are moving…'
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
          <BuffChipBar chips={chips} onInfoPress={() => setBuffInfoVisible(true)} pulseId={perkPulseId} />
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
          {handRows.map((row, rowIndex) => (
            <View key={`hand-row-${rowIndex}`} style={styles.handRow}>
              {row.map((c, slot) => {
                if (!c) return <View key={`hand-gap-${slot}`} style={{ width: cardWidth }} />;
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
          ))}
        </View>
      </ScrollView>

      <View style={styles.dock}>
        {phase === 'lost' ? (
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.btnPrimary} onPress={() => onGameOver(false)}>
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
      {phase === 'won' && (
        <GetawayScene variant="rooftop-run" mood={getawayMood({ variant: 'rooftop-run', alertMoves, escapeGap })} onContinue={() => onGameOver(true)} />
      )}
      <PerkCallout callout={perkCallout} onDismiss={dismissPerkCallout} />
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
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  handRow: {
    flexDirection: 'row',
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
