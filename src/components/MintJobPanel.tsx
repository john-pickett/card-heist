import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ActVariants, MintJob } from '../types/location';
import { mintJobRows } from '../utils/mintJob';
import theme from '../theme';

interface Props {
  job: MintJob;
  rerollPrice: number;
  canAffordReroll: boolean;
  onRework: () => void;
  // Once-a-night services: off once used tonight or when the gold is short
  fixer: { price: number; available: boolean };
  scout: { price: number; available: boolean };
  onFixer: () => void;
  onScout: (act: keyof ActVariants) => void;
}

type Pending = 'rework' | 'fixer' | 'scout' | null;

// Tonight's Mint job on its Job Board card. Reworking asks once before it takes the gold
export function MintJobPanel({ job, rerollPrice, canAffordReroll, onRework, fixer, scout, onFixer, onScout }: Props) {
  const [pending, setPending] = useState<Pending>(null);
  const price = `${rerollPrice.toLocaleString()} gold`;
  const confirm = (action: () => void) => () => {
    setPending(null);
    action();
  };

  return (
    <View style={styles.box}>
      <Text style={styles.heading}>TONIGHT'S JOB</Text>
      {mintJobRows(job).map(row => (
        <View key={row.act} style={styles.row}>
          <View style={styles.rowHeader}>
            <Text style={styles.game}>
              <Text style={styles.act}>{row.act} · </Text>
              {row.game}
            </Text>
            {pending === 'scout' && (
              <TouchableOpacity style={styles.scoutChip} onPress={confirm(() => onScout(row.key))} activeOpacity={0.85}>
                <Text style={styles.buttonConfirmText}>🎯 Scout</Text>
              </TouchableOpacity>
            )}
          </View>
          {row.heat && (
            <Text style={styles.heat}>
              <Text style={styles.heatName}>🔥 {row.heat.name}: </Text>
              {row.heat.effect}
            </Text>
          )}
        </View>
      ))}
      {pending === 'rework' || pending === 'fixer' ? (
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.button, styles.buttonConfirm]}
            onPress={confirm(pending === 'rework' ? onRework : onFixer)}
            activeOpacity={0.85}
          >
            <Text style={styles.buttonConfirmText}>{pending === 'rework' ? `Pay ${price}` : `Pay the Fixer ${fixer.price.toLocaleString()} gold`}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.button} onPress={() => setPending(null)} activeOpacity={0.85}>
            <Text style={styles.buttonText}>Keep this job</Text>
          </TouchableOpacity>
        </View>
      ) : pending === 'scout' ? (
        <TouchableOpacity style={styles.button} onPress={() => setPending(null)} activeOpacity={0.85}>
          <Text style={styles.buttonText}>Keep this job</Text>
        </TouchableOpacity>
      ) : (
        <>
          <TouchableOpacity
            style={[styles.button, !canAffordReroll && styles.buttonDisabled]}
            onPress={() => setPending('rework')}
            disabled={!canAffordReroll}
            activeOpacity={0.85}
          >
            <Text style={styles.buttonText}>Rework the job · {price}</Text>
          </TouchableOpacity>
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.button, !fixer.available && styles.buttonDisabled]}
              onPress={() => setPending('fixer')}
              disabled={!fixer.available}
              activeOpacity={0.85}
            >
              <Text style={styles.buttonText}>☎️ Fixer's Call · {fixer.price.toLocaleString()}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, !scout.available && styles.buttonDisabled]}
              onPress={() => setPending('scout')}
              disabled={!scout.available}
              activeOpacity={0.85}
            >
              <Text style={styles.buttonText}>🎯 Scout · {scout.price.toLocaleString()}</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
      <Text style={styles.terms}>
        {pending === 'scout'
          ? `Pick the act to swap for a different game. Costs ${scout.price.toLocaleString()} gold.`
          : pending === 'fixer'
            ? 'The Fixer finds a new job without raising the rework price. Once a night.'
          : canAffordReroll
            ? 'New games and new heat. Each rework costs more.'
            : `Need ${price} to rework the job.`}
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
  buttonRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  scoutChip: {
    backgroundColor: theme.colors.gold,
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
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
