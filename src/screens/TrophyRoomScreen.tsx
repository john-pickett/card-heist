import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { CardBack } from '../components/CardBack';
import { HideoutSubBar } from '../components/HideoutSubBar';
import { CARD_BACKS, getTrophyPiece } from '../data/cosmetics';
import { getLocation } from '../data/locations';
import { isLocationReleased } from '../constants/release';
import { useCardSound } from '../hooks/useCardSound';
import { useHideoutStore } from '../store/hideoutStore';
import { useHistoryStore } from '../store/historyStore';
import { CardBackDesign, LocationTrophy } from '../types/hideout';
import { cardBackOwned, locationTrophies, SHELF_REWARD_BACK } from '../utils/trophyRules';
import theme from '../theme';

const PREVIEW_WIDTH = 60;

interface Props {
  onBack: () => void;
}

export function TrophyRoomScreen({ onBack }: Props) {
  const trophies = useHideoutStore(s => s.trophies);
  const cardBacks = useHideoutStore(s => s.cardBacks);
  const cardBack = useHideoutStore(s => s.cardBack);
  const buyTrophy = useHideoutStore(s => s.buyTrophy);
  const buyCardBack = useHideoutStore(s => s.buyCardBack);
  const selectCardBack = useHideoutStore(s => s.selectCardBack);
  const claimShelfReward = useHideoutStore(s => s.claimShelfReward);
  const records = useHistoryStore(s => s.records);
  const lifetimeGold = useHistoryStore(s => s.lifetimeGold);
  const spentGold = useHistoryStore(s => s.spentGold);
  const { playPurchase } = useCardSound();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [rewardJustGiven, setRewardJustGiven] = useState(false);

  // A shelf filled before the reward existed is paid on the next visit
  useEffect(() => {
    if (claimShelfReward()) setRewardJustGiven(true);
  }, []);

  const availableGold = lifetimeGold - spentGold;

  function confirmThen(key: string, buy: () => boolean) {
    if (confirming !== key) {
      setConfirming(key);
      return;
    }
    setConfirming(null);
    if (!buy()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    playPurchase();
  }

  function shelfCard({ locationId, wins, bestHaul }: LocationTrophy) {
    const location = getLocation(locationId);
    if (wins === 0) {
      return (
        <View key={locationId} style={[styles.card, styles.cardLocked]}>
          <Text style={styles.cardTitle}>🔒 {location.name}</Text>
          <Text style={styles.muted}>
            {isLocationReleased(locationId) ? 'Pull off a job here to earn its place on the shelf.' : 'Coming soon.'}
          </Text>
        </View>
      );
    }
    const piece = getTrophyPiece(locationId);
    const owned = trophies.includes(locationId);
    const key = `trophy:${locationId}`;
    const canAfford = availableGold >= piece.cost;
    return (
      <View key={locationId} style={styles.card}>
        <Text style={styles.cardTitle}>{location.name}</Text>
        <Text style={styles.record}>
          {wins} {wins === 1 ? 'job' : 'jobs'} pulled off · best haul ◆ {bestHaul.toLocaleString()}
        </Text>
        <View style={styles.pieceRow}>
          <Text style={[styles.pieceIcon, !owned && styles.pieceIconEmpty]}>{piece.icon}</Text>
          <View style={styles.pieceText}>
            <Text style={styles.pieceName}>{piece.name}</Text>
            <Text style={styles.pieceFlavor}>{piece.flavor}</Text>
          </View>
        </View>
        {owned ? (
          <Text style={styles.owned}>✓ On the shelf</Text>
        ) : (
          <TouchableOpacity
            style={[styles.buyButton, !canAfford && styles.buyButtonDisabled]}
            onPress={() => confirmThen(key, () => {
              const hadReward = useHideoutStore.getState().cardBacks.includes(SHELF_REWARD_BACK);
              if (!buyTrophy(locationId)) return false;
              if (!hadReward && useHideoutStore.getState().cardBacks.includes(SHELF_REWARD_BACK)) setRewardJustGiven(true);
              return true;
            })}
            disabled={!canAfford}
            activeOpacity={0.75}
          >
            <Text style={[styles.buyButtonText, !canAfford && styles.buyButtonTextDisabled]}>
              {confirming === key ? `Pay ${piece.cost.toLocaleString()} for ${piece.name}?` : `Display it · ◆ ${piece.cost.toLocaleString()}`}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  function backTile(back: CardBackDesign) {
    const owned = cardBackOwned(back.id, cardBacks);
    const inUse = cardBack === back.id;
    const key = `back:${back.id}`;
    const canAfford = availableGold >= back.cost;
    const label = inUse
      ? 'In use'
      : owned
        ? 'Use it'
        : back.shelfReward
          ? 'Fill the shelf'
          : confirming === key
          ? `Pay ${back.cost.toLocaleString()}?`
          : `◆ ${back.cost.toLocaleString()}`;
    return (
      <TouchableOpacity
        key={back.id}
        style={[styles.backTile, inUse && styles.backTileInUse]}
        onPress={() => (owned ? selectCardBack(back.id) : confirmThen(key, () => buyCardBack(back.id)))}
        disabled={inUse || (!owned && (back.shelfReward || !canAfford))}
        activeOpacity={0.75}
      >
        <View style={styles.preview}>
          <CardBack width={PREVIEW_WIDTH} design={back.id} />
        </View>
        <Text style={styles.backName}>{back.name}</Text>
        <Text style={[styles.backStatus, inUse && styles.backStatusInUse, !owned && (back.shelfReward || !canAfford) && styles.dim]}>{label}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.screen}>
      <HideoutSubBar title="TROPHY ROOM" onBack={onBack} />
      <Text style={styles.gold}>{availableGold.toLocaleString()} Gold</Text>
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.heading}>THE SHELF</Text>
        {locationTrophies(records).map(shelfCard)}
        {rewardJustGiven && (
          <View style={styles.reward}>
            <Text style={styles.rewardTitle}>♛ The shelf is full</Text>
            <Text style={styles.rewardText}>A deck turns up with a note: “For the collector.” Collector's Mark is yours, and it's on the table now.</Text>
          </View>
        )}
        <Text style={styles.heading}>CARD BACKS · dealt at every table</Text>
        <View style={styles.backGrid}>{CARD_BACKS.map(backTile)}</View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bgPrimary,
    paddingTop: theme.spacing.fourteen,
    paddingHorizontal: theme.spacing.xl,
  },
  gold: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.heavy,
    textAlign: 'center',
    marginBottom: theme.spacing.md,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.md,
  },
  heading: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.5,
    marginTop: theme.spacing.sm,
  },
  card: {
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.xl,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  cardLocked: {
    opacity: 0.6,
  },
  cardTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.5,
  },
  muted: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.m,
  },
  record: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.bold,
  },
  pieceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  pieceIcon: {
    fontSize: theme.fontSizes.h1,
  },
  pieceIconEmpty: {
    opacity: 0.35,
  },
  pieceText: {
    flex: 1,
    gap: theme.spacing.two,
  },
  pieceName: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.heavy,
  },
  pieceFlavor: {
    color: theme.colors.text75,
    fontSize: theme.fontSizes.md,
    fontStyle: 'italic',
  },
  owned: {
    color: theme.colors.successTeal,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.bold,
  },
  buyButton: {
    marginTop: theme.spacing.xs,
    backgroundColor: theme.colors.gold,
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
  },
  buyButtonDisabled: {
    backgroundColor: theme.colors.bgOverlaySoft,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
  },
  buyButtonText: {
    color: theme.colors.bgDeep,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.black,
  },
  buyButtonTextDisabled: {
    color: theme.colors.textDisabled,
  },
  backGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: theme.spacing.md,
  },
  backTile: {
    width: '31%',
    alignItems: 'center',
    gap: theme.spacing.xs,
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
    paddingVertical: theme.spacing.md,
  },
  backTileInUse: {
    borderColor: theme.colors.gold,
  },
  preview: {
    width: PREVIEW_WIDTH,
    height: Math.round(PREVIEW_WIDTH * 1.4),
    borderRadius: theme.radii.md,
    overflow: 'hidden',
  },
  backName: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.heavy,
    textAlign: 'center',
  },
  backStatus: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.bold,
    textAlign: 'center',
  },
  backStatusInUse: {
    color: theme.colors.successTeal,
  },
  reward: {
    backgroundColor: theme.colors.bgStory,
    borderRadius: theme.radii.xl,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.gold,
    padding: theme.spacing.lg,
    gap: theme.spacing.xs,
  },
  rewardTitle: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.black,
  },
  rewardText: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.md,
  },
  dim: {
    color: theme.colors.textDim,
  },
});
