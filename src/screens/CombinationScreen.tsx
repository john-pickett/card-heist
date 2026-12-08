import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ActTutorialOverlay } from '../components/ActTutorialOverlay';
import { BuffChip, BuffChipBar } from '../components/BuffChipBar';
import { BuffInfoModal } from '../components/BuffInfoModal';
import { useCardSound } from '../hooks/useCardSound';
import { useHeistInventory } from '../hooks/useHeistInventory';
import { useCombinationStore } from '../store/combinationStore';
import { useCrewStore } from '../store/crewStore';
import { Rank } from '../types/card';
import { CombinationVault, SlotClue, SlotMark } from '../types/combination';
import { CrewMemberId } from '../types/crew';
import { buffInfoFor } from '../utils/buffInfo';
import { combinationLoot, countedGuesses, nextCrackWorth, vaultLoot } from '../utils/combinationRules';
import theme from '../theme';
import { useTableStyles } from '../hooks/useTableStyles';

const END_DELAY_MS = 1_200;

const TOOL_CHIPS: { id: string; icon: string; initials: string }[] = [
  { id: 'smudge-powder', icon: '🖐️', initials: 'SP' },
  { id: 'uv-lamp', icon: '💡', initials: 'UV' },
  { id: 'practice-run', icon: '🗒️', initials: 'PR' },
];
const CREW_CHIPS: { id: CrewMemberId; icon: string; initials: string }[] = [
  { id: 'professor', icon: '🎓', initials: 'PF' },
  { id: 'deadlock', icon: '🔒', initials: 'DL' },
];

const MARK_STYLE: Record<SlotMark, object> = {
  exact: { backgroundColor: theme.colors.greenSuccess },
  present: { backgroundColor: theme.colors.goldDim },
  near: { backgroundColor: theme.colors.orange },
  absent: { backgroundColor: theme.colors.gray },
};

interface Props {
  onGameEnd: () => void;
  showTutorial: boolean;
  onDismissTutorial: () => void;
}

function ClueTile({ rank, clue }: { rank: Rank; clue: SlotClue }) {
  const styles = useTableStyles(baseStyles, 'museum');
  return (
    <View style={[styles.tile, MARK_STYLE[clue.mark]]}>
      <Text style={styles.tileText}>{rank}</Text>
      {clue.direction && <Text style={styles.tileArrow}>{clue.direction === 'higher' ? '▲' : '▼'}</Text>}
    </View>
  );
}

function vaultLine(vault: CombinationVault, free: boolean): string {
  if (vault.cracked) return `Cracked for ${vaultLoot(vault).toLocaleString()} gold`;
  const used = countedGuesses(vault);
  return `${used} ${used === 1 ? 'guess' : 'guesses'} · par ${vault.par} · next crack pays ${nextCrackWorth(vault, free).toLocaleString()}`;
}

export function CombinationScreen({ onGameEnd, showTutorial, onDismissTutorial }: Props) {
  const styles = useTableStyles(baseStyles, 'museum');
  const phase = useCombinationStore(s => s.phase);
  const vaults = useCombinationStore(s => s.vaults);
  const poolLeft = useCombinationStore(s => s.poolLeft);
  const poolSize = useCombinationStore(s => s.poolSize);
  const codeBookActive = useCombinationStore(s => s.codeBookActive);
  const professorActive = useCombinationStore(s => s.professorActive);
  const practiceRunArmed = useCombinationStore(s => s.practiceRunArmed);
  const submitGuess = useCombinationStore(s => s.submitGuess);
  const walkAway = useCombinationStore(s => s.walkAway);
  const activeHeistCrew = useCrewStore(s => s.activeHeistCrew);
  const { items: inventoryItems, removeItem } = useHeistInventory();
  const { playTap } = useCardSound();
  const [selectedId, setSelectedId] = useState(0);
  const [entry, setEntry] = useState<(Rank | null)[]>([]);
  const [confirmWalk, setConfirmWalk] = useState(false);
  const [buffInfoVisible, setBuffInfoVisible] = useState(false);

  const done = phase === 'done';
  const vault = vaults.find(v => v.id === selectedId) ?? vaults[0];
  const qty = (id: string) => inventoryItems.find(e => e.itemId === id)?.quantity ?? 0;
  const freeNext = (v: CombinationVault) => practiceRunArmed || (professorActive && v.guesses.length === 0);
  const loot = combinationLoot(vaults);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(onGameEnd, END_DELAY_MS);
    return () => clearTimeout(timer);
  }, [done, onGameEnd]);

  // A fresh entry row whenever the vault changes; move off a vault once it's cracked
  useEffect(() => {
    if (!vault) return;
    setEntry(Array(vault.code.length).fill(null));
  }, [vault?.id, vault?.guesses.length]);

  useEffect(() => {
    if (!vault?.cracked) return;
    const next = vaults.find(v => !v.cracked);
    if (next) setSelectedId(next.id);
  }, [vault?.cracked]);

  if (!vault) return null;

  const pressRank = (rank: Rank) => {
    const slot = entry.indexOf(null);
    if (slot === -1) return;
    playTap();
    setEntry(entry.map((r, i) => (i === slot ? rank : r)));
  };

  const clearSlot = (slot: number) => setEntry(entry.map((r, i) => (i === slot ? null : r)));

  const submit = () => {
    if (entry.some(r => r === null)) return;
    playTap();
    submitGuess(vault.id, entry as Rank[]);
    setConfirmWalk(false);
  };

  const useTool = (id: string) => {
    const store = useCombinationStore.getState();
    const used =
      id === 'smudge-powder' ? store.activateSmudgePowder(vault.id)
        : id === 'uv-lamp' ? store.activateUvLamp(vault.id)
          : store.activatePracticeRun();
    if (used) removeItem(id);
  };

  const chips: BuffChip[] = [];
  for (const tool of TOOL_CHIPS) {
    if (qty(tool.id) === 0) continue;
    const disabled =
      done
      || (tool.id === 'smudge-powder' && (vault.cracked || vault.crossedOff.length > 0))
      || (tool.id === 'uv-lamp' && (vault.cracked || vault.uvRanks !== null))
      || (tool.id === 'practice-run' && practiceRunArmed);
    chips.push({ ...tool, isActive: tool.id === 'practice-run' && practiceRunArmed, isPassive: false, isDisabled: disabled, onPress: () => useTool(tool.id) });
  }
  if (codeBookActive) chips.push({ id: 'code-book', icon: '📖', initials: 'CB', isActive: true, isPassive: true, isDisabled: false });
  for (const crew of CREW_CHIPS) {
    if (activeHeistCrew.includes(crew.id)) chips.push({ ...crew, isActive: true, isPassive: true, isDisabled: false, isCrew: true });
  }

  const lastGuess = vault.guesses[vault.guesses.length - 1];
  const status = done
    ? `🗝️ You leave the vaults with ${loot.toLocaleString()} gold.`
    : vault.cracked ? `🔓 The ${vault.name} is open.`
      : freeNext(vault) ? (practiceRunArmed ? '🗒️ Practice Run: your next guess is free.' : "🎓 The Professor's first guess here is on the house.")
        : poolLeft === 0 ? 'Out of guesses.'
          : !lastGuess ? 'Dial in a guess. Green is right, gold is in the code somewhere else, grey is not in the code.'
            : 'Every guess comes out of the same pool. Spend them where the gold is.';

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>THE COMBINATION</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{poolLeft}/{poolSize}</Text>
        </View>
        <View style={styles.badge}>
          <Text style={[styles.badgeText, styles.goldText]}>{loot.toLocaleString()}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {chips.length > 0 && <BuffChipBar chips={chips} onInfoPress={() => setBuffInfoVisible(true)} />}

        <View style={styles.tabs}>
          {vaults.map(v => (
            <TouchableOpacity
              key={v.id}
              activeOpacity={0.8}
              disabled={done}
              onPress={() => setSelectedId(v.id)}
              style={[styles.tab, v.id === vault.id && styles.tabSelected, v.cracked && styles.tabCracked]}
            >
              <Text style={styles.tabName}>{v.name}</Text>
              <Text style={styles.tabSub}>{v.cracked ? `✓ ${vaultLoot(v).toLocaleString()}` : `up to ${v.value.toLocaleString()}`}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.panel}>
          <Text style={styles.panelTitle}>{vault.name.toUpperCase()}</Text>
          <Text style={styles.panelSub}>{vaultLine(vault, freeNext(vault))}</Text>
          {vault.uvRanks && <Text style={styles.uvText}>💡 In the code: {vault.uvRanks.join(', ')}</Text>}

          {vault.guesses.map((g, i) => (
            <View key={i} style={styles.guessRow}>
              {g.ranks.map((rank, slot) => (
                <ClueTile key={slot} rank={rank} clue={g.clues[slot]} />
              ))}
              {g.free && <Text style={styles.freeTag}>FREE</Text>}
            </View>
          ))}

          {!vault.cracked && !done && (
            <>
              <View style={styles.guessRow}>
                {entry.map((rank, slot) => (
                  <TouchableOpacity key={slot} onPress={() => clearSlot(slot)} disabled={rank === null} style={[styles.tile, styles.tileEntry]}>
                    <Text style={styles.tileText}>{rank ?? ''}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.dial}>
                {vault.dial.map(rank => {
                  const crossed = vault.crossedOff.includes(rank);
                  const lit = vault.uvRanks?.includes(rank) ?? false;
                  return (
                    <TouchableOpacity
                      key={rank}
                      activeOpacity={0.7}
                      onPress={() => pressRank(rank)}
                      style={[styles.dialKey, crossed && styles.dialKeyCrossed, lit && styles.dialKeyLit]}
                    >
                      <Text style={[styles.dialText, crossed && styles.dialTextCrossed]}>{rank}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}
        </View>

        <Text style={styles.status}>{status}</Text>
      </ScrollView>

      {!done && (
        <View style={styles.dock}>
          <TouchableOpacity
            style={[styles.btnPrimary, (vault.cracked || entry.some(r => r === null) || (poolLeft === 0 && !freeNext(vault))) && styles.btnDisabled]}
            disabled={vault.cracked || entry.some(r => r === null) || (poolLeft === 0 && !freeNext(vault))}
            onPress={submit}
          >
            <Text style={styles.btnPrimaryText}>Try the {vault.name}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.btnSecondary}
            onPress={() => (confirmWalk ? walkAway() : setConfirmWalk(true))}
          >
            <Text style={styles.btnSecondaryText}>
              {confirmWalk ? `Tap again to leave with ${loot.toLocaleString()} gold` : 'Walk away'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {buffInfoVisible && (
        <BuffInfoModal visible actTitle="The Combination" buffList={buffInfoFor(chips)} onClose={() => setBuffInfoVisible(false)} />
      )}

      {showTutorial && (
        <ActTutorialOverlay
          title="Act 2 Tutorial: The Combination"
          paragraph={`Three vaults, each locked with a code of card ranks, and ${poolSize} guesses to share between them. After each guess every slot lights up: green is the right rank in the right place, gold is in the code but somewhere else, grey is not in the code. A vault cracked within par pays in full, and each guess past par pays less. The richest vault has the hardest dial.`}
          onDismiss={onDismissTutorial}
        >
          <View style={styles.guessRow}>
            <ClueTile rank="3" clue={{ mark: 'exact', direction: null }} />
            <ClueTile rank="5" clue={{ mark: 'present', direction: null }} />
            <ClueTile rank="2" clue={{ mark: 'absent', direction: null }} />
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
  },
  badgeText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  goldText: {
    color: theme.colors.gold,
  },
  content: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  tabs: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  tab: {
    flex: 1,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.r12,
    backgroundColor: theme.locationPanel.museum,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.cardBorderSubtle,
    alignItems: 'center',
    gap: theme.spacing.two,
  },
  tabSelected: {
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
  },
  tabCracked: {
    opacity: 0.7,
  },
  tabName: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    textAlign: 'center',
  },
  tabSub: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
  },
  panel: {
    padding: theme.spacing.md,
    borderRadius: theme.radii.r12,
    backgroundColor: theme.locationPanel.museum,
    gap: theme.spacing.sm,
    alignItems: 'center',
  },
  panelTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1.5,
  },
  panelSub: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
    textAlign: 'center',
  },
  uvText: {
    color: theme.locationAccents.museum,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
  },
  guessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  tile: {
    width: 46,
    height: 46,
    borderRadius: theme.radii.r8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileEntry: {
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderBright,
    backgroundColor: theme.colors.bgDarkOverlay,
  },
  tileText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.black,
  },
  tileArrow: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.tiny,
    position: 'absolute',
    bottom: theme.spacing.two,
  },
  freeTag: {
    color: theme.colors.successTeal,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.black,
    marginLeft: theme.spacing.xs,
  },
  dial: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  dialKey: {
    width: 52,
    height: 44,
    borderRadius: theme.radii.r8,
    backgroundColor: theme.colors.cardFace,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.cardBorder,
  },
  dialKeyCrossed: {
    opacity: 0.35,
  },
  dialKeyLit: {
    borderColor: theme.locationAccents.museum,
    borderWidth: theme.borderWidths.thick,
  },
  dialText: {
    color: theme.colors.cardText,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.black,
  },
  dialTextCrossed: {
    textDecorationLine: 'line-through',
  },
  status: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
    minHeight: 40,
  },
  dock: {
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
    borderTopWidth: theme.borderWidths.thin,
    borderTopColor: theme.colors.cardBorderSubtle,
    backgroundColor: theme.locationPanel.museum,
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
});
