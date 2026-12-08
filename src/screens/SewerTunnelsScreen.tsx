import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { ActTutorialOverlay } from '../components/ActTutorialOverlay';
import { BuffChip, BuffChipBar } from '../components/BuffChipBar';
import { BuffInfoModal } from '../components/BuffInfoModal';
import { PlayingCard } from '../components/jewelry/PlayingCard';
import { SEWER_CARDS_PER_SECTION, SEWER_RANKS, SEWER_SECTIONS } from '../constants/museumBalance';
import { useCardSound } from '../hooks/useCardSound';
import { useHeistInventory } from '../hooks/useHeistInventory';
import { useCrewStore } from '../store/crewStore';
import { policeGap, useSewerTunnelsStore } from '../store/sewerTunnelsStore';
import { Suit } from '../types/card';
import { CrewMemberId } from '../types/crew';
import { SewerSource, SewerTarget } from '../types/sewerTunnels';
import { buffInfoFor } from '../utils/buffInfo';
import { legalTargets, movableRun, playerSection, policeSection, SEWER_SUITS } from '../utils/sewerRules';
import theme from '../theme';
import { useTableStyles } from '../hooks/useTableStyles';

const END_DELAY_MS = 1_200;
// How much of each covered card shows in a column
const STACK_OFFSET = 0.3;
const SUIT_SYMBOL: Record<Suit, string> = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };

const TOOL_CHIPS: { id: string; icon: string; initials: string }[] = [
  { id: 'flashlight', icon: '🔦', initials: 'FL' },
  { id: 'crowbar', icon: '🪝', initials: 'CB' },
  { id: 'rat-bait', icon: '🧀', initials: 'RB' },
  { id: 'false-trail', icon: '🧭', initials: 'FT' },
  { id: 'smoke-bomb', icon: '💨', initials: 'SB' },
  { id: 'ex-machina', icon: '🪄', initials: 'EM' },
];
const CREW_CHIPS: { id: CrewMemberId; icon: string; initials: string }[] = [
  { id: 'rat-king', icon: '🐀', initials: 'RK' },
  { id: 'fingers', icon: '🍀', initials: 'FG' },
  { id: 'jinx', icon: '🐈‍⬛', initials: 'JX' },
];

interface Selection {
  from: SewerSource;
  count: number;
}

const sameTarget = (a: SewerTarget, b: SewerTarget) =>
  a.kind === b.kind && (a.kind === 'foundation' || (b.kind !== 'foundation' && a.index === b.index));

interface Props {
  onGameOver: (won: boolean) => void;
  showTutorial: boolean;
  onDismissTutorial: () => void;
}

export function SewerTunnelsScreen({ onGameOver, showTutorial, onDismissTutorial }: Props) {
  const styles = useTableStyles(baseStyles, 'museum');
  const phase = useSewerTunnelsStore(s => s.phase);
  const board = useSewerTunnelsStore(s => s.board);
  const policeSteps = useSewerTunnelsStore(s => s.policeSteps);
  const movesPerSection = useSewerTunnelsStore(s => s.movesPerSection);
  const bonusSections = useSewerTunnelsStore(s => s.bonusSections);
  const smokeMovesLeft = useSewerTunnelsStore(s => s.smokeMovesLeft);
  const history = useSewerTunnelsStore(s => s.history);
  const stormDrainActive = useSewerTunnelsStore(s => s.stormDrainActive);
  const makeMove = useSewerTunnelsStore(s => s.makeMove);
  const activeHeistCrew = useCrewStore(s => s.activeHeistCrew);
  const { items: inventoryItems, removeItem } = useHeistInventory();
  const { playTap } = useCardSound();
  const { width } = useWindowDimensions();
  const [selection, setSelection] = useState<Selection | null>(null);
  const [crowbarMode, setCrowbarMode] = useState(false);
  const [buffInfoVisible, setBuffInfoVisible] = useState(false);

  const playing = phase === 'playing';
  const qty = (id: string) => inventoryItems.find(e => e.itemId === id)?.quantity ?? 0;
  const you = playerSection(board, bonusSections);
  const police = policeSection(policeSteps, movesPerSection);
  const gap = policeGap({ board, policeSteps, movesPerSection, bonusSections, smokeMovesLeft });
  const movesToPolice = movesPerSection - (policeSteps % movesPerSection);
  const targets = selection ? legalTargets(board, selection.from, selection.count) : [];
  const isTarget = (t: SewerTarget) => targets.some(x => sameTarget(x, t));
  const columnCount = board.columns.length;
  const cardWidth = Math.floor((width - theme.spacing.md * 2 - theme.spacing.xs * (columnCount - 1)) / columnCount);
  const cardHeight = Math.round(cardWidth * 1.4);
  const topSlots = board.cells.length + SEWER_SUITS.length;
  const topWidth = Math.min(cardWidth, Math.floor((width - theme.spacing.md * 3 - theme.spacing.xs * topSlots) / topSlots));

  useEffect(() => {
    if (playing) return;
    setSelection(null);
    setCrowbarMode(false);
    const timer = setTimeout(() => onGameOver(phase === 'won'), END_DELAY_MS);
    return () => clearTimeout(timer);
  }, [playing, phase, onGameOver]);

  const tryMove = (to: SewerTarget): boolean => {
    if (!selection || !isTarget(to)) return false;
    if (makeMove({ from: selection.from, to, count: selection.count })) playTap();
    setSelection(null);
    return true;
  };

  const isSelected = (from: SewerSource) => selection?.from.kind === from.kind && selection.from.index === from.index;

  // Tapping the card you picked up sends it home if it can go
  const tapSelected = () => {
    if (!tryMove({ kind: 'foundation' })) setSelection(null);
  };

  const tapColumnCard = (columnIndex: number, cardIndex: number) => {
    if (!playing) return;
    const column = board.columns[columnIndex];
    if (crowbarMode) {
      if (cardIndex < column.length - 1 && useSewerTunnelsStore.getState().activateCrowbar(column[cardIndex].instanceId)) {
        playTap();
        removeItem('crowbar');
        setCrowbarMode(false);
      }
      return;
    }
    const from: SewerSource = { kind: 'column', index: columnIndex };
    const count = column.length - cardIndex;
    if (isSelected(from) && count === selection!.count) return tapSelected();
    if (tryMove(from)) return;
    setSelection(count <= movableRun(column) ? { from, count } : null);
  };

  const tapEmptyColumn = (columnIndex: number) => {
    if (playing) tryMove({ kind: 'column', index: columnIndex });
  };

  const tapCell = (index: number) => {
    if (!playing || crowbarMode) return;
    const from: SewerSource = { kind: 'cell', index };
    if (isSelected(from)) return tapSelected();
    if (tryMove(from)) return;
    setSelection(board.cells[index] ? { from, count: 1 } : null);
  };

  const useTool = (id: string) => {
    setSelection(null);
    if (id === 'crowbar') {
      setCrowbarMode(m => !m);
      return;
    }
    const store = useSewerTunnelsStore.getState();
    const actions: Record<string, () => boolean> = {
      flashlight: store.activateFlashlight,
      'rat-bait': store.activateRatBait,
      'false-trail': store.activateFalseTrail,
      'smoke-bomb': store.activateSmokeBomb,
      'ex-machina': store.activateExMachina,
    };
    if (actions[id]()) removeItem(id);
  };

  const chips: BuffChip[] = [];
  for (const tool of TOOL_CHIPS) {
    if (qty(tool.id) === 0) continue;
    const disabled =
      !playing
      || (tool.id === 'flashlight' && history.length === 0)
      || (tool.id === 'crowbar' && !board.cells.includes(null))
      || (tool.id === 'rat-bait' && policeSteps <= you * movesPerSection)
      || (tool.id === 'false-trail' && policeSteps === 0)
      || (tool.id === 'smoke-bomb' && smokeMovesLeft > 0);
    chips.push({ ...tool, isActive: tool.id === 'crowbar' && crowbarMode, isPassive: false, isDisabled: disabled, onPress: () => useTool(tool.id) });
  }
  if (stormDrainActive) chips.push({ id: 'storm-drain-map', icon: '🗺️', initials: 'SD', isActive: true, isPassive: true, isDisabled: false });
  for (const crew of CREW_CHIPS) {
    if (activeHeistCrew.includes(crew.id)) chips.push({ ...crew, isActive: true, isPassive: true, isDisabled: false, isCrew: true });
  }

  const status =
    phase === 'won' ? '🕳️ You come up through a manhole three streets away. Clear.'
      : phase === 'lost' ? (gap <= 0 ? '🚓 Torches in the tunnel. They have you.' : '🧱 A dead end. No moves left.')
        : crowbarMode ? '🪝 Tap a buried card to pry it into a free cell.'
          : selection ? 'Tap where it goes. Lit spots are legal.'
            : smokeMovesLeft > 0 ? `💨 The police can't see you for ${smokeMovesLeft} more ${smokeMovesLeft === 1 ? 'move' : 'moves'}.`
              : `Sending a card home is free. Every other move counts: the police gain a section every ${movesPerSection} moves (next in ${movesToPolice}).`;

  const renderTopCard = (key: string, content: React.ReactNode, onPress: () => void, lit: boolean, selected: boolean) => (
    <TouchableOpacity
      key={key}
      activeOpacity={0.8}
      disabled={!playing}
      onPress={onPress}
      style={[styles.topSlot, { width: topWidth, height: Math.round(topWidth * 1.4) }, lit && styles.slotLit, selected && styles.slotSelected]}
    >
      {content}
    </TouchableOpacity>
  );

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>SEWER TUNNELS</Text>
        <View style={[styles.badge, gap <= 1 && playing && styles.badgeDanger]}>
          <Text style={styles.badgeText}>{gap <= 0 ? 'Caught' : `${gap} ahead`}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {chips.length > 0 && <BuffChipBar chips={chips} onInfoPress={() => setBuffInfoVisible(true)} />}

        <View style={styles.track}>
          {Array.from({ length: SEWER_SECTIONS }, (_, i) => (
            <View key={i} style={[styles.section, i < you && styles.sectionCleared, i < police && styles.sectionPolice]}>
              {i === Math.min(you, SEWER_SECTIONS - 1) && <Text style={styles.marker}>🏃</Text>}
              {i === police && <Text style={styles.marker}>🚓</Text>}
            </View>
          ))}
          <Text style={styles.exit}>🕳️</Text>
        </View>
        <Text style={styles.trackText}>
          {police < 0 ? `Police ${-police} ${police === -1 ? 'section' : 'sections'} behind the entrance · ` : ''}
          {SEWER_CARDS_PER_SECTION} cards home clears a section
        </Text>

        <View style={styles.topRow}>
          <View style={styles.topGroup}>
            {board.cells.map((cell, i) =>
              renderTopCard(
                `cell-${i}`,
                cell ? <PlayingCard card={cell.card} width={topWidth} /> : null,
                () => tapCell(i),
                isTarget({ kind: 'cell', index: i }),
                isSelected({ kind: 'cell', index: i }),
              ),
            )}
          </View>
          <View style={styles.topGroup}>
            {SEWER_SUITS.map(suit => {
              const home = board.foundations[suit];
              return renderTopCard(
                `home-${suit}`,
                home > 0 ? (
                  <PlayingCard card={{ rank: SEWER_RANKS[home - 1], suit, id: `home-${suit}` }} width={topWidth} />
                ) : (
                  <Text style={styles.homeSuit}>{SUIT_SYMBOL[suit]}</Text>
                ),
                () => tryMove({ kind: 'foundation' }),
                isTarget({ kind: 'foundation' }) && selection !== null && cardSuit(board, selection) === suit,
                false,
              );
            })}
          </View>
        </View>

        <View style={styles.columns}>
          {board.columns.map((column, ci) => {
            const lit = isTarget({ kind: 'column', index: ci });
            const height = cardHeight + Math.max(0, column.length - 1) * cardHeight * STACK_OFFSET;
            const selectedFrom = isSelected({ kind: 'column', index: ci }) ? column.length - selection!.count : -1;
            if (column.length === 0) {
              return (
                <TouchableOpacity
                  key={ci}
                  activeOpacity={0.8}
                  disabled={!playing}
                  onPress={() => tapEmptyColumn(ci)}
                  style={[styles.emptyColumn, { width: cardWidth, height: cardHeight }, lit && styles.slotLit]}
                />
              );
            }
            return (
              <View key={ci} style={{ width: cardWidth, height }}>
                {column.map((entry, i) => {
                  const last = i === column.length - 1;
                  return (
                    <TouchableOpacity
                      key={entry.instanceId}
                      activeOpacity={0.85}
                      disabled={!playing}
                      onPress={() => tapColumnCard(ci, i)}
                      style={[styles.stacked, { top: i * cardHeight * STACK_OFFSET }]}
                    >
                      <PlayingCard
                        card={entry.card}
                        width={cardWidth}
                        corner={!last}
                        style={[
                          selectedFrom !== -1 && i >= selectedFrom && styles.cardSelected,
                          lit && last && styles.cardLit,
                          crowbarMode && !last && styles.cardPickable,
                        ]}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            );
          })}
        </View>

        <Text style={styles.status}>{status}</Text>
      </ScrollView>

      {buffInfoVisible && (
        <BuffInfoModal visible actTitle="Sewer Tunnels" buffList={buffInfoFor(chips)} onClose={() => setBuffInfoVisible(false)} />
      )}

      {showTutorial && (
        <ActTutorialOverlay
          title="Act 3 Tutorial: Sewer Tunnels"
          paragraph={`Get the cards home, ace up by suit, to move through the tunnels: every ${SEWER_CARDS_PER_SECTION} cards home clears a section, and ${SEWER_SECTIONS} sections gets you out. Stack cards down by one rank in alternating colours, or park one in a free cell. Tap a card to pick it up, then tap where it goes. Sending a card home is free, but every other move lets the police close in.`}
          onDismiss={onDismissTutorial}
        >
          <View style={styles.tutorialStack}>
            <PlayingCard card={{ rank: '6', suit: 'spades', id: 't1' }} width={44} />
            <PlayingCard card={{ rank: '5', suit: 'hearts', id: 't2' }} width={44} style={styles.tutorialCard} />
            <PlayingCard card={{ rank: '4', suit: 'clubs', id: 't3' }} width={44} style={styles.tutorialCard} />
          </View>
        </ActTutorialOverlay>
      )}
    </View>
  );
}

function cardSuit(board: ReturnType<typeof useSewerTunnelsStore.getState>['board'], selection: Selection): Suit | null {
  if (selection.from.kind === 'cell') return board.cells[selection.from.index]?.card.suit ?? null;
  const column = board.columns[selection.from.index];
  return column[column.length - 1]?.card.suit ?? null;
}

const baseStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.locationFelt.museum,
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
  badge: {
    backgroundColor: theme.locationPanel.museum,
    borderRadius: theme.radii.r8,
    paddingHorizontal: theme.spacing.ten,
    paddingVertical: theme.spacing.xs,
  },
  badgeDanger: {
    backgroundColor: theme.colors.timerDangerBg,
  },
  badgeText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  content: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.two,
  },
  section: {
    flex: 1,
    height: 30,
    borderRadius: theme.radii.r6,
    backgroundColor: theme.colors.xpTrack,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  sectionCleared: {
    backgroundColor: theme.colors.goldDim,
  },
  sectionPolice: {
    backgroundColor: theme.colors.timerDangerBg,
  },
  marker: {
    fontSize: theme.fontSizes.sm,
  },
  exit: {
    fontSize: theme.fontSizes.lg,
    marginLeft: theme.spacing.xs,
  },
  trackText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    textAlign: 'center',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.spacing.xs,
  },
  topGroup: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  topSlot: {
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
    backgroundColor: theme.colors.bgDarkOverlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeSuit: {
    color: theme.colors.textFaint,
    fontSize: theme.fontSizes.xl,
  },
  slotLit: {
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
  },
  slotSelected: {
    borderColor: theme.locationAccents.museum,
    borderWidth: theme.borderWidths.thick,
  },
  columns: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    marginTop: theme.spacing.sm,
    alignItems: 'flex-start',
  },
  emptyColumn: {
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
    borderStyle: 'dashed',
  },
  stacked: {
    position: 'absolute',
    left: 0,
  },
  cardSelected: {
    borderColor: theme.locationAccents.museum,
    borderWidth: theme.borderWidths.thick,
  },
  cardLit: {
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
  },
  cardPickable: {
    borderColor: theme.colors.orange,
    borderWidth: theme.borderWidths.thick,
  },
  status: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
    marginTop: theme.spacing.sm,
    minHeight: 40,
  },
  tutorialStack: {
    alignItems: 'center',
    marginVertical: theme.spacing.md,
  },
  tutorialCard: {
    marginTop: -40,
  },
});
