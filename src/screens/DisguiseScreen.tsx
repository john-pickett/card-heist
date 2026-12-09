import { useInsideContact } from '../hooks/useInsideContact';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { ActTutorialOverlay } from '../components/ActTutorialOverlay';
import { BuffChip, BuffChipBar } from '../components/BuffChipBar';
import { BuffInfoModal } from '../components/BuffInfoModal';
import { PlayingCard } from '../components/jewelry/PlayingCard';
import { DISGUISE_GRID_SIZE, DISGUISE_TIME_MS } from '../constants/casinoBalance';
import { useCardSound } from '../hooks/useCardSound';
import { useHeistInventory } from '../hooks/useHeistInventory';
import { useCrewStore } from '../store/crewStore';
import { disguiseRemainingMs, useDisguiseStore } from '../store/disguiseStore';
import { CrewMemberId } from '../types/crew';
import { DisguiseLine, DisguiseLineRef } from '../types/disguise';
import { buffInfoFor, gearChipInitials, gearInfo } from '../utils/buffInfo';
import { getGear } from '../data/crewGear';
import { POKER_HAND_LABELS } from '../utils/pokerHands';
import theme from '../theme';
import { useTableStyles } from '../hooks/useTableStyles';

const END_DELAY_MS = 900;
const N = DISGUISE_GRID_SIZE;

const TOOL_CHIPS: { id: string; icon: string; initials: string }[] = [
  { id: 'second-look', icon: '🔄', initials: 'SL' },
  { id: 'rehearsal', icon: '🎬', initials: 'RH' },
  { id: 'forged-papers', icon: '📇', initials: 'FP' },
  { id: 'false-alarm', icon: '🚨', initials: 'FA' },
  { id: 'time-freeze', icon: '🧊', initials: 'TF' },
];
const CREW_CHIPS: { id: CrewMemberId; icon: string; initials: string }[] = [
  { id: 'knuckles', icon: '🤜', initials: 'KN' },
  { id: 'tico', icon: '⏱️', initials: 'TC' },
  { id: 'velvet', icon: '🃏', initials: 'VV' },
];

function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const t = Math.floor((ms % 1000) / 100);
  return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, '0')}.${t}`;
}

interface Props {
  onGameEnd: () => void;
  onCancelHeist: () => void;
  showTutorial: boolean;
  onDismissTutorial: () => void;
}

interface LineScoreProps {
  line: DisguiseLine | undefined;
  lineRef: DisguiseLineRef;
  lanyard: DisguiseLineRef | null;
  choosing: boolean;
  onChoose: (line: DisguiseLineRef) => void;
}

function LineScore({ line, lineRef, lanyard, choosing, onChoose }: LineScoreProps) {
  const styles = useTableStyles(baseStyles, 'casino');
  if (choosing) {
    return (
      <TouchableOpacity style={styles.lanyardPick} onPress={() => onChoose(lineRef)} hitSlop={4}>
        <Text style={styles.lanyardPickText}>×2</Text>
      </TouchableOpacity>
    );
  }
  const isLanyard = lanyard?.kind === lineRef.kind && lanyard.index === lineRef.index;
  if (!line) return <Text style={[styles.lineScoreEmpty, isLanyard && styles.lineScoreLanyard]}>{isLanyard ? '×2' : '·'}</Text>;
  return (
    <Text style={[styles.lineScore, line.points === 0 && styles.lineScoreZero, isLanyard && styles.lineScoreLanyard]}>
      {line.points}
    </Text>
  );
}

export function DisguiseScreen({ onGameEnd, onCancelHeist, showTutorial, onDismissTutorial }: Props) {
  const styles = useTableStyles(baseStyles, 'casino');
  const phase = useDisguiseStore(s => s.phase);
  const contact = useInsideContact(phase === 'idle', useDisguiseStore(s => s.redeal));
  const grid = useDisguiseStore(s => s.grid);
  const current = useDisguiseStore(s => s.current);
  const deck = useDisguiseStore(s => s.deck);
  const lines = useDisguiseStore(s => s.lines);
  const score = useDisguiseStore(s => s.score);
  const startTime = useDisguiseStore(s => s.startTime);
  const timeBonusMs = useDisguiseStore(s => s.timeBonusMs);
  const passScore = useDisguiseStore(s => s.passScore);
  const freezeUntilMs = useDisguiseStore(s => s.freezeUntilMs);
  const bonusCutActive = useDisguiseStore(s => s.bonusCutActive);
  const lanyardPending = useDisguiseStore(s => s.lanyardPending);
  const lanyard = useDisguiseStore(s => s.lanyard);
  const rehearsalLeft = useDisguiseStore(s => s.rehearsalLeft);
  const knucklesPreview = useDisguiseStore(s => s.knucklesPreview);
  const velvetActive = useDisguiseStore(s => s.velvetActive);
  const gloveReady = useDisguiseStore(s => s.gloveReady);
  const placeCard = useDisguiseStore(s => s.placeCard);
  const chooseLanyardLine = useDisguiseStore(s => s.chooseLanyardLine);
  const timeoutGame = useDisguiseStore(s => s.timeoutGame);
  const endTimeFreeze = useDisguiseStore(s => s.endTimeFreeze);
  const activeHeistCrew = useCrewStore(s => s.activeHeistCrew);
  const { items: inventoryItems, removeItem } = useHeistInventory();
  const { playTap } = useCardSound();
  const { width } = useWindowDimensions();
  const [now, setNow] = useState(Date.now());
  const [buffInfoVisible, setBuffInfoVisible] = useState(false);
  // Forged Papers: null when off, -1 waiting for the first card, else the first card's cell
  const [swapFrom, setSwapFrom] = useState<number | null>(null);

  const running = phase === 'idle' || phase === 'playing';

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const state = useDisguiseStore.getState();
      if (state.freezeUntilMs !== null && t >= state.freezeUntilMs) endTimeFreeze();
      if (state.phase === 'playing' && state.freezeUntilMs === null && disguiseRemainingMs(state, t) <= 0) timeoutGame();
    }, 100);
    return () => clearInterval(interval);
  }, [running, endTimeFreeze, timeoutGame]);

  useEffect(() => {
    if (running) return;
    const timer = setTimeout(onGameEnd, END_DELAY_MS);
    return () => clearTimeout(timer);
  }, [running, onGameEnd]);

  const remainingMs = disguiseRemainingMs({ startTime, timeBonusMs, freezeUntilMs }, now);
  const totalMs = DISGUISE_TIME_MS + timeBonusMs;
  const isFrozen = freezeUntilMs !== null && now < freezeUntilMs;
  const qty = (id: string) => inventoryItems.find(e => e.itemId === id)?.quantity ?? 0;
  const placedCount = grid.filter(c => c !== null).length;
  const swapping = swapFrom !== null;
  // Room for five cells plus the row-score column
  const cellWidth = Math.min(62, Math.floor((width - theme.spacing.md * 2 - theme.spacing.xs * N) / (N + 0.6)));
  const rowLine = (row: number) => lines.find(l => l.kind === 'row' && l.index === row);
  const columnLine = (col: number) => lines.find(l => l.kind === 'column' && l.index === col);
  const passed = score >= passScore;
  const bestLine = lines.reduce<DisguiseLine | null>((best, l) => (!best || l.points > best.points ? l : best), null);

  // Knuckles shows the opening deal until the first card lands; Velvet and Rehearsal show what's next
  const upcomingCount = phase === 'idle' && knucklesPreview > 0
    ? knucklesPreview - 1
    : Math.max(rehearsalLeft, velvetActive ? 1 : 0);
  const upcoming = running ? deck.slice(0, Math.min(upcomingCount, N * N - placedCount - 1)) : [];

  const useTool = (id: string) => {
    if (id === 'forged-papers') {
      setSwapFrom(f => (f === null ? -1 : null));
      return;
    }
    const store = useDisguiseStore.getState();
    const actions: Record<string, () => boolean> = {
      'second-look': store.activateSecondLook,
      rehearsal: store.activateRehearsal,
      'false-alarm': store.activateFalseAlarm,
      'time-freeze': store.activateTimeFreeze,
    };
    if (actions[id]()) removeItem(id);
  };

  const tapPlaced = (cell: number) => {
    if (swapFrom === null) return;
    if (swapFrom === -1 || swapFrom === cell) {
      setSwapFrom(swapFrom === cell ? -1 : cell);
      return;
    }
    playTap();
    if (useDisguiseStore.getState().swapCells(swapFrom, cell)) removeItem('forged-papers');
    setSwapFrom(null);
  };

  const chips: BuffChip[] = [];
  for (const tool of TOOL_CHIPS) {
    if (qty(tool.id) === 0) continue;
    const disabled =
      !running || lanyardPending
      || (tool.id === 'time-freeze' && (phase !== 'playing' || freezeUntilMs !== null))
      || (tool.id === 'rehearsal' && rehearsalLeft > 0)
      || (tool.id === 'forged-papers' && placedCount < 2);
    chips.push({ ...tool, isActive: tool.id === 'forged-papers' && swapping, isPassive: false, isDisabled: disabled, onPress: () => useTool(tool.id) });
  }
  if (bonusCutActive) chips.push({ id: 'bonus-cut', icon: '💰', initials: 'BC', isActive: true, isPassive: true, isDisabled: false });
  if (lanyardPending || lanyard) chips.push({ id: 'vip-lanyard', icon: '🪪', initials: 'VIP', isActive: true, isPassive: true, isDisabled: false });
  if (contact.chip) chips.push(contact.chip);
  if (gloveReady) {
    chips.push({
      id: 'sleight-glove', icon: getGear('sleight-glove').icon, initials: gearChipInitials('sleight-glove'), isActive: false, isPassive: false,
      isDisabled: !running || lanyardPending, onPress: () => { if (useDisguiseStore.getState().activateSleightGlove()) playTap(); },
    });
  }
  for (const crew of CREW_CHIPS) {
    if (activeHeistCrew.includes(crew.id)) chips.push({ ...crew, isActive: true, isPassive: true, isDisabled: false, isCrew: true });
  }

  const status =
    phase === 'timeout' ? "⏰ Time's up. The guard has seen enough."
      : phase === 'done' ? (passed ? '🎭 The guard waves you through.' : '👮 The guard spots the forgery.')
        : lanyardPending ? '🪪 Tap ×2 beside a row or under a column. That line scores double.'
          : swapping ? (swapFrom === -1 ? '📇 Tap the first card to move.' : '📇 Tap the card to swap it with.')
            : phase === 'idle' ? 'Place each card on the grid. Every row and column scores as a poker hand.'
              : bestLine && bestLine.points > 0 ? `Best line so far: ${POKER_HAND_LABELS[bestLine.hand]} for ${bestLine.points}.`
                : 'Build pairs, flushes and straights across the rows and columns.';

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>THE DISGUISE</Text>
        <View style={[styles.badge, isFrozen && styles.badgeFrozen, !isFrozen && remainingMs <= totalMs * 0.15 && running && styles.badgeDanger]}>
          <Text style={styles.timerText}>{isFrozen ? '🧊 ' : ''}{formatTime(remainingMs)}</Text>
        </View>
        <View style={styles.badge}>
          <Text style={[styles.scoreText, passed && styles.scorePassed]}>
            {score}/{passScore}
          </Text>
        </View>
      </View>

      {chips.length > 0 && (
        <View style={styles.chipBar}>
          <BuffChipBar chips={chips} onInfoPress={() => setBuffInfoVisible(true)} />
        </View>
      )}

      <View style={styles.dealRow}>
        <View style={styles.dealSlot}>
          {current ? <PlayingCard card={current.card} width={58} /> : <View style={styles.dealEmpty} />}
        </View>
        <View style={styles.dealInfo}>
          <Text style={styles.dealLabel}>NEXT CARD</Text>
          <Text style={styles.dealCount}>{current ? `${N * N - placedCount} left to place` : 'Grid full'}</Text>
          {upcoming.length > 0 && (
            <View style={styles.upcomingRow}>
              <Text style={styles.upcomingLabel}>THEN</Text>
              {upcoming.map(c => (
                <PlayingCard key={c.instanceId} card={c.card} width={38} />
              ))}
            </View>
          )}
        </View>
      </View>

      <View style={styles.board}>
        {Array.from({ length: N }, (_, row) => (
          <View key={row} style={styles.boardRow}>
            {Array.from({ length: N }, (_, col) => {
              const cell = row * N + col;
              const placed = grid[cell];
              return placed ? (
                <TouchableOpacity key={cell} activeOpacity={0.8} disabled={!swapping} onPress={() => tapPlaced(cell)}>
                  <PlayingCard card={placed.card} width={cellWidth} style={swapFrom === cell && styles.cardSwapping} />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  key={cell}
                  activeOpacity={0.7}
                  disabled={!running || !current || lanyardPending || swapping}
                  onPress={() => {
                    playTap();
                    placeCard(cell);
                  }}
                  style={[styles.emptyCell, { width: cellWidth, height: Math.round(cellWidth * 1.4) }]}
                />
              );
            })}
            <View style={[styles.lineScoreCell, { width: cellWidth * 0.6 }]}>
              <LineScore line={rowLine(row)} lineRef={{ kind: 'row', index: row }} lanyard={lanyard} choosing={lanyardPending} onChoose={chooseLanyardLine} />
            </View>
          </View>
        ))}
        <View style={styles.boardRow}>
          {Array.from({ length: N }, (_, col) => (
            <View key={col} style={[styles.lineScoreCell, { width: cellWidth }]}>
              <LineScore line={columnLine(col)} lineRef={{ kind: 'column', index: col }} lanyard={lanyard} choosing={lanyardPending} onChoose={chooseLanyardLine} />
            </View>
          ))}
          <View style={{ width: cellWidth * 0.6 }} />
        </View>
      </View>

      <View style={styles.statusBox}>
        <Text style={styles.statusText}>{status}</Text>
      </View>

      {phase === 'idle' && (
        <View style={styles.footer}>
          <TouchableOpacity style={styles.cancelBtn} onPress={onCancelHeist}>
            <Text style={styles.cancelBtnText}>Cancel Heist</Text>
          </TouchableOpacity>
        </View>
      )}

      {buffInfoVisible && (
        <BuffInfoModal visible actTitle="The Disguise" buffList={[...buffInfoFor(chips), ...(gloveReady ? [gearInfo('sleight-glove')] : []), ...(contact.info ? [contact.info] : [])]} onClose={() => setBuffInfoVisible(false)} />
      )}

      {showTutorial && (
        <ActTutorialOverlay
          title="Act 1 Tutorial: The Disguise"
          paragraph={`Forge a badge good enough for the casino floor. Cards are dealt one at a time, and you place each on the 5×5 grid. Every row and column scores as a poker hand: pair 2, two pair 5, trips 10, straight 15, flush 20, full house 25. Score ${passScore} to get past the guard, and every point over that raises your bonus. You have ${DISGUISE_TIME_MS / 1000} seconds once you place your first card.`}
          onDismiss={onDismissTutorial}
        >
          <View style={styles.tutorialCards}>
            <PlayingCard card={{ rank: '9', suit: 'clubs', id: 't1' }} width={40} />
            <PlayingCard card={{ rank: '9', suit: 'hearts', id: 't2' }} width={40} />
            <PlayingCard card={{ rank: '9', suit: 'spades', id: 't3' }} width={40} />
            <PlayingCard card={{ rank: '4', suit: 'diamonds', id: 't4' }} width={40} />
            <PlayingCard card={{ rank: '4', suit: 'clubs', id: 't5' }} width={40} />
          </View>
        </ActTutorialOverlay>
      )}
    </View>
  );
}

const baseStyles = StyleSheet.create({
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
  badge: {
    backgroundColor: theme.locationPanel.casino,
    borderRadius: theme.radii.r8,
    paddingHorizontal: theme.spacing.ten,
    paddingVertical: theme.spacing.xs,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
  },
  badgeFrozen: {
    borderColor: theme.colors.gold,
  },
  badgeDanger: {
    backgroundColor: theme.colors.timerDangerBg,
    borderColor: theme.colors.errorRed,
  },
  timerText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
    fontVariant: ['tabular-nums'],
  },
  scoreText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  scorePassed: {
    color: theme.colors.gold,
  },
  chipBar: {
    paddingHorizontal: theme.spacing.md,
  },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  upcomingLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1.2,
  },
  cardSwapping: {
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
  },
  lanyardPick: {
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.r6,
    backgroundColor: theme.colors.gold,
  },
  lanyardPickText: {
    color: theme.colors.cardText,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
  },
  lineScoreLanyard: {
    color: theme.colors.gold,
    textDecorationLine: 'underline',
  },
  dealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
  },
  dealSlot: {
    minWidth: 58,
  },
  dealEmpty: {
    width: 58,
    height: Math.round(58 * 1.4),
  },
  dealInfo: {
    gap: theme.spacing.xs,
  },
  dealLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1.2,
  },
  dealCount: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  board: {
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
  },
  boardRow: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    alignItems: 'center',
  },
  emptyCell: {
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
    backgroundColor: theme.locationPanel.casino,
  },
  lineScoreCell: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  lineScore: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.black,
  },
  lineScoreZero: {
    color: theme.colors.textMuted,
  },
  lineScoreEmpty: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
  },
  statusBox: {
    marginTop: theme.spacing.md,
    marginHorizontal: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radii.r8,
    backgroundColor: theme.colors.bgStory,
  },
  statusText: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
  },
  footer: {
    marginTop: 'auto',
    padding: theme.spacing.md,
    alignItems: 'center',
  },
  cancelBtn: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.r8,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
  },
  cancelBtnText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
  },
  tutorialCards: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.spacing.xs,
    marginVertical: theme.spacing.md,
  },
});
