import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import theme from '../theme';

interface Props {
  count: number;
  size?: 'sm' | 'lg';
}

export function ObolCount({ count, size = 'sm' }: Props) {
  const large = size === 'lg';
  return (
    <View style={styles.row}>
      <View style={[styles.coin, large && styles.coinLarge]}>
        <Text style={[styles.mark, large && styles.markLarge]}>✦</Text>
      </View>
      <Text style={[styles.count, large && styles.countLarge]}>{count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  coin: {
    width: theme.spacing.xl,
    height: theme.spacing.xl,
    borderRadius: theme.spacing.xl / 2,
    backgroundColor: theme.colors.obolIron,
    borderWidth: theme.borderWidths.thick,
    borderColor: theme.colors.goldDim,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing.six,
  },
  coinLarge: {
    width: theme.spacing.fortyEight,
    height: theme.spacing.fortyEight,
    borderRadius: theme.spacing.fortyEight / 2,
    marginRight: theme.spacing.ten,
  },
  mark: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.caption,
  },
  markLarge: {
    fontSize: theme.fontSizes.xxl2,
  },
  count: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.heavy,
  },
  countLarge: {
    fontSize: theme.fontSizes.xxl,
  },
});
