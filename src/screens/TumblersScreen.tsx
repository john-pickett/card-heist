import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ActTutorialOverlay } from '../components/ActTutorialOverlay';
import { BuffChip, BuffChipBar } from '../components/BuffChipBar';
import { BuffInfoModal } from '../components/BuffInfoModal';
import { PlayingCard } from '../components/jewelry/PlayingCard';
import { DEEP_POCKETS_MIN_CLICKS } from '../constants/casinoBalance';
import { useCardSound } from '../hooks/useCardSound';
import { useHeistInventory } from '../hooks/useHeistInventory';
import { useCrewStore } from '../store/crewStore';
import { useTumblersStore } from '../store/tumblersStore';
import { Card } from '../types/card';
import { CrewMemberId } from '../types/crew';
import { TumblerFlip, TumblerSafe } from '../types/tumblers';
import { buffInfoFor, gearChipInitials, gearInfo } from '../utils/buffInfo';
import { getGear } from '../data/crewGear';
import { safeBag, tumblersScore } from '../utils/tumblerRules';
import theme from '../theme';
import { useTableStyles } from '../hooks/useTableStyles';

const END_DELAY_MS = 1_200;
const SUIT_SYMBOL: Record<Card['suit'], string> = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };
const cardLabel = (card: Card) => `${card.rank}${SUIT_SYMBOL[card.suit]}`;

const TOOL_CHIPS: { id: string; icon: string; initials: string }[] = [
  { id: 'stethoscope', icon: '🩺', initials: 'ST' },
  { id: 'spare-pick', icon: '🪛', initials: 'SP' },
  { id: 'burn-evidence', icon: '🔥', initials: 'BE' },
];
const CREW_CHIPS: { id: CrewMemberId; icon: string; initials: string }[] = [
  { id: 'bishop', icon: '♝', initials: 'BI' },
  { id: 'deadlock', icon: '🔒', initials: 'DL' },
  { id: 'whisper', icon: '🤫', initials: 'WH' },
];

const STATUS_LABEL: Record<TumblerSafe['status'], string> = {
  open: '',
  banked: 'BANKED',
  cracked: 'CRACKED',
  jammed: 'JAMMED',
};

interface Props {
  onGameEnd: () => void;
  showTutorial: boolean;
  onDismissTutorial: () => void;
}

function flipMessage(flip: TumblerFlip | null, safes: TumblerSafe[]): string {
  if (!flip) return 'Pick a safe, then call the next card higher or lower than the one showing.';
  const safe = safes.find(s => s.id === flip.safeId)!;
  const card = cardLabel(flip.card.card);
  if (flip.saved) return `${card}. 🤫 Whisper eases the dial back. The ${safe.name} holds.`;
  if (flip.result === 'tie') return safe.status === 'open' ? `${card}. A tie. The tumbler doesn't move.` : `${card}. A tie jams the ${safe.name}.`;
  if (flip.result === 'wrong') return `${card}. Wrong call. The ${safe.name} jams and its bag is lost.`;
  if (safe.status === 'cracked') return `${card}. Click! The ${safe.name} swings open for ${safeBag(safe).toLocaleString()} gold.`;
  return `${card}. Click. The ${safe.name} has ${safeBag(safe).toLocaleString()} gold in the bag.`;
}

export function TumblersScreen({ onGameEnd, showTutorial, onDismissTutorial }: Props) {
  const styles = useTableStyles(baseStyles, 'casino');
  const phase = useTumblersStore(s => s.phase);
  const safes = useTumblersStore(s => s.safes);
  const current = useTumblersStore(s => s.current);
  const deckCount = useTumblersStore(s => s.deck.length);
  const lastFlip = useTumblersStore(s => s.lastFlip);
  const burned = useTumblersStore(s => s.burned);
  const hint = useTumblersStore(s => s.hint);
  const featherTouchActive = useTumblersStore(s => s.featherTouchActive);
  const deepPocketsActive = useTumblersStore(s => s.deepPocketsActive);
  const whisperLeft = useTumblersStore(s => s.whisperLeft);
  const secondEarActive = useTumblersStore(s => s.secondEarActive);
  const callSafe = useTumblersStore(s => s.callSafe);
  const bankSafe = useTumblersStore(s => s.bankSafe);
  const activeHeistCrew = useCrewStore(s => s.activeHeistCrew);
  const { items: inventoryItems, removeItem } = useHeistInventory();
  const { playTap } = useCardSound();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [unjamming, setUnjamming] = useState(false);
  const [reopened, setReopened] = useState<string | null>(null);
  const [buffInfoVisible, setBuffInfoVisible] = useState(false);

  const done = phase === 'done';
  const selected = safes.find(s => s.id === selectedId && s.status === 'open') ?? null;
  const qty = (id: string) => inventoryItems.find(e => e.itemId === id)?.quantity ?? 0;
  const anyJammed = safes.some(s => s.status === 'jammed');

  useEffect(() => {
    setReopened(null);
  }, [lastFlip, burned]);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(onGameEnd, END_DELAY_MS);
    return () => clearTimeout(timer);
  }, [done, onGameEnd]);

  // Keep a safe picked so repeat calls on it are one tap
  useEffect(() => {
    if (selectedId !== null && safes.some(s => s.id === selectedId && s.status === 'open')) return;
    setSelectedId(safes.find(s => s.status === 'open')?.id ?? null);
  }, [safes, selectedId]);

  const call = (direction: 'higher' | 'lower') => {
    if (!selected) return;
    playTap();
    callSafe(selected.id, direction);
  };

  // Deep Pockets pays one step further up the ladder
  const bankValue = (safe: TumblerSafe) =>
    deepPocketsActive && safe.clicks >= DEEP_POCKETS_MIN_CLICKS
      ? safe.ladder[Math.min(safe.ladder.length, safe.clicks + 1) - 1]
      : safeBag(safe);

  const useTool = (id: string) => {
    if (id === 'spare-pick') {
      setUnjamming(u => !u);
      return;
    }
    const store = useTumblersStore.getState();
    const used = id === 'stethoscope' ? store.activateStethoscope() : store.burnCard();
    if (used) removeItem(id);
  };

  const unjam = (safeId: number) => {
    if (!useTumblersStore.getState().unjamSafe(safeId)) return;
    removeItem('spare-pick');
    setReopened(safes.find(s => s.id === safeId)?.name ?? null);
    setUnjamming(false);
    setSelectedId(safeId);
  };

  const chips: BuffChip[] = [];
  for (const tool of TOOL_CHIPS) {
    if (qty(tool.id) === 0) continue;
    const disabled = done || (tool.id === 'stethoscope' && hint !== null) || (tool.id === 'spare-pick' && !anyJammed);
    chips.push({ ...tool, isActive: tool.id === 'spare-pick' && unjamming, isPassive: false, isDisabled: disabled, onPress: () => useTool(tool.id) });
  }
  if (featherTouchActive) chips.push({ id: 'feather-touch', icon: '🪶', initials: 'FT', isActive: true, isPassive: true, isDisabled: false });
  if (deepPocketsActive) chips.push({ id: 'deep-pockets', icon: '💼', initials: 'DP', isActive: true, isPassive: true, isDisabled: false });
  for (const crew of CREW_CHIPS) {
    if (!activeHeistCrew.includes(crew.id)) continue;
    const spent = crew.id === 'whisper' && !whisperLeft;
    chips.push({ ...crew, isActive: !spent, isPassive: true, isDisabled: spent, isCrew: true });
  }
  if (secondEarActive) chips.push({ id: 'second-ear', icon: getGear('second-ear').icon, initials: gearChipInitials('second-ear'), isActive: true, isPassive: true, isDisabled: false });

  const status = done
    ? `🔓 The cage is done. You walk out with ${tumblersScore(safes).toLocaleString()} gold.`
    : unjamming ? '🪛 Pick a jammed safe to work open.'
      : reopened ? `🪛 The ${reopened} is open again, starting from the first tumbler.`
      : burned ? `${cardLabel(burned.card)} burned. Call against it instead.`
        : flipMessage(lastFlip, safes);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>TUMBLERS</Text>
        <View style={styles.badge}>
          <Text style={styles.bankedText}>{tumblersScore(safes).toLocaleString()} banked</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {chips.length > 0 && <BuffChipBar chips={chips} onInfoPress={() => setBuffInfoVisible(true)} />}

        <View style={styles.table}>
          {current && <PlayingCard card={current.card} width={72} />}
          <Text style={styles.deckText}>{deckCount} cards in the shoe</Text>
          {hint && <Text style={styles.hint}>🩺 The next card is {hint === 'high' ? 'HIGH (8–K)' : 'LOW (A–7)'}</Text>}
        </View>

        <Text style={styles.status}>{status}</Text>

        {safes.map(safe => {
          const open = safe.status === 'open';
          const pickable = unjamming && safe.status === 'jammed';
          const isSelected = selected?.id === safe.id;
          const next = open ? safe.ladder[safe.clicks] : null;
          return (
            <TouchableOpacity
              key={safe.id}
              activeOpacity={0.8}
              disabled={done || (pickable ? false : !open || unjamming)}
              onPress={() => (pickable ? unjam(safe.id) : setSelectedId(safe.id))}
              style={[styles.safe, isSelected && !unjamming && styles.safeSelected, pickable && styles.safePickable, !open && !pickable && styles.safeClosed]}
            >
              <View style={styles.safeHeader}>
                <Text style={styles.safeName}>{safe.name}</Text>
                {!open && (
                  <Text style={[styles.safeStatus, safe.status === 'jammed' ? styles.safeStatusJammed : styles.safeStatusPaid]}>
                    {STATUS_LABEL[safe.status]}
                  </Text>
                )}
              </View>
              <View style={styles.ladder}>
                {safe.ladder.map((gold, i) => (
                  <View key={i} style={[styles.tumbler, i < safe.clicks && styles.tumblerClicked]}>
                    <Text style={[styles.tumblerText, i < safe.clicks && styles.tumblerTextClicked]}>{gold.toLocaleString()}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.safeBag}>
                {safe.status === 'jammed'
                  ? 'Bag lost'
                  : `Bag ${safeBag(safe).toLocaleString()}${next !== null ? ` · next click ${next.toLocaleString()}` : ''}`}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.dock}>
        <View style={styles.actionRow}>
          <TouchableOpacity style={[styles.btnPrimary, (!selected || unjamming) && styles.btnDisabled]} disabled={!selected || unjamming} onPress={() => call('higher')}>
            <Text style={styles.btnPrimaryText}>▲ Higher</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btnPrimary, (!selected || unjamming) && styles.btnDisabled]} disabled={!selected || unjamming} onPress={() => call('lower')}>
            <Text style={styles.btnPrimaryText}>▼ Lower</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.btnSecondary, (!selected || unjamming) && styles.btnDisabled]}
          disabled={!selected || unjamming}
          onPress={() => selected && bankSafe(selected.id)}
        >
          <Text style={styles.btnSecondaryText}>
            {!selected ? 'Bank' : selected.clicks === 0 ? `Walk away from the ${selected.name}` : `Bank ${bankValue(selected).toLocaleString()} from the ${selected.name}`}
          </Text>
        </TouchableOpacity>
      </View>

      {buffInfoVisible && (
        <BuffInfoModal visible actTitle="Tumblers" buffList={[...buffInfoFor(chips), ...(secondEarActive ? [gearInfo('second-ear')] : [])]} onClose={() => setBuffInfoVisible(false)} />
      )}

      {showTutorial && (
        <ActTutorialOverlay
          title="Act 2 Tutorial: Tumblers"
          paragraph="Three safes share one face-up card. Pick a safe and call whether the next card is higher or lower (aces are low). A right call clicks a tumbler and fills that safe's bag. A wrong call or a tie jams it and the bag is lost. Bank a safe whenever you like, and put your surest calls on the safes worth the most."
          onDismiss={onDismissTutorial}
        >
          <View style={styles.tutorialCards}>
            <PlayingCard card={{ rank: '3', suit: 'spades', id: 't1' }} width={48} />
            <Text style={styles.tutorialArrow}>▲</Text>
            <PlayingCard card={{ rank: 'J', suit: 'hearts', id: 't2' }} width={48} />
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
  },
  bankedText: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  content: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  table: {
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  deckText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
  },
  status: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
    minHeight: 40,
  },
  safe: {
    padding: theme.spacing.md,
    borderRadius: theme.radii.r12,
    backgroundColor: theme.locationPanel.casino,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.cardBorderSubtle,
    gap: theme.spacing.sm,
  },
  safeSelected: {
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
  },
  safeClosed: {
    opacity: 0.6,
  },
  safePickable: {
    borderColor: theme.colors.errorRed,
    borderWidth: theme.borderWidths.thick,
  },
  hint: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
  },
  safeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  safeName: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  safeStatus: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1.2,
  },
  safeStatusPaid: {
    color: theme.colors.gold,
  },
  safeStatusJammed: {
    color: theme.colors.errorRed,
  },
  ladder: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  tumbler: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.r6,
    backgroundColor: theme.colors.xpTrack,
  },
  tumblerClicked: {
    backgroundColor: theme.colors.gold,
  },
  tumblerText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
  },
  tumblerTextClicked: {
    color: theme.colors.cardText,
  },
  safeBag: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.sm,
  },
  dock: {
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
    borderTopWidth: theme.borderWidths.thin,
    borderTopColor: theme.colors.cardBorderSubtle,
    backgroundColor: theme.locationPanel.casino,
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
