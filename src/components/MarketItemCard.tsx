import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getLocation } from '../data/locations';
import { MarketItemDefinition } from '../types/market';
import { itemHomeLocation } from '../utils/marketRules';
import { BENCH_PACK_SIZE } from '../utils/hideoutRules';
import theme from '../theme';

interface Props {
  item: MarketItemDefinition;
  price: number | null;
  owned: number;
  // Which act and game the perk helps in tonight
  helps?: string;
  canBuy: boolean;
  buyLabel?: string;
  onBuy: () => void;
  // The Workshop's Bench: a 5-pack for the price of 4
  pack?: { price: number; canBuy: boolean; onBuy: () => void };
}

function LocationTag({ item }: { item: MarketItemDefinition }) {
  const home = itemHomeLocation(item);
  if (!home) return null;
  return (
    <Text style={[styles.locationTag, { color: theme.locationAccents[home] }]}>
      {getLocation(home).name.toUpperCase()}
    </Text>
  );
}

export function MarketItemCard({ item, price, owned, helps, canBuy, buyLabel = 'BUY', onBuy, pack }: Props) {
  return (
    <View style={styles.itemCard}>
      <View style={styles.itemHeader}>
        <View style={styles.itemHeaderLeft}>
          <Text style={styles.itemIcon}>{item.icon}</Text>
          <View style={styles.itemTitleWrap}>
            <Text style={styles.itemTitle}>{item.title}</Text>
            {helps ? <Text style={styles.helps}>{helps}</Text> : <LocationTag item={item} />}
            <Text style={styles.itemCost}>
              {price === null ? 'Cost: TBD' : `${price.toLocaleString()} Gold`}
            </Text>
          </View>
        </View>
        <View style={styles.buyColumn}>
          <TouchableOpacity
            style={[styles.buyButton, !canBuy && styles.buyButtonDisabled]}
            onPress={onBuy}
            disabled={!canBuy}
            activeOpacity={0.7}
          >
            <Text style={[styles.buyButtonText, !canBuy && styles.buyButtonTextDisabled]}>
              {buyLabel}
            </Text>
          </TouchableOpacity>
          {pack && (
            <TouchableOpacity
              style={[styles.packButton, !pack.canBuy && styles.buyButtonDisabled]}
              onPress={pack.onBuy}
              disabled={!pack.canBuy}
              activeOpacity={0.7}
            >
              <Text style={[styles.packButtonText, !pack.canBuy && styles.buyButtonTextDisabled]}>×{BENCH_PACK_SIZE}</Text>
              <Text style={[styles.packPriceText, !pack.canBuy && styles.buyButtonTextDisabled]}>{pack.price.toLocaleString()}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
      <View style={styles.itemBody}>
        <View style={styles.itemTextWrap}>
          <Text style={styles.itemFlavor}>{item.flavor}</Text>
          <Text style={styles.itemEffect}>{item.effect}</Text>
        </View>
        <View style={styles.itemMeta}>
          <Text style={[styles.typeBadge, styles.typeBadgePerk]}>PERK</Text>
          {owned > 0 && (
            <Text style={styles.ownedLabel}>Qty: {owned}</Text>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  helps: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 0.5,
  },
  locationTag: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1,
  },
  typeBadge: {
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.8,
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: theme.spacing.two,
    borderRadius: theme.radii.xs,
    overflow: 'hidden',
  },
  typeBadgePerk: {
    color: theme.colors.gold,
    backgroundColor: 'rgba(244,208,63,0.12)',
  },
  itemCard: {
    width: '100%',
    backgroundColor: theme.colors.bgOverlaySoft,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
    paddingVertical: theme.spacing.lg,
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  itemHeaderLeft: {
    flex: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  itemIcon: {
    fontSize: theme.fontSizes.xxl2,
  },
  itemTitleWrap: {
    flex: 1,
    gap: theme.spacing.two,
  },
  itemTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.heavy,
  },
  itemCost: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 0.4,
  },
  itemFlavor: {
    color: theme.colors.text75,
    fontSize: theme.fontSizes.md,
    fontStyle: 'italic',
  },
  itemEffect: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.m,
    lineHeight: 19,
  },
  buyColumn: {
    flex: 1,
    alignItems: 'center',
  },
  itemBody: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
  },
  itemTextWrap: {
    flex: 4,
    gap: theme.spacing.xs,
  },
  itemMeta: {
    flex: 1,
    alignItems: 'center',
    gap: theme.spacing.three,
    paddingTop: theme.spacing.two,
  },
  ownedLabel: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 0.2,
  },
  buyButton: {
    backgroundColor: theme.colors.gold,
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.six,
    paddingHorizontal: theme.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 52,
  },
  buyButtonDisabled: {
    backgroundColor: theme.colors.bgOverlaySoft,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
  },
  packButton: {
    marginTop: theme.spacing.xs,
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.gold,
    paddingVertical: theme.spacing.two,
    paddingHorizontal: theme.spacing.sm,
    alignItems: 'center',
    minWidth: 52,
  },
  packButtonText: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
  },
  packPriceText: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
  },
  buyButtonText: {
    color: theme.colors.bgDeep,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1,
    textAlign: 'center',
  },
  buyButtonTextDisabled: {
    color: theme.colors.textDisabled,
  },
});
