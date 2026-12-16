import React, { memo, useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { LEDGER_ROW_LAND_MS } from '../constants/celebrationBalance';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { PayoutStep } from '../types/celebration';
import theme from '../theme';

interface Props {
  step: PayoutStep;
  landed: boolean;
}

function amountText({ kind, amount, result }: PayoutStep): string {
  if (result) return result;
  const sign = amount < 0 ? '−' : amount > 0 && kind !== 'net' ? '+' : '';
  return `${sign}${Math.abs(amount).toLocaleString()}G`;
}

// One line of the payout. It holds its place from the start, so the page never jumps as lines land
export const PayoutLedgerRow = memo(function PayoutLedgerRow({ step, landed }: Props) {
  const reduceMotion = useReduceMotion();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!landed) return;
    if (reduceMotion) {
      anim.setValue(1);
      return;
    }
    Animated.timing(anim, { toValue: 1, duration: LEDGER_ROW_LAND_MS, useNativeDriver: true }).start();
  }, [landed, reduceMotion, anim]);

  const leftBehind = step.kind === 'left-behind';
  const lost = step.amount < 0 || step.result === 'Caught';
  const scale = anim.interpolate({ inputRange: [0, 1], outputRange: [1.15, 1] });

  return (
    <Animated.View
      accessible
      accessibilityElementsHidden={!landed}
      importantForAccessibility={landed ? 'auto' : 'no-hide-descendants'}
      style={[
        styles.row,
        step.kind === 'net' && styles.netRow,
        leftBehind && styles.leftBehindRow,
        { opacity: anim, transform: [{ scale }] },
      ]}
    >
      <View style={styles.labels}>
        <Text style={[styles.label, leftBehind && styles.leftBehindLabel]}>{step.label}</Text>
        {step.detail && <Text style={styles.detail}>{step.detail}</Text>}
      </View>
      <Text
        style={[
          styles.amount,
          step.amount === 0 && !step.result && styles.amountNone,
          lost && styles.amountLost,
          leftBehind && styles.leftBehindAmount,
        ]}
      >
        {amountText(step)}
      </Text>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.six,
    borderTopWidth: theme.borderWidths.thin,
    borderTopColor: theme.colors.borderFaint,
  },
  netRow: {
    borderTopColor: theme.colors.gold,
  },
  leftBehindRow: {
    backgroundColor: theme.colors.timerDangerBg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.errorRed,
    borderTopColor: theme.colors.errorRed,
    borderRadius: theme.radii.r8,
    paddingHorizontal: theme.spacing.ten,
    marginVertical: theme.spacing.xs,
  },
  labels: {
    flexShrink: 1,
  },
  label: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.medium,
  },
  leftBehindLabel: {
    color: theme.colors.textPrimary,
    fontWeight: theme.fontWeights.black,
  },
  detail: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
  },
  amount: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.black,
    fontVariant: ['tabular-nums'],
  },
  amountNone: {
    color: theme.colors.textMuted,
  },
  amountLost: {
    color: theme.colors.errorRed,
  },
  leftBehindAmount: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.title,
  },
});
