import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import theme from '../theme';

interface Props {
  title: string;
  onBack: () => void;
  backLabel?: string;
  rightElement?: React.ReactNode;
}

// The back link gets its own line so a long title never runs into it
export function HideoutSubBar({ title, onBack, backLabel = 'Hideout', rightElement }: Props) {
  return (
    <View style={styles.bar}>
      <View style={styles.topRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.7} hitSlop={theme.spacing.sm}>
          <Text style={styles.backArrow}>‹</Text>
          <Text style={styles.backLabel}>{backLabel}</Text>
        </TouchableOpacity>
        {rightElement && <View style={styles.rightSlot}>{rightElement}</View>}
      </View>
      <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignSelf: 'stretch',
    marginBottom: theme.spacing.xl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.spacing.xs,
  },
  backArrow: {
    color: theme.colors.greenPastel,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.bold,
    marginRight: theme.spacing.xs,
    lineHeight: 28,
  },
  backLabel: {
    color: theme.colors.greenPastel,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  rightSlot: {
    marginLeft: 'auto',
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 3,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
  },
});
