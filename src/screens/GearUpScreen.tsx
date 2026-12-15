import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { MarketItemCard } from '../components/MarketItemCard';
import { VARIANT_NAMES } from '../data/locations';
import { useCardSound } from '../hooks/useCardSound';
import { useHistoryStore } from '../store/historyStore';
import { track } from '../lib/analytics';
import { useHideoutStore } from '../store/hideoutStore';
import { useInventoryStore } from '../store/inventoryStore';
import { Act2Blueprint } from '../types/blueprint';
import { ActVariants, HeistLocation } from '../types/location';
import { MarketItemDefinition } from '../types/market';
import { BENCH_PACK_SIZE, benchOpen, benchPackPrice } from '../utils/hideoutRules';
import { perkPrice } from '../utils/marketRules';
import theme from '../theme';

const SUIT_SYMBOL: Record<string, string> = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };
const RED_SUITS = new Set(['hearts', 'diamonds']);

interface Props {
  location: HeistLocation;
  run: ActVariants;
  // The Planning Room's Blueprints: a look at tonight's Act 2
  blueprint?: Act2Blueprint | null;
  // The Notary's picks for tonight, fixed for the whole visit
  offer: MarketItemDefinition[];
  // Every perk that works in tonight's games, to show the ones already packed
  tonight: MarketItemDefinition[];
  onContinue: () => void;
}

// Which of tonight's games a perk helps in
function gameFor(item: MarketItemDefinition, run: ActVariants): string {
  const variant = [run.act1, run.act2, run.act3].find(v => item.variants.includes(v));
  return variant ? `${item.act} · ${VARIANT_NAMES[variant]}` : item.act;
}

export function GearUpScreen({ location, run, blueprint, offer, tonight, onContinue }: Props) {
  const lifetimeGold = useHistoryStore(s => s.lifetimeGold);
  const spentGold = useHistoryStore(s => s.spentGold);
  const spendGold = useHistoryStore(s => s.spendGold);
  const addItem = useInventoryStore(s => s.addItem);
  const inventoryItems = useInventoryStore(s => s.items);
  const hasBench = benchOpen(useHideoutStore(s => s.roomTiers));
  const { playPurchase } = useCardSound();

  const availableGold = lifetimeGold - spentGold;
  const owned = (id: string) => inventoryItems.find(e => e.itemId === id)?.quantity ?? 0;
  const packed = tonight.filter(item => owned(item.id) > 0 && !offer.includes(item));

  function handleBuy(item: MarketItemDefinition, quantity = 1) {
    const unit = perkPrice(item);
    if (unit === null || owned(item.id) > 0) return;
    const price = quantity === 1 ? unit : benchPackPrice(unit);
    if (availableGold < price) return;
    spendGold(price);
    addItem(item.id, quantity);
    track('perk_bought', { perk: item.id, price, quantity });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playPurchase();
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>GEAR UP</Text>
        <Text style={styles.subtitle}>
          {offer.length > 0
            ? `The Notary recommends these for ${location.name} tonight. Bring them along and they go to work on their own.`
            : `Nothing new from the Notary for ${location.name} tonight.`}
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
        {offer.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>The Notary's Picks</Text>
            {offer.map(item => {
              const price = perkPrice(item);
              const bought = owned(item.id) > 0;
              return (
                <MarketItemCard
                  key={item.id}
                  item={item}
                  price={price}
                  owned={owned(item.id)}
                  helps={gameFor(item, run)}
                  canBuy={!bought && price !== null && availableGold >= price}
                  buyLabel={bought ? 'OWN' : 'BUY'}
                  onBuy={() => handleBuy(item)}
                  pack={hasBench && price !== null && !bought ? {
                    price: benchPackPrice(price),
                    canBuy: availableGold >= benchPackPrice(price),
                    onBuy: () => handleBuy(item, BENCH_PACK_SIZE),
                  } : undefined}
                />
              );
            })}
          </View>
        )}
        {packed.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Already Packed</Text>
            {packed.map(item => (
              <View key={item.id} style={styles.packedRow}>
                <Text style={styles.packedIcon}>{item.icon}</Text>
                <View style={styles.packedText}>
                  <Text style={styles.packedTitle}>{item.title}{owned(item.id) > 1 ? ` ×${owned(item.id)}` : ''}</Text>
                  <Text style={styles.packedHelps}>{gameFor(item, run)}</Text>
                  <Text style={styles.packedEffect}>{item.effect}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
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
  packedRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.bgOverlaySoft,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
    padding: theme.spacing.lg,
  },
  packedIcon: {
    fontSize: theme.fontSizes.xxl2,
  },
  packedText: {
    flex: 1,
    gap: theme.spacing.two,
  },
  packedTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.heavy,
  },
  packedHelps: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
  },
  packedEffect: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.m,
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
