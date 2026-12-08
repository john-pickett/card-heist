import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MintJob } from '../types/location';
import { mintJobRows } from '../utils/mintJob';
import theme from '../theme';

interface Props {
  job: MintJob;
  rerollPrice: number;
  canAffordReroll: boolean;
  onRework: () => void;
}

// Tonight's Mint job on its Job Board card. Reworking asks once before it takes the gold
export function MintJobPanel({ job, rerollPrice, canAffordReroll, onRework }: Props) {
  const [confirming, setConfirming] = useState(false);
  const price = `${rerollPrice.toLocaleString()} gold`;

  return (
    <View style={styles.box}>
      <Text style={styles.heading}>TONIGHT'S JOB</Text>
      {mintJobRows(job).map(row => (
        <View key={row.act} style={styles.row}>
          <Text style={styles.game}>
            <Text style={styles.act}>{row.act} · </Text>
            {row.game}
          </Text>
          {row.heat && (
            <Text style={styles.heat}>
              <Text style={styles.heatName}>🔥 {row.heat.name}: </Text>
              {row.heat.effect}
            </Text>
          )}
        </View>
      ))}
      {confirming ? (
        <View style={styles.confirmRow}>
          <TouchableOpacity
            style={[styles.button, styles.buttonConfirm]}
            onPress={() => {
              setConfirming(false);
              onRework();
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.buttonConfirmText}>Pay {price}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.button} onPress={() => setConfirming(false)} activeOpacity={0.85}>
            <Text style={styles.buttonText}>Keep this job</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.button, !canAffordReroll && styles.buttonDisabled]}
          onPress={() => setConfirming(true)}
          disabled={!canAffordReroll}
          activeOpacity={0.85}
        >
          <Text style={styles.buttonText}>Rework the job · {price}</Text>
        </TouchableOpacity>
      )}
      <Text style={styles.terms}>
        {canAffordReroll ? 'New games and new heat. Each rework costs more.' : `Need ${price} to rework the job.`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: theme.colors.bgDarkOverlay,
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  heading: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 0.5,
  },
  row: {
    marginTop: theme.spacing.xs,
  },
  act: {
    color: theme.colors.textSoft,
    fontWeight: theme.fontWeights.bold,
  },
  game: {
    color: theme.colors.greenPastel,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
  },
  heat: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.s,
    marginTop: theme.spacing.xs,
  },
  heatName: {
    color: theme.colors.errorRed,
    fontWeight: theme.fontWeights.bold,
  },
  confirmRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  button: {
    flex: 1,
    backgroundColor: theme.colors.bgOverlaySoft,
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderLight,
    paddingVertical: theme.spacing.sm,
    alignItems: 'center',
    marginTop: theme.spacing.sm,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonConfirm: {
    backgroundColor: theme.colors.gold,
    borderColor: theme.colors.gold,
  },
  buttonText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.heavy,
  },
  buttonConfirmText: {
    color: theme.colors.bgPrimary,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.heavy,
  },
  terms: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.sm,
    marginTop: theme.spacing.xs,
  },
});
