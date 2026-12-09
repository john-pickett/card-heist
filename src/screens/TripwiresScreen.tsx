import { useInsideContact } from '../hooks/useInsideContact';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { ActTutorialOverlay } from '../components/ActTutorialOverlay';
import { BuffChip, BuffChipBar } from '../components/BuffChipBar';
import { BuffInfoModal } from '../components/BuffInfoModal';
import { PlayingCard } from '../components/jewelry/PlayingCard';
import { TRIPWIRES_SENSOR_POINTS, TRIPWIRES_TIME_MS } from '../constants/museumBalance';
import { useCardSound } from '../hooks/useCardSound';
import { useHeistInventory } from '../hooks/useHeistInventory';
import { useCrewStore } from '../store/crewStore';
import { tripwiresRemainingMs, useTripwiresStore } from '../store/tripwiresStore';
import { CrewMemberId } from '../types/crew';
import { buffInfoFor } from '../utils/buffInfo';
import {
  isUncovered,
  peakOf,
  SENSOR_SLOTS,
  sensorsDown,
  slotCenter,
  slotRow,
  TRIPWIRES_SLOTS,
  tripwiresScore,
} from '../utils/tripwiresRules';
import theme from '../theme';
import { useTableStyles } from '../hooks/useTableStyles';

const END_DELAY_MS = 900;
const TABLE_COLUMNS = 10;
// Each row sits this far down the card above it
const ROW_OVERLAP = 0.55;

const TOOL_CHIPS: { id: string; icon: string; initials: string }[] = [
  { id: 'wire-cutters', icon: '✂️', initials: 'WC' },
  { id: 'thermal-goggles', icon: '🥽', initials: 'TG' },
  { id: 'spare-key', icon: '🔑', initials: 'SK' },
  { id: 'false-alarm', icon: '🚨', initials: 'FA' },
  { id: 'time-freeze', icon: '🧊', initials: 'TF' },
];
const CREW_CHIPS: { id: CrewMemberId; icon: string; initials: string }[] = [
  { id: 'lacey', icon: '🔴', initials: 'LV' },
  { id: 'knuckles', icon: '🤜', initials: 'KN' },
];

type ToolMode = 'wire-cutters' | 'thermal-goggles' | null;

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

export function TripwiresScreen({ onGameEnd, onCancelHeist, showTutorial, onDismissTutorial }: Props) {
  const styles = useTableStyles(baseStyles, 'museum');
  const phase = useTripwiresStore(s => s.phase);
  const contact = useInsideContact(phase === 'idle', useTripwiresStore(s => s.redeal));
  const tableau = useTripwiresStore(s => s.tableau);
  const faceUp = useTripwiresStore(s => s.faceUp);
  const stock = useTripwiresStore(s => s.stock);
  const discard = useTripwiresStore(s => s.discard);
  const cleared = useTripwiresStore(s => s.cleared);
  const chain = useTripwiresStore(s => s.chain);
  const chainPoints = useTripwiresStore(s => s.chainPoints);
  const clearPoints = useTripwiresStore(s => s.clearPoints);
  const startTime = useTripwiresStore(s => s.startTime);
  const timeBonusMs = useTripwiresStore(s => s.timeBonusMs);
  const freezeUntilMs = useTripwiresStore(s => s.freezeUntilMs);
  const heldCard = useTripwiresStore(s => s.heldCard);
  const bypassActive = useTripwiresStore(s => s.bypassActive);
  const bonusCutActive = useTripwiresStore(s => s.bonusCutActive);
  const laceyActive = useTripwiresStore(s => s.laceyActive);
  const clearCard = useTripwiresStore(s => s.clearCard);
  const drawCard = useTripwiresStore(s => s.drawCard);
  const timeoutGame = useTripwiresStore(s => s.timeoutGame);
  const endTimeFreeze = useTripwiresStore(s => s.endTimeFreeze);
  const activeHeistCrew = useCrewStore(s => s.activeHeistCrew);
  const { items: inventoryItems, removeItem } = useHeistInventory();
  const { playTap } = useCardSound();
  const { width } = useWindowDimensions();
  const [now, setNow] = useState(Date.now());
  const [toolMode, setToolMode] = useState<ToolMode>(null);
  const [buffInfoVisible, setBuffInfoVisible] = useState(false);

  const running = phase === 'idle' || phase === 'playing';

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const state = useTripwiresStore.getState();
      if (state.freezeUntilMs !== null && t >= state.freezeUntilMs) endTimeFreeze();
      if (state.phase === 'playing' && state.freezeUntilMs === null && tripwiresRemainingMs(state, t) <= 0) timeoutGame();
    }, 100);
    return () => clearInterval(interval);
  }, [running, endTimeFreeze, timeoutGame]);

  useEffect(() => {
    if (running) return;
    setToolMode(null);
    const timer = setTimeout(onGameEnd, END_DELAY_MS);
    return () => clearTimeout(timer);
  }, [running, onGameEnd]);

  const remainingMs = tripwiresRemainingMs({ startTime, timeBonusMs, freezeUntilMs }, now);
  const totalMs = TRIPWIRES_TIME_MS + timeBonusMs;
  const isFrozen = freezeUntilMs !== null && now < freezeUntilMs;
  const qty = (id: string) => inventoryItems.find(e => e.itemId === id)?.quantity ?? 0;
  const sensors = sensorsDown(tableau);
  const score = tripwiresScore({ tableau, cleared, chain, chainPoints, clearPoints, laceyActive });
  const top = discard[discard.length - 1];
  const cardWidth = Math.floor((width - theme.spacing.md * 2) / TABLE_COLUMNS) - 2;
  const cardHeight = Math.round(cardWidth * 1.4);
  const unit = (width - theme.spacing.md * 2) / TABLE_COLUMNS;
  const peakHidden = (p: number) => tableau.some((c, slot) => c !== null && !faceUp[slot] && peakOf(slot) === p);

  const useTool = (id: string) => {
    if (id === 'wire-cutters' || id === 'thermal-goggles') {
      setToolMode(m => (m === id ? null : id));
      return;
    }
    const store = useTripwiresStore.getState();
    const actions: Record<string, () => boolean> = {
      'spare-key': store.activateSpareKey,
      'false-alarm': store.activateFalseAlarm,
      'time-freeze': store.activateTimeFreeze,
    };
    if (actions[id]()) removeItem(id);
  };

  const tapCard = (slot: number) => {
    if (!running) return;
    const store = useTripwiresStore.getState();
    if (toolMode === 'thermal-goggles') {
      const peak = peakOf(slot);
      if (peak !== null && store.activateThermalGoggles(peak)) {
        removeItem('thermal-goggles');
        setToolMode(null);
      }
      return;
    }
    if (toolMode === 'wire-cutters') {
      if (store.activateWireCutters(slot)) {
        playTap();
        removeItem('wire-cutters');
        setToolMode(null);
      }
      return;
    }
    if (clearCard(slot)) playTap();
  };

  const tapStock = () => {
    if (!running || toolMode) return;
    if (drawCard()) playTap();
  };

  const chips: BuffChip[] = [];
  for (const tool of TOOL_CHIPS) {
    if (qty(tool.id) === 0) continue;
    const disabled =
      !running
      || (tool.id === 'time-freeze' && (phase !== 'playing' || freezeUntilMs !== null))
      || (tool.id === 'spare-key' && (heldCard !== null || discard.length < 2))
      || (tool.id === 'thermal-goggles' && ![0, 1, 2].some(peakHidden));
    chips.push({ ...tool, isActive: toolMode === tool.id, isPassive: false, isDisabled: disabled, onPress: () => useTool(tool.id) });
  }
  if (bypassActive) chips.push({ id: 'bypass-loop', icon: '🔁', initials: 'BL', isActive: true, isPassive: true, isDisabled: false });
  if (bonusCutActive) chips.push({ id: 'bonus-cut', icon: '💰', initials: 'BC', isActive: true, isPassive: true, isDisabled: false });
  if (contact.chip) chips.push(contact.chip);
  for (const crew of CREW_CHIPS) {
    if (activeHeistCrew.includes(crew.id)) chips.push({ ...crew, isActive: true, isPassive: true, isDisabled: false, isCrew: true });
  }

  const status =
    phase === 'timeout' ? (sensors > 0 ? "⏰ Time's up. You slip in past the sensors you cut." : "⏰ Time's up, and every sensor is still live.")
      : phase === 'done' ? (cleared === TRIPWIRES_SLOTS ? '🔓 Every wire cut. The gallery is wide open.'
        : sensors > 0 ? '🚨 The draw pile is spent. You slip in past the sensors you cut.' : '🚨 Out of cards with every sensor live. Spotted.')
        : toolMode === 'wire-cutters' ? '✂️ Tap any uncovered card to cut it free.'
          : toolMode === 'thermal-goggles' ? '🥽 Tap a card in the peak you want to see.'
            : phase === 'idle' ? 'Clear any card one rank above or below the discard. The clock starts on your first tap.'
              : chain >= 3 ? `Chain of ${chain}! Keep it going.`
                : 'Clear cards one rank up or down. Kings and aces connect. Tap the pile when you are stuck.';

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>TRIPWIRES</Text>
        <View style={[styles.badge, isFrozen && styles.badgeFrozen, !isFrozen && remainingMs <= totalMs * 0.15 && running && styles.badgeDanger]}>
          <Text style={styles.badgeText}>{isFrozen ? '🧊 ' : ''}{formatTime(remainingMs)}</Text>
        </View>
        <View style={styles.badge}>
          <Text style={[styles.badgeText, styles.scoreText]}>{score}</Text>
        </View>
      </View>

      {chips.length > 0 && (
        <View style={styles.chipBar}>
          <BuffChipBar chips={chips} onInfoPress={() => setBuffInfoVisible(true)} />
        </View>
      )}

      <View style={styles.sensorRow}>
        {SENSOR_SLOTS.map(slot => (
          <Text key={slot} style={[styles.sensor, tableau[slot] === null && styles.sensorDown]}>
            {tableau[slot] === null ? '✓ SENSOR CUT' : '● SENSOR LIVE'}
          </Text>
        ))}
      </View>

      <View style={[styles.table, { height: cardHeight * (1 + 3 * ROW_OVERLAP) }]}>
        {Array.from({ length: TRIPWIRES_SLOTS }, (_, slot) => {
          const entry = tableau[slot];
          const left = slotCenter(slot) * unit - cardWidth / 2;
          const topOffset = slotRow(slot) * cardHeight * ROW_OVERLAP;
          if (!entry) {
            if (!SENSOR_SLOTS.includes(slot)) return null;
            return (
              <View key={slot} style={[styles.sensorGap, { left, top: topOffset, width: cardWidth, height: cardHeight }]}>
                <Text style={styles.sensorGapText}>✓</Text>
              </View>
            );
          }
          const open = isUncovered(tableau, slot);
          const pickable = toolMode === 'wire-cutters' ? open : toolMode === 'thermal-goggles' ? peakOf(slot) !== null && !faceUp[slot] : false;
          return (
            <TouchableOpacity
              key={entry.instanceId}
              activeOpacity={0.8}
              disabled={!running || (!open && !pickable)}
              onPress={() => tapCard(slot)}
              style={[styles.slot, { left, top: topOffset }]}
            >
              <PlayingCard
                card={entry.card}
                faceDown={!faceUp[slot]}
                width={cardWidth}
                style={[SENSOR_SLOTS.includes(slot) && styles.sensorCard, pickable && styles.cardPickable]}
              />
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.pileRow}>
        <TouchableOpacity activeOpacity={0.8} disabled={!running || stock.length === 0 || toolMode !== null} onPress={tapStock} style={styles.pile}>
          {stock.length > 0 ? (
            <PlayingCard card={stock[0].card} faceDown width={56} />
          ) : (
            <View style={[styles.pileEmpty, { width: 56, height: 78 }]} />
          )}
          <Text style={styles.pileLabel}>{stock.length} to draw</Text>
        </TouchableOpacity>
        <View style={styles.pile}>
          {top ? <PlayingCard card={top.card} width={64} /> : <View style={[styles.pileEmpty, { width: 64, height: 90 }]} />}
          <Text style={styles.pileLabel}>{chain > 0 ? `Chain ${chain}` : 'Discard'}</Text>
        </View>
        {heldCard && (
          <TouchableOpacity
            activeOpacity={0.8}
            disabled={!running}
            onPress={() => useTripwiresStore.getState().returnSpareKey() && playTap()}
            style={styles.pile}
          >
            <PlayingCard card={heldCard.card} width={56} style={styles.cardHeld} />
            <Text style={styles.pileLabel}>🔑 Tap to bring back</Text>
          </TouchableOpacity>
        )}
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
        <BuffInfoModal visible actTitle="Tripwires" buffList={[...buffInfoFor(chips), ...(contact.info ? [contact.info] : [])]} onClose={() => setBuffInfoVisible(false)} />
      )}

      {showTutorial && (
        <ActTutorialOverlay
          title="Act 1 Tutorial: Tripwires"
          paragraph={`The gallery is strung with tripwires. Clear any uncovered card one rank above or below the discard (kings and aces connect), and a card turns over once nothing covers it. Long chains without drawing score extra. The three peak cards are the sensors, worth ${TRIPWIRES_SENSOR_POINTS} each: cut at least one or you're spotted. You have ${TRIPWIRES_TIME_MS / 1000} seconds from your first tap.`}
          onDismiss={onDismissTutorial}
        >
          <View style={styles.tutorialCards}>
            <PlayingCard card={{ rank: '7', suit: 'clubs', id: 't1' }} width={44} />
            <Text style={styles.tutorialArrow}>→</Text>
            <PlayingCard card={{ rank: '8', suit: 'hearts', id: 't2' }} width={44} />
            <Text style={styles.tutorialArrow}>→</Text>
            <PlayingCard card={{ rank: '9', suit: 'spades', id: 't3' }} width={44} />
          </View>
        </ActTutorialOverlay>
      )}
    </View>
  );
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
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
  },
  badgeFrozen: {
    borderColor: theme.colors.successTeal,
  },
  badgeDanger: {
    backgroundColor: theme.colors.timerDangerBg,
  },
  badgeText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  scoreText: {
    color: theme.colors.gold,
  },
  chipBar: {
    paddingHorizontal: theme.spacing.md,
  },
  sensorRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  sensor: {
    color: theme.colors.errorRed,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1,
  },
  sensorDown: {
    color: theme.colors.greenLight,
  },
  table: {
    marginHorizontal: theme.spacing.md,
    marginTop: theme.spacing.xs,
  },
  slot: {
    position: 'absolute',
  },
  sensorCard: {
    borderColor: theme.locationAccents.museum,
    borderWidth: theme.borderWidths.thick,
  },
  cardPickable: {
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
  },
  sensorGap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.greenLight,
    borderStyle: 'dashed',
  },
  sensorGapText: {
    color: theme.colors.greenLight,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.black,
  },
  pileRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: theme.spacing.xl,
    marginTop: theme.spacing.lg,
  },
  pile: {
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  pileEmpty: {
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
    borderStyle: 'dashed',
  },
  pileLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
  },
  cardHeld: {
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
  },
  statusBox: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    minHeight: 56,
  },
  statusText: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
  },
  footer: {
    marginTop: 'auto',
    padding: theme.spacing.md,
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radii.r12,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
  },
  cancelBtnText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  tutorialCards: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginVertical: theme.spacing.md,
  },
  tutorialArrow: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.black,
  },
});
