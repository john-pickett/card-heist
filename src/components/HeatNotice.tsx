import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getJobModifier } from '../data/jobModifiers';
import { VARIANT_NAMES } from '../data/locations';
import { JobModifierId } from '../types/jobModifier';
import { GameVariantId } from '../types/market';
import theme from '../theme';

interface Props {
  modifiers: JobModifierId[] | undefined;
  // Only modifiers on these games are shown
  variants: GameVariantId[];
}

// Tonight's heat on the games still to come
export function HeatNotice({ modifiers, variants }: Props) {
  const shown = (modifiers ?? []).map(getJobModifier).filter(m => variants.includes(m.variant));
  if (shown.length === 0) return null;
  return (
    <View style={styles.box}>
      {shown.map(m => (
        <Text key={m.id} style={styles.text}>
          <Text style={styles.name}>🔥 {m.name}</Text> ({VARIANT_NAMES[m.variant]}): {m.effect}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderColor: theme.colors.errorRed,
    borderRadius: theme.radii.md,
    padding: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  text: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.s,
  },
  name: {
    color: theme.colors.errorRed,
    fontWeight: theme.fontWeights.bold,
  },
});
