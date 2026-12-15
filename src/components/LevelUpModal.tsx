import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getLocation } from '../data/locations';
import { isLocationReleased } from '../constants/release';
import { LevelUpReward } from '../types/notoriety';
import { otherUnlocksBetween, rankTitle } from '../utils/notoriety';
import { LadderMilestone } from '../types/notoriety';
import { useSettingsStore } from '../store/settingsStore';
import { hideoutOwned } from '../utils/crewRules';
import theme from '../theme';
import { ObolCount } from './ObolCount';

interface Props {
  reward: LevelUpReward;
  onClose: () => void;
}

const UNLOCK_KICKERS: Record<LadderMilestone['kind'], string> = {
  rank: 'NEW RANK',
  location: 'TARGET SCOUTED',
  hideout: 'AN OFFER FROM N.',
  market: 'BLACK MARKET',
  crew: 'A LETTER FROM N.',
};

export function LevelUpModal({ reward, onClose }: Props) {
  const ownsHideout = useSettingsStore(s => hideoutOwned(s.hideoutIntroSeen));
  const otherUnlocks = otherUnlocksBetween(reward.fromLevel, reward.toLevel);
  const rankChanged = rankTitle(reward.fromLevel) !== rankTitle(reward.toLevel);

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.kicker}>YOUR NAME IS IN THE LEDGER</Text>
          <Text style={styles.level}>Level {reward.toLevel}</Text>
          <Text style={styles.rank}>{rankTitle(reward.toLevel)}</Text>
          {rankChanged && <Text style={styles.rankNote}>New rank</Text>}

          <View style={styles.rewardRow}>
            <ObolCount count={reward.obols} size="lg" />
            <Text style={styles.rewardLabel}>{reward.obols === 1 ? 'Obol' : 'Obols'} earned</Text>
          </View>

          {reward.unlockedLocationIds.map(id => (
            <View key={id} style={styles.unlock}>
              <Text style={styles.unlockKicker}>
                {!isLocationReleased(id)
                  ? 'TARGET SCOUTED · COMING SOON'
                  : getLocation(id).needsHideout && !ownsHideout
                    ? 'TARGET SCOUTED · NEEDS THE HIDEOUT'
                    : 'TARGET SCOUTED'}
              </Text>
              <Text style={styles.unlockName}>{getLocation(id).name}</Text>
            </View>
          ))}

          {otherUnlocks.map(unlock => (
            <View key={unlock.label ?? unlock.kind} style={styles.unlock}>
              <Text style={styles.unlockKicker}>
                {UNLOCK_KICKERS[unlock.kind]}
              </Text>
              <Text style={styles.unlockName}>{unlock.label}</Text>
            </View>
          ))}

          <TouchableOpacity style={styles.button} onPress={onClose} activeOpacity={0.85}>
            <Text style={styles.buttonText}>Continue</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: theme.colors.overlayDark,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xxl,
  },
  card: {
    width: '100%',
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.xl,
    borderWidth: theme.borderWidths.medium,
    borderColor: theme.colors.goldDim,
    padding: theme.spacing.xxl,
    alignItems: 'center',
  },
  kicker: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1.5,
    marginBottom: theme.spacing.sm,
  },
  level: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.title,
    fontWeight: theme.fontWeights.heavy,
  },
  rank: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.hero,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
    textAlign: 'center',
  },
  rankNote: {
    color: theme.colors.greenPastel,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.bold,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: theme.spacing.xl,
  },
  rewardLabel: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.bold,
    marginLeft: theme.spacing.sm,
  },
  unlock: {
    width: '100%',
    backgroundColor: theme.colors.bgStory,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderLight,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  unlockKicker: {
    color: theme.colors.greenPastel,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 1.5,
  },
  unlockName: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.heavy,
    marginTop: theme.spacing.two,
  },
  button: {
    alignSelf: 'stretch',
    backgroundColor: theme.colors.greenPrimary,
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
    marginTop: theme.spacing.sm,
  },
  buttonText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.heavy,
  },
});
