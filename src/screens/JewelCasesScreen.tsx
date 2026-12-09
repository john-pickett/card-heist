import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { ActTutorialOverlay } from '../components/ActTutorialOverlay';
import { BuffChip, BuffChipBar } from '../components/BuffChipBar';
import { BuffInfo, BuffInfoModal } from '../components/BuffInfoModal';
import { PlayingCard } from '../components/jewelry/PlayingCard';
import { DEADLOCK_PAYS_AS, JEWEL_CASE_COUNT } from '../constants/jewelryBalance';
import { getGear } from '../data/crewGear';
import { gearChipInitials, gearInfo } from '../utils/buffInfo';
import { crewMembers } from '../data/crew';
import { MARKET_ITEMS } from '../data/marketItems';
import { useCardSound } from '../hooks/useCardSound';
import { useCrewStore } from '../store/crewStore';
import { useHeistInventory } from '../hooks/useHeistInventory';
import { useJewelCasesStore } from '../store/jewelCasesStore';
import { CrewMemberId } from '../types/crew';
import { PokerHand } from '../types/jewelCases';
import { JEWEL_PAYTABLE, jewelHandGold, POKER_HAND_LABELS, POKER_HAND_ORDER } from '../utils/pokerHands';
import theme from '../theme';
import { useTableStyles } from '../hooks/useTableStyles';

const CREW_CHIPS: { id: CrewMemberId; icon: string; initials: string }[] = [
  { id: 'bishop', icon: '♝', initials: 'BI' },
  { id: 'deadlock', icon: '🔒', initials: 'DL' },
  { id: 'morrow', icon: '💼', initials: 'MO' },
];

const PAYTABLE_ROWS = POKER_HAND_ORDER.filter(h => h !== 'nothing').reverse();

interface Props {
  onGameEnd: () => void;
  showTutorial: boolean;
  onDismissTutorial: () => void;
}

export function JewelCasesScreen({ onGameEnd, showTutorial, onDismissTutorial }: Props) {
  const styles = useTableStyles(baseStyles, 'jewelry');
  const phase = useJewelCasesStore(s => s.phase);
  const cases = useJewelCasesStore(s => s.cases);
  const caseIndex = useJewelCasesStore(s => s.caseIndex);
  const appraiserActive = useJewelCasesStore(s => s.appraiserActive);
  const peekCards = useJewelCasesStore(s => s.peekCards);
  const pasteSwapActive = useJewelCasesStore(s => s.pasteSwapActive);
  const secondDrawActive = useJewelCasesStore(s => s.secondDrawActive);
  const toggleHold = useJewelCasesStore(s => s.toggleHold);
  const draw = useJewelCasesStore(s => s.draw);
  const nextCase = useJewelCasesStore(s => s.nextCase);
  const trayReady = useJewelCasesStore(s => s.trayReady);
  const activateVelvetTray = useJewelCasesStore(s => s.activateVelvetTray);
  const activeHeistCrew = useCrewStore(s => s.activeHeistCrew);
  const { items: inventoryItems, removeItem } = useHeistInventory();
  const { playTap } = useCardSound();
  const { width } = useWindowDimensions();
  const [buffInfoVisible, setBuffInfoVisible] = useState(false);

  const done = phase === 'done';
  const revealed = phase === 'revealed';
  const locked = done || revealed;
  const lastCase = caseIndex === cases.length - 1;
  const shownIndex = done ? cases.length - 1 : caseIndex;
  const current = cases[shownIndex];
  const lastResolved = [...cases].reverse().find(c => c.result !== null) ?? null;
  const qty = (id: string) => inventoryItems.find(e => e.itemId === id)?.quantity ?? 0;
  const cardWidth = Math.min(64, Math.floor((width - theme.spacing.md * 2 - theme.spacing.sm * 4) / 5));

  const chips: BuffChip[] = [];
  if (qty('loupe') > 0) {
    chips.push({
      id: 'loupe', icon: '🔍', initials: 'LP', isActive: peekCards !== null, isPassive: false, isDisabled: locked || peekCards !== null,
      onPress: () => { if (useJewelCasesStore.getState().activateLoupe()) removeItem('loupe'); },
    });
  }
  if (trayReady) {
    chips.push({
      id: 'velvet-tray', icon: getGear('velvet-tray').icon, initials: gearChipInitials('velvet-tray'), isActive: false, isPassive: false,
      isDisabled: !revealed, onPress: activateVelvetTray,
    });
  }
  if (secondDrawActive) chips.push({ id: 'second-draw', icon: '🔁', initials: 'SD', isActive: true, isPassive: true, isDisabled: false });
  if (pasteSwapActive) chips.push({ id: 'paste-swap', icon: '💎', initials: 'PS', isActive: true, isPassive: true, isDisabled: false });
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
    ...(trayReady ? [gearInfo('velvet-tray')] : []),
    ...CREW_CHIPS.filter(c => activeHeistCrew.includes(c.id)).map(c => {
      const member = crewMembers.find(m => m.id === c.id)!;
      return { icon: c.icon, initials: c.initials, name: member.nickname, effect: member.summary, label: 'crew' as const };
    }),
  ];

  const resultLine = (hand: PokerHand | null, gold: number, nearMiss: boolean) =>
    hand === null ? '' : `${nearMiss ? `Close call · paid as ${POKER_HAND_LABELS[DEADLOCK_PAYS_AS]}` : POKER_HAND_LABELS[hand]}  +${gold}`;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>JEWEL CASES</Text>
        <View style={styles.progressBadge}>
          <Text style={styles.progressText}>Case {Math.min(shownIndex + 1, JEWEL_CASE_COUNT)}/{JEWEL_CASE_COUNT}</Text>
        </View>
      </View>

      {chips.length > 0 && (
        <View style={styles.chipBar}>
          <BuffChipBar chips={chips} onInfoPress={() => setBuffInfoVisible(true)} />
        </View>
      )}

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.caseTrack}>
          {cases.map((c, i) => (
            <View key={i} style={[styles.caseChip, i === shownIndex && !done && styles.caseChipActive]}>
              <Text style={styles.caseChipLabel}>CASE {i + 1}</Text>
              <Text style={[styles.caseChipValue, c.result !== null && styles.caseChipValueDone]}>
                {c.result === null ? (i === shownIndex ? 'Open' : '—') : `+${c.gold}`}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.handRow}>
          {current?.hand.map((card, i) => {
            const held = current.held[i];
            return (
              <TouchableOpacity
                key={card.instanceId}
                activeOpacity={0.8}
                disabled={locked}
                onPress={() => {
                  playTap();
                  toggleHold(i);
                }}
                style={styles.handSlot}
              >
                <Text style={[styles.holdLabel, !held && styles.holdLabelHidden]}>HELD</Text>
                <PlayingCard card={card.card} width={cardWidth} style={held && styles.cardHeld} />
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.resultText}>
          {locked && lastResolved
            ? resultLine(lastResolved.result, lastResolved.gold, lastResolved.nearMissPaid)
            : lastResolved && caseIndex > 0
              ? `Last case: ${resultLine(lastResolved.result, lastResolved.gold, lastResolved.nearMissPaid)}`
              : 'Tap the cards to hold, then draw.'}
        </Text>

        {peekCards && !done && (
          <View style={styles.peekBlock}>
            <Text style={styles.peekLabel}>Next off the deck, in order</Text>
            <View style={styles.peekRow}>
              {peekCards.map(c => (
                <PlayingCard key={c.instanceId} card={c.card} width={36} />
              ))}
            </View>
          </View>
        )}

        <TouchableOpacity
          style={[styles.drawBtn, done && styles.drawBtnDisabled]}
          disabled={done}
          onPress={() => {
            playTap();
            if (!revealed) draw();
            else {
              nextCase();
              if (lastCase) onGameEnd();
            }
          }}
        >
          <Text style={styles.drawBtnText}>
            {done ? 'Cases cleared' : revealed ? (lastCase ? 'Finish' : 'Next Case') : current?.drawsLeft === 2 ? 'Draw (1 of 2)' : 'Draw'}
          </Text>
        </TouchableOpacity>

        <View style={styles.paytable}>
          <Text style={styles.paytableTitle}>PAYTABLE{pasteSwapActive ? ' · DEUCES WILD' : ''}</Text>
          {PAYTABLE_ROWS.filter(h => pasteSwapActive || h !== 'five-kind').map(h => (
            <View key={h} style={styles.payRow}>
              <Text style={styles.payHand}>{POKER_HAND_LABELS[h]}</Text>
              <Text style={styles.payGold}>{jewelHandGold(h, appraiserActive)}</Text>
            </View>
          ))}
          <View style={styles.payRow}>
            <Text style={styles.payHand}>{POKER_HAND_LABELS.nothing}</Text>
            <Text style={styles.payGold}>{JEWEL_PAYTABLE.nothing}</Text>
          </View>
        </View>
      </ScrollView>

      {buffInfoVisible && (
        <BuffInfoModal visible actTitle="Jewel Cases" buffList={buffList} onClose={() => setBuffInfoVisible(false)} />
      )}

      {showTutorial && (
        <ActTutorialOverlay
          title="Act 2 Tutorial: Jewel Cases"
          paragraph={`Three display cases, one poker hand each. Tap the cards you want to keep, then draw once to replace the rest. Better hands are worth more gold, so build pairs, flushes and straights. After ${JEWEL_CASE_COUNT} cases you're done.`}
          onDismiss={onDismissTutorial}
        >
          <View style={styles.tutorialCards}>
            <PlayingCard card={{ rank: 'K', suit: 'spades', id: 't1' }} width={44} style={styles.cardHeld} />
            <PlayingCard card={{ rank: 'K', suit: 'hearts', id: 't2' }} width={44} style={styles.cardHeld} />
            <PlayingCard card={{ rank: '4', suit: 'clubs', id: 't3' }} width={44} />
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
  progressBadge: {
    backgroundColor: theme.locationPanel.jewelry,
    borderRadius: theme.radii.r8,
    paddingHorizontal: theme.spacing.ten,
    paddingVertical: theme.spacing.xs,
  },
  progressText: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  chipBar: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
  },
  content: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.lg,
  },
  caseTrack: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  caseChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.r8,
    backgroundColor: theme.locationPanel.jewelry,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.cardBorderSubtle,
  },
  caseChipActive: {
    borderColor: theme.locationAccents.jewelry,
  },
  caseChipLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1.2,
  },
  caseChipValue: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
  },
  caseChipValueDone: {
    color: theme.colors.gold,
  },
  handRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  handSlot: {
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  holdLabel: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1,
  },
  holdLabelHidden: {
    opacity: 0,
  },
  cardHeld: {
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
  },
  resultText: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
  },
  peekBlock: {
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  peekRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.spacing.xs,
  },
  peekLabel: {
    color: theme.locationAccents.jewelry,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
  },
  drawBtn: {
    alignSelf: 'center',
    minWidth: 180,
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radii.r12,
    backgroundColor: theme.colors.gold,
  },
  drawBtnDisabled: {
    opacity: 0.5,
  },
  drawBtnText: {
    color: theme.colors.cardText,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1,
  },
  paytable: {
    backgroundColor: theme.locationPanel.jewelry,
    borderRadius: theme.radii.r12,
    padding: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  paytableTitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1.5,
    marginBottom: theme.spacing.xs,
  },
  payRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  payHand: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.sm,
  },
  payGold: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    fontVariant: ['tabular-nums'],
  },
  tutorialCards: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    marginVertical: theme.spacing.md,
  },
});
