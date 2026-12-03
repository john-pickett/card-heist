import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import theme from '../theme';

interface Props {
  gameName: string;
  summary: string;
  onPlayAgain: () => void;
  onLeave: () => void;
}

export function PracticeResultScreen({ gameName, summary, onPlayAgain, onLeave }: Props) {
  return (
    <View style={styles.screen}>
      <Text style={styles.kicker}>PRACTICE TABLE</Text>
      <Text style={styles.title}>{gameName.toUpperCase()}</Text>
      <View style={styles.card}>
        <Text style={styles.summary}>{summary}</Text>
        <Text style={styles.note}>Nothing was on the line: no gold, no Notoriety, no tools spent.</Text>
      </View>
      <TouchableOpacity style={styles.primaryBtn} onPress={onPlayAgain} activeOpacity={0.8}>
        <Text style={styles.primaryBtnText}>Deal Again</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.secondaryBtn} onPress={onLeave} activeOpacity={0.8}>
        <Text style={styles.secondaryBtnText}>Back to the Table</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bgPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xxl,
    gap: theme.spacing.md,
  },
  kicker: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 1.5,
  },
  title: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
    textAlign: 'center',
  },
  card: {
    width: '100%',
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.xl,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderLight,
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
    marginVertical: theme.spacing.md,
  },
  summary: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.bold,
    textAlign: 'center',
    lineHeight: 22,
  },
  note: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
  },
  primaryBtn: {
    width: '100%',
    backgroundColor: theme.colors.greenPrimary,
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.lg,
    alignItems: 'center',
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
  },
  primaryBtnText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.heavy,
  },
  secondaryBtn: {
    width: '100%',
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: theme.colors.greenPastel,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
});
