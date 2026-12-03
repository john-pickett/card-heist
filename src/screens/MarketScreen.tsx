import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  BLACK_MARKET_LEVEL,
  MARKET_ACT_ORDER,
  MARKET_ITEMS,
  MARKET_TIER_IDS,
  MARKET_TIER_LEVELS,
} from '../data/marketItems';
import { useCardSound } from '../hooks/useCardSound';
import { useHistoryStore } from '../store/historyStore';
import { useInventoryStore } from '../store/inventoryStore';
import { useNotorietyStore } from '../store/notorietyStore';
import { useSettingsStore } from '../store/settingsStore';
import { getLocation } from '../data/locations';
import { MarketItemDefinition } from '../types/market';
import {
  blackMarketOpen,
  itemHomeLocation,
  itemInMarket,
  itemMatchesLocations,
  marketFilterLocations,
  marketTierOpen,
} from '../utils/marketRules';
import { LocationId } from '../types/location';
import { levelForXp, xpForLevel } from '../utils/notoriety';
import theme from '../theme';

function LocationTag({ item }: { item: MarketItemDefinition }) {
  const home = itemHomeLocation(item);
  if (!home) return null;
  return (
    <Text style={[styles.locationTag, { color: theme.locationAccents[home] }]}>
      {getLocation(home).name.toUpperCase()}
    </Text>
  );
}

export function MarketScreen() {
  const lifetimeGold = useHistoryStore(s => s.lifetimeGold);
  const spentGold = useHistoryStore(s => s.spentGold);
  const spendGold = useHistoryStore(s => s.spendGold);
  const unlockedPremiumTiers = useHistoryStore(s => s.unlockedPremiumTiers);
  const legacyEntryPaid = useSettingsStore(s => s.blackMarketIntroSeen);
  const addItem = useInventoryStore(s => s.addItem);
  const inventoryItems = useInventoryStore(s => s.items);
  const { playPurchase } = useCardSound();
  const xp = useNotorietyStore(s => s.xp);
  const notorietyLevel = levelForXp(xp);
  const [tab, setTab] = useState<'standard' | 'premium'>('standard');
  const [locationFilter, setLocationFilter] = useState<LocationId[]>([]);
  const filterLocations = marketFilterLocations(notorietyLevel);
  const activeFilter = locationFilter.filter(id => filterLocations.includes(id));

  const marketItems = MARKET_ITEMS.filter(
    item => itemInMarket(item, notorietyLevel) && itemMatchesLocations(item, activeFilter),
  );
  const itemsByAct = MARKET_ACT_ORDER.map(act => ({
    act,
    items: marketItems.filter(item => item.act === act && item.premiumTierId === undefined),
  })).filter(section => section.items.length > 0);

  function toggleLocation(id: LocationId) {
    setLocationFilter(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }
  const [infoVisible, setInfoVisible] = useState(false);

  const availableGold = lifetimeGold - spentGold;
  const isUnlocked = blackMarketOpen(notorietyLevel, legacyEntryPaid);
  const xpToGo = (level: number) => Math.max(0, xpForLevel(level) - xp);
  const allPremiumTiersUnlocked = MARKET_TIER_IDS.every(id => marketTierOpen(id, notorietyLevel, unlockedPremiumTiers));

  function getOwnedQuantity(itemId: string): number {
    return inventoryItems.find(e => e.itemId === itemId)?.quantity ?? 0;
  }

  function handleBuy(itemId: string, cost: number) {
    spendGold(cost);
    addItem(itemId);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playPurchase();
  }

  return (
    <View style={styles.screen}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>BLACK MARKET</Text>
        <TouchableOpacity style={styles.infoButton} onPress={() => setInfoVisible(true)} activeOpacity={0.7}>
          <Text style={styles.infoButtonText}>ⓘ</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={infoVisible} transparent animationType="fade" onRequestClose={() => setInfoVisible(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setInfoVisible(false)}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>How Items Work</Text>
            <View style={styles.modalSection}>
              <Text style={styles.modalTypeLabel}>🔧 Tool</Text>
              <Text style={styles.modalTypeDesc}>
                Tools are used for one specific purpose during the game. You choose when to activate them.
              </Text>
            </View>
            <View style={styles.modalSection}>
              <Text style={styles.modalTypeLabel}>✨ Perk</Text>
              <Text style={styles.modalTypeDesc}>
                Perks affect an entire act. At the start of each act, you choose which perks to have active or inactive.
              </Text>
            </View>
            <TouchableOpacity style={styles.modalClose} onPress={() => setInfoVisible(false)} activeOpacity={0.7}>
              <Text style={styles.modalCloseText}>Got it</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {!isUnlocked ? (
        <View style={styles.lockedCard}>
          <Text style={styles.lockedIcon}>🚪</Text>
          <Text style={styles.lockedMessage}>
            The shadowy people running the black market don't know you yet. This door opens
            once your name carries — Notoriety level {BLACK_MARKET_LEVEL}.
          </Text>
          <Text style={styles.lockedProgress}>
            {xpToGo(BLACK_MARKET_LEVEL).toLocaleString()} XP to go
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tabButton, tab === 'standard' && styles.tabButtonActive]}
              onPress={() => setTab('standard')}
              activeOpacity={0.7}
            >
              <Text style={[styles.tabLabel, tab === 'standard' && styles.tabLabelActive]}>
                Standard
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabButton, tab === 'premium' && styles.tabButtonActive]}
              onPress={() => setTab('premium')}
              activeOpacity={0.7}
            >
              <Text style={[styles.tabLabel, tab === 'premium' && styles.tabLabelActive]}>
                Premium
              </Text>
            </TouchableOpacity>
          </View>

          {filterLocations.length > 1 && (
            <View style={styles.chipRow}>
              {filterLocations.map(id => {
                const selected = activeFilter.includes(id);
                const accent = theme.locationAccents[id];
                return (
                  <TouchableOpacity
                    key={id}
                    style={[styles.chip, selected && { backgroundColor: accent, borderColor: accent }]}
                    onPress={() => toggleLocation(id)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.chipLabel, selected && styles.chipLabelActive]}>
                      {getLocation(id).name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {tab === 'standard' ? (
            <ScrollView
              style={styles.marketScroll}
              contentContainerStyle={styles.marketScrollContent}
              showsVerticalScrollIndicator={false}
            >
              {itemsByAct.length === 0 && (
                <Text style={styles.emptyFilter}>Nothing on the shelf for those locations.</Text>
              )}
              {itemsByAct.map(section => (
                <View key={section.act} style={styles.section}>
                  <Text style={styles.sectionTitle}>{section.act}</Text>
                  {section.items.map(item => {
                    const canAfford = item.cost !== null && availableGold >= item.cost;
                    const disabled = item.cost === null || !canAfford;
                    const owned = getOwnedQuantity(item.id);
                    return (
                      <View key={item.id} style={styles.itemCard}>
                        <View style={styles.itemHeader}>
                          <View style={styles.itemHeaderLeft}>
                            <Text style={styles.itemIcon}>{item.icon}</Text>
                            <View style={styles.itemTitleWrap}>
                              <Text style={styles.itemTitle}>{item.title}</Text>
                              <LocationTag item={item} />
                              <Text style={styles.itemCost}>
                                {item.cost === null ? 'Cost: TBD' : `${item.cost} Gold`}
                              </Text>
                            </View>
                          </View>
                          <View style={styles.buyColumn}>
                            <TouchableOpacity
                              style={[styles.buyButton, disabled && styles.buyButtonDisabled]}
                              onPress={() => item.cost !== null && handleBuy(item.id, item.cost)}
                              disabled={disabled}
                              activeOpacity={0.7}
                            >
                              <Text style={[styles.buyButtonText, disabled && styles.buyButtonTextDisabled]}>
                                BUY
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                        <View style={styles.itemBody}>
                          <View style={styles.itemTextWrap}>
                            <Text style={styles.itemFlavor}>{item.flavor}</Text>
                            <Text style={styles.itemEffect}>{item.effect}</Text>
                          </View>
                          <View style={styles.itemMeta}>
                            <Text style={[styles.typeBadge, item.type === 'tool' ? styles.typeBadgeTool : styles.typeBadgePerk]}>
                              {item.type === 'tool' ? 'TOOL' : 'PERK'}
                            </Text>
                            {owned > 0 && (
                              <Text style={styles.ownedLabel}>Qty: {owned}</Text>
                            )}
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
          ) : (
            <ScrollView
              style={styles.marketScroll}
              contentContainerStyle={styles.marketScrollContent}
              showsVerticalScrollIndicator={false}
            >
              {!allPremiumTiersUnlocked && (
                <View style={styles.premiumExplainer}>
                  <Text style={styles.premiumExplainerText}>
                    The fences keep their best stock for names they know. Raise your Notoriety to see it.
                  </Text>
                </View>
              )}

              {MARKET_TIER_IDS.map((tierId, tierIndex) => {
                const tierLevel = MARKET_TIER_LEVELS[tierId];
                const tierItems = marketItems.filter(item => item.premiumTierId === tierId);
                const tierUnlocked = marketTierOpen(tierId, notorietyLevel, unlockedPremiumTiers);
                const actSections = MARKET_ACT_ORDER.map(act => ({
                  act,
                  items: tierItems.filter(item => item.act === act),
                })).filter(s => s.items.length > 0);

                return (
                  <View key={tierId} style={styles.section}>
                    <Text style={styles.sectionTitle}>Tier {tierIndex + 1} — Notoriety L{tierLevel}</Text>

                    {!tierUnlocked && (
                      <View style={styles.tierUnlockRow}>
                        <Text style={styles.tierUnlockPending}>
                          Opens at Notoriety level {tierLevel} · {xpToGo(tierLevel).toLocaleString()} XP to go
                        </Text>
                      </View>
                    )}

                    {tierUnlocked && actSections.length === 0 && (
                      <Text style={styles.emptyFilter}>Nothing in this tier for those locations.</Text>
                    )}

                    {actSections.map(({ act, items }) => (
                      <View key={act} style={styles.actGroup}>
                        <Text style={styles.actGroupTitle}>{act}</Text>
                        {items.map(item => {
                          const canAfford = tierUnlocked && item.cost !== null && availableGold >= item.cost;
                          const disabled = !tierUnlocked || item.cost === null || !canAfford;
                          const owned = getOwnedQuantity(item.id);
                          return (
                            <View key={item.id} style={styles.itemCard}>
                              <View style={styles.itemHeader}>
                                <View style={styles.itemHeaderLeft}>
                                  <Text style={styles.itemIcon}>{item.icon}</Text>
                                  <View style={styles.itemTitleWrap}>
                                    <Text style={styles.itemTitle}>{item.title}</Text>
                                    <LocationTag item={item} />
                                    <Text style={styles.itemCost}>
                                      {item.cost === null ? 'Cost: TBD' : `${item.cost} Gold`}
                                    </Text>
                                  </View>
                                </View>
                                <View style={styles.buyColumn}>
                                  <TouchableOpacity
                                    style={[styles.buyButton, disabled && styles.buyButtonDisabled]}
                                    onPress={() => item.cost !== null && handleBuy(item.id, item.cost)}
                                    disabled={disabled}
                                    activeOpacity={0.7}
                                  >
                                    <Text style={[styles.buyButtonText, disabled && styles.buyButtonTextDisabled]}>
                                      BUY
                                    </Text>
                                  </TouchableOpacity>
                                </View>
                              </View>
                              <View style={styles.itemBody}>
                                <View style={styles.itemTextWrap}>
                                  <Text style={styles.itemFlavor}>{item.flavor}</Text>
                                  <Text style={styles.itemEffect}>{item.effect}</Text>
                                </View>
                                <View style={styles.itemMeta}>
                                  <Text style={[styles.typeBadge, item.type === 'tool' ? styles.typeBadgeTool : styles.typeBadgePerk]}>
                                    {item.type === 'tool' ? 'TOOL' : 'PERK'}
                                  </Text>
                                  {owned > 0 && (
                                    <Text style={styles.ownedLabel}>Qty: {owned}</Text>
                                  )}
                                </View>
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    ))}
                  </View>
                );
              })}
            </ScrollView>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  locationTag: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1,
  },
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bgPrimary,
    alignItems: 'center',
    paddingTop: theme.spacing.fourteen,
    paddingHorizontal: theme.spacing.xxl,
  },
  titleRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.fourteen,
    position: 'relative',
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 3,
    textAlign: 'center',
  },
  infoButton: {
    position: 'absolute',
    right: 0,
    padding: theme.spacing.xs,
  },
  infoButtonText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.lg,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: theme.colors.overlayModal,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xl,
  },
  modalCard: {
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.xl,
    padding: theme.spacing.xl,
    width: '100%',
    gap: theme.spacing.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
  },
  modalTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1,
    marginBottom: theme.spacing.xs,
  },
  modalSection: {
    gap: theme.spacing.xs,
  },
  modalTypeLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.heavy,
  },
  modalTypeDesc: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.md,
    lineHeight: 20,
  },
  modalClose: {
    backgroundColor: theme.colors.gold,
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.sm,
    alignItems: 'center',
    marginTop: theme.spacing.xs,
  },
  modalCloseText: {
    color: theme.colors.bgDeep,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.5,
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
  typeBadgeTool: {
    color: theme.colors.successTeal,
    backgroundColor: 'rgba(26,188,156,0.12)',
  },
  typeBadgePerk: {
    color: theme.colors.gold,
    backgroundColor: 'rgba(244,208,63,0.12)',
  },
  tabRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.eighteen,
    width: '100%',
  },
  tabButton: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    alignItems: 'center',
    backgroundColor: theme.colors.bgOverlaySoft,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
  },
  tabButtonActive: {
    backgroundColor: theme.colors.gold,
    borderColor: theme.colors.gold,
  },
  tabLabel: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 0.5,
  },
  tabLabelActive: {
    color: theme.colors.bgDeep,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
    width: '100%',
  },
  chip: {
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.xxl,
    backgroundColor: theme.colors.bgOverlaySoft,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
  },
  chipLabel: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 0.4,
  },
  chipLabelActive: {
    color: theme.colors.bgDeep,
  },
  emptyFilter: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
  },
  lockedCard: {
    width: '100%',
    backgroundColor: theme.colors.bgOverlaySoft,
    borderRadius: theme.radii.xl,
    paddingVertical: theme.spacing.twentyEight,
    paddingHorizontal: theme.spacing.xl,
    alignItems: 'center',
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
    gap: theme.spacing.ten,
    marginBottom: theme.spacing.xl,
  },
  lockedIcon: {
    fontSize: theme.fontSizes.hero2,
  },
  lockedMessage: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.base,
    lineHeight: 21,
    textAlign: 'center',
  },
  lockedProgress: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 0.2,
  },
  marketScroll: {
    width: '100%',
    flex: 1,
  },
  marketScrollContent: {
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.xl,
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
    textAlign: 'center',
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
  // Premium explainer
  premiumExplainer: {
    width: '100%',
    backgroundColor: theme.colors.bgOverlaySoft,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.xs,
  },
  premiumExplainerText: {
    color: theme.colors.text75,
    fontSize: theme.fontSizes.md,
    lineHeight: 19,
  },
  // Act grouping within an unlocked tier
  actGroup: {
    gap: theme.spacing.sm,
  },
  actGroupTitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.heavy,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  // Premium tier unlock row
  tierUnlockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.bgOverlaySoft,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
  tierUnlockPending: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.md,
    lineHeight: 18,
  },
});
