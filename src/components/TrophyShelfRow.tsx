import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { featureReleased } from '../constants/release';
import { useHideoutStore } from '../store/hideoutStore';
import { shelfComplete, shelfRow } from '../utils/trophyRules';
import theme from '../theme';

// The Trophy Room's shelf on Home, once something is on it
export function TrophyShelfRow() {
  const trophies = useHideoutStore(s => s.trophies);
  if (!featureReleased('trophyRoom') || trophies.length === 0) return null;
  const row = shelfRow(trophies);
  const full = shelfComplete(trophies);

  return (
    <View style={styles.shelf}>
      <Text style={styles.label}>{full ? 'THE SHELF · FULL' : 'THE SHELF'}</Text>
      <View style={styles.pieces}>
        {row.map(p => (
          <Text key={p.locationId} style={[styles.piece, !p.displayed && styles.empty]}>{p.icon}</Text>
        ))}
      </View>
      <View style={styles.ledge} />
    </View>
  );
}

const styles = StyleSheet.create({
  shelf: {
    width: '100%',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  label: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.caption,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1,
    marginBottom: theme.spacing.xs,
  },
  pieces: {
    flexDirection: 'row',
    gap: theme.spacing.lg,
  },
  piece: {
    fontSize: theme.fontSizes.h1,
  },
  empty: {
    opacity: 0.2,
  },
  ledge: {
    width: '60%',
    height: theme.borderWidths.thick,
    borderRadius: theme.radii.xs,
    backgroundColor: theme.colors.borderMedium,
    marginTop: theme.spacing.two,
  },
});
