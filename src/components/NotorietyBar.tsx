import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNotorietyStore } from '../store/notorietyStore';
import { useObolStore } from '../store/obolStore';
import { levelProgress, rankTitle } from '../utils/notoriety';
import theme from '../theme';
import { ObolCount } from './ObolCount';

export function NotorietyBar() {
  const xp = useNotorietyStore(s => s.xp);
  const obols = useObolStore(s => s.balance);
  const progress = levelProgress(xp);

  return (
    <View style={styles.panel}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.rank}>{rankTitle(progress.level).toUpperCase()}</Text>
          <Text style={styles.level}>Notoriety level {progress.level}</Text>
        </View>
        <ObolCount count={obols} />
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.round(progress.fraction * 100)}%` }]} />
      </View>
      <Text style={styles.xpText}>
        {progress.xpIntoLevel} / {progress.xpForNextLevel} XP to level {progress.level + 1}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: '100%',
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderFaint,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  rank: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1.5,
  },
  level: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.medium,
  },
  track: {
    height: theme.spacing.sm,
    borderRadius: theme.radii.xs,
    backgroundColor: theme.colors.xpTrack,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: theme.colors.gold,
  },
  xpText: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.sm,
    marginTop: theme.spacing.xs,
    textAlign: 'right',
  },
});
