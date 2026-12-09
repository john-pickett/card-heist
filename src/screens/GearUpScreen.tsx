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
import { Act2Blueprint } from '../types/blueprint';

const SUIT_SYMBOL: Record<string, string> = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };
const RED_SUITS = new Set(['hearts', 'diamonds']);
import { perkPrice } from '../utils/marketRules';
import { useHideoutStore } from '../store/hideoutStore';
import { BENCH_PACK_SIZE, benchOpen, benchPackPrice } from '../utils/hideoutRules';
import theme from '../theme';

interface Props {
  location: HeistLocation;
  // The Planning Room's Blueprints: a look at tonight's Act 2
  blueprint?: Act2Blueprint | null;
  items: MarketItemDefinition[];
  onContinue: () => void;
}

export function GearUpScreen({ location, blueprint, items, onContinue }: Props) {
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
        {blueprint && (
          <View style={styles.blueprint}>
            <Text style={styles.blueprintTitle}>📐 BLUEPRINTS · ACT 2</Text>
            <Text style={styles.blueprintCaption}>{blueprint.caption}</Text>
            <View style={styles.blueprintCards}>
              {blueprint.cards.map(card => (
                <View key={card.id} style={styles.blueprintCard}>
                  <Text style={[styles.blueprintCardText, RED_SUITS.has(card.suit) && styles.blueprintCardRed]}>
                    {card.rank}{SUIT_SYMBOL[card.suit]}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}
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
  blueprint: {
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
    alignItems: 'center',
  },
  blueprintTitle: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1.2,
  },
  blueprintCaption: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.m,
  },
  blueprintCards: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  blueprintCard: {
    backgroundColor: theme.colors.textPrimary,
    borderRadius: theme.radii.sm,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    minWidth: 44,
    alignItems: 'center',
  },
  blueprintCardText: {
    color: theme.colors.bgDeep,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.black,
  },
  blueprintCardRed: {
    color: theme.colors.red,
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
