import React, { useRef } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNotorietyStore } from '../store/notorietyStore';
import { LadderMilestone, LadderRung } from '../types/notoriety';
import { levelForXp, notorietyLadder, rankTitle } from '../utils/notoriety';
import { useSettingsStore } from '../store/settingsStore';
import { hideoutOwned } from '../utils/crewRules';
import theme from '../theme';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const MILESTONE_COPY: Record<LadderMilestone['kind'], { kicker: string; icon: string; hiddenIcon: string }> = {
  rank: { kicker: 'NEW RANK', icon: '★', hiddenIcon: '★' },
  location: { kicker: 'NEW TARGET', icon: '📍', hiddenIcon: '🔒' },
  hideout: { kicker: 'SAFEHOUSE', icon: '🗝️', hiddenIcon: '🔒' },
  market: { kicker: 'BLACK MARKET', icon: '🛒', hiddenIcon: '🔒' },
  crew: { kicker: 'THE CREW', icon: '🤝', hiddenIcon: '🔒' },
};

function Milestone({ milestone }: { milestone: LadderMilestone }) {
  const copy = MILESTONE_COPY[milestone.kind];
  if (!milestone.revealed) {
    return (
      <View style={[styles.milestone, styles.milestoneHidden]}>
        <Text style={styles.hiddenIcon}>{copy.hiddenIcon}</Text>
        <Text style={styles.hiddenText}>???</Text>
      </View>
    );
  }
  return (
    <View style={styles.milestone}>
      <Text style={styles.milestoneIcon}>{copy.icon}</Text>
      <View style={styles.milestoneBody}>
        <Text style={styles.milestoneKicker}>
          {copy.kicker}{milestone.comingSoon ? ' · COMING SOON' : milestone.needsHideout ? ' · NEEDS THE HIDEOUT' : ''}
        </Text>
        <Text style={styles.milestoneLabel}>{milestone.label}</Text>
      </View>
    </View>
  );
}

function Rung({ rung, isTop, isBottom }: { rung: LadderRung; isTop: boolean; isBottom: boolean }) {
  return (
    <View style={styles.rung}>
      <View style={styles.railColumn}>
        <View style={[styles.rail, isTop && styles.railHidden, rung.reached && !rung.current && styles.railReached]} />
        <View style={[styles.node, rung.reached && styles.nodeReached, rung.current && styles.nodeCurrent]}>
          <Text style={[styles.nodeText, rung.reached && styles.nodeTextReached]}>{rung.level}</Text>
        </View>
        <View style={[styles.rail, isBottom && styles.railHidden, rung.reached && styles.railReached]} />
      </View>
      <View style={styles.rungBody}>
        {rung.current && <Text style={styles.youAreHere}>YOU ARE HERE</Text>}
        {rung.milestones.map((m, i) => <Milestone key={i} milestone={m} />)}
      </View>
    </View>
  );
}

export function NotorietyLadderModal({ visible, onClose }: Props) {
  const xp = useNotorietyStore(s => s.xp);
  const level = levelForXp(xp);
  const ownsHideout = useSettingsStore(s => hideoutOwned(s.hideoutIntroSeen));
  const rungs = notorietyLadder(level, ownsHideout).reverse();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const currentY = useRef(0);

  return (
    <Modal animationType="slide" visible={visible} onRequestClose={onClose}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>NOTORIETY</Text>
            <Text style={styles.subtitle}>Level {level} · {rankTitle(level)}</Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.8}>
            <Text style={styles.closeText}>Done</Text>
          </TouchableOpacity>
        </View>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => scrollRef.current?.scrollTo({ y: Math.max(0, currentY.current - 200), animated: false })}
        >
          {rungs.map((rung, i) => (
            <View
              key={rung.level}
              onLayout={rung.current ? e => { currentY.current = e.nativeEvent.layout.y; } : undefined}
            >
              <Rung rung={rung} isTop={i === 0} isBottom={i === rungs.length - 1} />
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const NODE_SIZE = 36;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bgPrimary,
    paddingTop: theme.spacing.sixty,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xl,
    paddingBottom: theme.spacing.md,
    borderBottomWidth: theme.borderWidths.thin,
    borderBottomColor: theme.colors.borderLight,
  },
  title: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 3,
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.medium,
  },
  closeBtn: {
    backgroundColor: theme.colors.greenPrimary,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
  },
  closeText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.heavy,
  },
  list: {
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.xl,
  },
  rung: {
    flexDirection: 'row',
    minHeight: NODE_SIZE + theme.spacing.xl,
  },
  railColumn: {
    width: NODE_SIZE,
    alignItems: 'center',
  },
  rail: {
    flex: 1,
    width: theme.borderWidths.thick * 2,
    backgroundColor: theme.colors.borderMedium,
  },
  railReached: {
    backgroundColor: theme.colors.goldDim,
  },
  railHidden: {
    backgroundColor: 'transparent',
  },
  node: {
    width: NODE_SIZE,
    height: NODE_SIZE,
    borderRadius: NODE_SIZE / 2,
    borderWidth: theme.borderWidths.thick,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.bgPanel,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeReached: {
    borderColor: theme.colors.goldDim,
    backgroundColor: theme.colors.bgDeep,
  },
  nodeCurrent: {
    borderColor: theme.colors.gold,
    backgroundColor: theme.colors.gold,
  },
  nodeText: {
    color: theme.colors.textDim,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.heavy,
  },
  nodeTextReached: {
    color: theme.colors.textPrimary,
  },
  rungBody: {
    flex: 1,
    justifyContent: 'center',
    paddingLeft: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.six,
  },
  youAreHere: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1.5,
  },
  milestone: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.goldDim,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
  },
  milestoneHidden: {
    backgroundColor: theme.colors.bgStory,
    borderColor: theme.colors.borderFaint,
    borderStyle: 'dashed',
  },
  milestoneIcon: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.lg,
    width: theme.spacing.xxl,
    textAlign: 'center',
    marginRight: theme.spacing.sm,
  },
  milestoneBody: {
    flex: 1,
  },
  milestoneKicker: {
    color: theme.colors.greenPastel,
    fontSize: theme.fontSizes.caption,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 1.2,
  },
  milestoneLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  hiddenIcon: {
    color: theme.colors.textDim,
    fontSize: theme.fontSizes.lg,
    opacity: 0.5,
    width: theme.spacing.xxl,
    textAlign: 'center',
    marginRight: theme.spacing.sm,
  },
  hiddenText: {
    color: theme.colors.textDim,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 2,
  },
});
