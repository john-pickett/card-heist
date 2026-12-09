import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { MarketItemCard } from '../components/MarketItemCard';
import { MARKET_ACT_ORDER } from '../data/marketItems';
import { useCardSound } from '../hooks/useCardSound';
import { useHistoryStore } from '../store/historyStore';
import { useInventoryStore } from '../store/inventoryStore';
import { HeistLocation } from '../types/location';
import { MarketItemDefinition } from '../types/market';
import { perkPrice } from '../utils/marketRules';
import { useHideoutStore } from '../store/hideoutStore';
import { BENCH_PACK_SIZE, benchOpen, benchPackPrice } from '../utils/hideoutRules';
import theme from '../theme';

interface Props {
  location: HeistLocation;
  items: MarketItemDefinition[];
  onContinue: () => void;
}

export function GearUpScreen({ location, items, onContinue }: Props) {
  const lifetimeGold = useHistoryStore(s => s.lifetimeGold);
  const spentGold = useHistoryStore(s => s.spentGold);
  const spendGold = useHistoryStore(s => s.spendGold);
  const addItem = useInventoryStore(s => s.addItem);
  const inventoryItems = useInventoryStore(s => s.items);
  const hasBench = benchOpen(useHideoutStore(s => s.roomTiers));
  const { playPurchase } = useCardSound();

  const availableGold = lifetimeGold - spentGold;
  const sections = MARKET_ACT_ORDER.map(act => ({ act, items: items.filter(item => item.act === act) }))
    .filter(section => section.items.length > 0);

  function handleBuy(item: MarketItemDefinition, quantity = 1) {
    const unit = perkPrice(item);
    if (unit === null) return;
    const price = quantity === 1 ? unit : benchPackPrice(unit);
    if (availableGold < price) return;
    spendGold(price);
    addItem(item.id, quantity);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playPurchase();
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>GEAR UP</Text>
        <Text style={styles.subtitle}>
          Want anything for {location.name}? The fence has these on hand.
        </Text>
        <Text style={styles.gold}>{availableGold.toLocaleString()} Gold</Text>
        {sections.map(section => (
          <View key={section.act} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.act}</Text>
            {section.items.map(item => {
              const price = perkPrice(item);
              return (
                <MarketItemCard
                  key={item.id}
                  item={item}
                  price={price}
                  owned={inventoryItems.find(e => e.itemId === item.id)?.quantity ?? 0}
                  canBuy={price !== null && availableGold >= price}
                  onBuy={() => handleBuy(item)}
                  pack={hasBench && price !== null && !item.locationIds ? {
                    price: benchPackPrice(price),
                    canBuy: availableGold >= benchPackPrice(price),
                    onBuy: () => handleBuy(item, BENCH_PACK_SIZE),
                  } : undefined}
                />
              );
            })}
          </View>
        ))}
      </ScrollView>
      <View style={styles.footer}>
        <TouchableOpacity style={styles.continueBtn} onPress={onContinue} activeOpacity={0.8}>
          <Text style={styles.continueBtnText}>Hit the Job</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bgPrimary,
  },
  scroll: {
    paddingHorizontal: theme.spacing.xl,
    paddingTop: theme.spacing.xxl,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.xl,
  },
  title: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.h1,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
    textAlign: 'center',
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.base,
    textAlign: 'center',
    marginTop: -theme.spacing.md,
  },
  gold: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.heavy,
    textAlign: 'center',
  },
  section: {
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.black,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  footer: {
    paddingHorizontal: theme.spacing.xl,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
    borderTopWidth: theme.borderWidths.thin,
    borderTopColor: theme.colors.borderSubtle,
  },
  continueBtn: {
    backgroundColor: theme.colors.greenPrimary,
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.lg,
    alignItems: 'center',
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
  },
  continueBtnText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 0.5,
  },
});
