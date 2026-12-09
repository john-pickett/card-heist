import { useInsideContact } from '../hooks/useInsideContact';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { ActTutorialOverlay } from '../components/ActTutorialOverlay';
import { BuffChip, BuffChipBar } from '../components/BuffChipBar';
import { BuffInfo, BuffInfoModal } from '../components/BuffInfoModal';
import { PlayingCard } from '../components/jewelry/PlayingCard';
import { SHOWROOM_ALARM_LIMIT, SHOWROOM_MAGPIE_PREVIEW_MS, SHOWROOM_PAIRS, SHOWROOM_TIME_MS } from '../constants/jewelryBalance';
import { getGear } from '../data/crewGear';
import { gearChipInitials, gearInfo } from '../utils/buffInfo';
import { crewMembers } from '../data/crew';
import { MARKET_ITEMS } from '../data/marketItems';
import { useCardSound } from '../hooks/useCardSound';
import { useCrewStore } from '../store/crewStore';
import { useHeistInventory } from '../hooks/useHeistInventory';
import { showroomRemainingMs, useShowroomStore } from '../store/showroomStore';
import { CrewMemberId } from '../types/crew';
import theme from '../theme';
import { useTableStyles } from '../hooks/useTableStyles';

const MISMATCH_SHOW_MS = 900;
const END_DELAY_MS = 700;
const COLUMNS = 4;

const TOOL_CHIPS: { id: string; icon: string; initials: string }[] = [
  { id: 'penlight', icon: '🔦', initials: 'PL' },
  { id: 'false-alarm', icon: '🚨', initials: 'FA' },
  { id: 'time-freeze', icon: '🧊', initials: 'TF' },
];
const CREW_CHIPS: { id: CrewMemberId; icon: string; initials: string }[] = [
  { id: 'knuckles', icon: '🤜', initials: 'KN' },
  { id: 'tico', icon: '⏱️', initials: 'TC' },
  { id: 'magpie', icon: '🐦', initials: 'MG' },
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

export function ShowroomScreen({ onGameEnd, onCancelHeist, showTutorial, onDismissTutorial }: Props) {
  const styles = useTableStyles(baseStyles, 'jewelry');
  const phase = useShowroomStore(s => s.phase);
  const contact = useInsideContact(phase === 'idle', useShowroomStore(s => s.redeal));
  const cards = useShowroomStore(s => s.cards);
  const flipped = useShowroomStore(s => s.flipped);
  const mismatch = useShowroomStore(s => s.mismatch);
  const alarm = useShowroomStore(s => s.alarm);
  const softGlovesLeft = useShowroomStore(s => s.softGlovesLeft);
  const startTime = useShowroomStore(s => s.startTime);
  const timeBonusMs = useShowroomStore(s => s.timeBonusMs);
  const freezeUntilMs = useShowroomStore(s => s.freezeUntilMs);
  const revealUntilMs = useShowroomStore(s => s.revealUntilMs);
  const bonusCutActive = useShowroomStore(s => s.bonusCutActive);
  const magpieActive = useShowroomStore(s => s.magpieActive);
  const mirrorReady = useShowroomStore(s => s.mirrorReady);
  const activatePocketMirror = useShowroomStore(s => s.activatePocketMirror);
  const flipCard = useShowroomStore(s => s.flipCard);
  const clearMismatch = useShowroomStore(s => s.clearMismatch);
  const timeoutGame = useShowroomStore(s => s.timeoutGame);
  const endTimeFreeze = useShowroomStore(s => s.endTimeFreeze);
  const activeHeistCrew = useCrewStore(s => s.activeHeistCrew);
  const { items: inventoryItems, removeItem } = useHeistInventory();
  const { playTap } = useCardSound();
  const { width } = useWindowDimensions();
  const [buffInfoVisible, setBuffInfoVisible] = useState(false);
  const [now, setNow] = useState(Date.now());
  // Magpie cases the room: every card shows before the first flip
  const [previewing, setPreviewing] = useState(magpieActive);

  useEffect(() => {
    if (!previewing || showTutorial) return;
    const timer = setTimeout(() => setPreviewing(false), SHOWROOM_MAGPIE_PREVIEW_MS);
    return () => clearTimeout(timer);
  }, [previewing, showTutorial]);

  const running = phase === 'idle' || phase === 'playing';

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const state = useShowroomStore.getState();
      if (state.freezeUntilMs !== null && t >= state.freezeUntilMs) endTimeFreeze();
      if (state.phase === 'playing' && state.freezeUntilMs === null && showroomRemainingMs(state, t) <= 0) timeoutGame();
    }, 100);
    return () => clearInterval(interval);
  }, [running, endTimeFreeze, timeoutGame]);

  useEffect(() => {
    if (!mismatch) return;
    const timer = setTimeout(clearMismatch, MISMATCH_SHOW_MS);
    return () => clearTimeout(timer);
  }, [mismatch, clearMismatch]);

  useEffect(() => {
    if (running) return;
    const timer = setTimeout(onGameEnd, END_DELAY_MS);
    return () => clearTimeout(timer);
  }, [running, onGameEnd]);

  const remainingMs = showroomRemainingMs({ startTime, timeBonusMs, freezeUntilMs }, now);
  const totalMs = SHOWROOM_TIME_MS + timeBonusMs;
  const isFrozen = freezeUntilMs !== null && now < freezeUntilMs;
  const revealing = revealUntilMs !== null && now < revealUntilMs;
  const matchedPairs = cards.filter(c => c.matched).length / 2;
  const qty = (id: string) => inventoryItems.find(e => e.itemId === id)?.quantity ?? 0;

  const cardWidth = Math.min(78, Math.floor((width - theme.spacing.md * 2 - theme.spacing.sm * (COLUMNS - 1)) / COLUMNS));

  const applyTool = (id: string) => {
    const store = useShowroomStore.getState();
    const used =
      id === 'penlight' ? store.activatePenlight()
        : id === 'false-alarm' ? store.activateFalseAlarm()
          : store.activateTimeFreeze();
    if (used) removeItem(id);
  };

  const chips: BuffChip[] = [];
  for (const tool of TOOL_CHIPS) {
    if (qty(tool.id) === 0) continue;
    const disabled = !running || (tool.id === 'time-freeze' && (phase !== 'playing' || freezeUntilMs !== null)) || (tool.id === 'penlight' && revealing);
    chips.push({ ...tool, isActive: false, isPassive: false, isDisabled: disabled, onPress: () => applyTool(tool.id) });
  }
  if (bonusCutActive) chips.push({ id: 'bonus-cut', icon: '💰', initials: 'BC', isActive: true, isPassive: true, isDisabled: false });
  if (softGlovesLeft > 0) chips.push({ id: 'soft-gloves', icon: '🧤', initials: `${softGlovesLeft}`, isActive: true, isPassive: true, isDisabled: false });
  if (contact.chip) chips.push(contact.chip);
  if (mirrorReady) chips.push({ id: 'pocket-mirror', icon: getGear('pocket-mirror').icon, initials: gearChipInitials('pocket-mirror'), isActive: false, isPassive: false, isDisabled: !running || revealing, onPress: activatePocketMirror });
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
    ...(contact.info ? [contact.info] : []),
    ...(mirrorReady ? [gearInfo('pocket-mirror')] : []),
    ...CREW_CHIPS.filter(c => activeHeistCrew.includes(c.id)).map(c => {
      const member = crewMembers.find(m => m.id === c.id)!;
      return { icon: c.icon, initials: c.initials, name: member.nickname, effect: member.summary, label: 'crew' as const };
    }),
  ];

  const alarmDanger = alarm >= SHOWROOM_ALARM_LIMIT - 2;


  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>THE SHOWROOM</Text>
        <View style={[styles.timerBadge, isFrozen && styles.timerBadgeFrozen, !isFrozen && remainingMs <= totalMs * 0.15 && styles.timerBadgeDanger]}>
          <Text style={styles.timerText}>{isFrozen ? `🧊 ${formatTime(remainingMs)}` : formatTime(remainingMs)}</Text>
        </View>
        <View style={styles.progressBadge}>
          <Text style={styles.progressText}>{matchedPairs}/{SHOWROOM_PAIRS}</Text>
        </View>
      </View>

      <View style={styles.alarmRow}>
        <Text style={styles.alarmLabel}>ALARM</Text>
        {Array.from({ length: SHOWROOM_ALARM_LIMIT }, (_, i) => (
          <View key={i} style={[styles.alarmPip, i < alarm && (alarmDanger ? styles.alarmPipDanger : styles.alarmPipLit)]} />
        ))}
      </View>

      {chips.length > 0 && (
        <View style={styles.chipBar}>
          <BuffChipBar chips={chips} onInfoPress={() => setBuffInfoVisible(true)} />
        </View>
      )}

      <View style={styles.grid}>
        {cards.map(c => {
          const isFlipped = flipped.includes(c.instanceId);
          const faceUp = c.matched || isFlipped || c.known || revealing || previewing || !running;
          return (
            <TouchableOpacity
              key={c.instanceId}
              activeOpacity={0.8}
              disabled={!running || c.matched || previewing}
              onPress={() => {
                playTap();
                flipCard(c.instanceId);
              }}
            >
              <PlayingCard
                card={c.card}
                faceDown={!faceUp}
                width={cardWidth}
                style={[
                  c.matched && styles.cardMatched,
                  isFlipped && styles.cardFlipped,
                  isFlipped && mismatch && styles.cardMismatch,
                  c.known && !c.matched && !isFlipped && styles.cardKnown,
                ]}
              />
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.statusBox}>
        <Text style={styles.statusText}>
          {phase === 'tripped' ? '🚨 The alarm is ringing. Get out!'
            : phase === 'timeout' ? "⏰ Time's up."
              : phase === 'done' ? '💎 Every case is open.'
                : mismatch ? 'No match. The guard glances over…'
                  : previewing ? '🐦 Magpie is casing the trays. Remember what you can…'
                  : phase === 'idle' ? 'Flip two cards. Match every pair before the guard looks up.'
                    : 'Find the matching pairs.'}
        </Text>
      </View>

      {phase === 'idle' && (
        <View style={styles.footer}>
          <TouchableOpacity style={styles.cancelBtn} onPress={onCancelHeist}>
            <Text style={styles.cancelBtnText}>Cancel Heist</Text>
          </TouchableOpacity>
        </View>
      )}

      {buffInfoVisible && (
        <BuffInfoModal visible actTitle="The Showroom" buffList={buffList} onClose={() => setBuffInfoVisible(false)} />
      )}

      {showTutorial && (
        <ActTutorialOverlay
          title="Act 1 Tutorial: The Showroom"
          paragraph={`The jewels sit in matched pairs under the glass. Flip two cards at a time to find each pair. Every miss raises the alarm, and ${SHOWROOM_ALARM_LIMIT} misses bring the guard running. Match all ${SHOWROOM_PAIRS} pairs fast for the biggest bonus.`}
          onDismiss={onDismissTutorial}
        >
          <View style={styles.tutorialCards}>
            <PlayingCard card={{ rank: 'Q', suit: 'diamonds', id: 'tq1' }} width={52} />
            <PlayingCard card={{ rank: 'Q', suit: 'diamonds', id: 'tq2' }} faceDown width={52} />
            <PlayingCard card={{ rank: 'Q', suit: 'hearts', id: 'tq3' }} width={52} />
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
  timerBadge: {
    backgroundColor: theme.locationPanel.jewelry,
    borderRadius: theme.radii.r8,
    paddingHorizontal: theme.spacing.ten,
    paddingVertical: theme.spacing.xs,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
  },
  timerBadgeFrozen: {
    borderColor: theme.locationAccents.jewelry,
  },
  timerBadgeDanger: {
    backgroundColor: theme.colors.timerDangerBg,
    borderColor: theme.colors.errorRed,
  },
  timerText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
    fontVariant: ['tabular-nums'],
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
  alarmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
  },
  alarmLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1.5,
    marginRight: theme.spacing.xs,
  },
  alarmPip: {
    width: 14,
    height: 14,
    borderRadius: theme.radii.r8,
    backgroundColor: theme.colors.xpTrack,
  },
  alarmPipLit: {
    backgroundColor: theme.colors.gold,
  },
  alarmPipDanger: {
    backgroundColor: theme.colors.errorRed,
  },
  chipBar: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
  },
  cardMatched: {
    opacity: 0.45,
    borderColor: theme.colors.gold,
  },
  cardFlipped: {
    borderColor: theme.locationAccents.jewelry,
    borderWidth: theme.borderWidths.thick,
  },
  cardMismatch: {
    borderColor: theme.colors.errorRed,
  },
  cardKnown: {
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
  },

  statusBox: {
    marginTop: theme.spacing.lg,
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
    gap: theme.spacing.sm,
    marginVertical: theme.spacing.md,
  },
});
