import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { HideoutSubBar } from '../components/HideoutSubBar';
import { crewMembers } from '../data/crew';
import { CREW_GEAR } from '../data/crewGear';
import { HIDEOUT_ROOMS } from '../data/hideoutRooms';
import { useCardSound } from '../hooks/useCardSound';
import { useCrewStore } from '../store/crewStore';
import { useHideoutStore } from '../store/hideoutStore';
import { useHistoryStore } from '../store/historyStore';
import { useNotorietyStore } from '../store/notorietyStore';
import { GearPiece, HideoutRoom } from '../types/hideout';
import { armoryOpen, roomOpen, roomTier, workshopDropText } from '../utils/hideoutRules';
import { levelForXp } from '../utils/notoriety';
import theme from '../theme';

interface Props {
  onBack: () => void;
}

export function HideoutRoomsScreen({ onBack }: Props) {
  const roomTiers = useHideoutStore(s => s.roomTiers);
  const lastDrop = useHideoutStore(s => s.lastDrop);
  const buyRoomTier = useHideoutStore(s => s.buyRoomTier);
  const ownedGear = useHideoutStore(s => s.ownedGear);
  const buyGear = useHideoutStore(s => s.buyGear);
  const hiredCrew = useCrewStore(s => s.unlockedIds);
  const lifetimeGold = useHistoryStore(s => s.lifetimeGold);
  const spentGold = useHistoryStore(s => s.spentGold);
  const notorietyLevel = useNotorietyStore(s => levelForXp(s.xp));
  const { playPurchase } = useCardSound();
  const [confirming, setConfirming] = useState<string | null>(null);

  const availableGold = lifetimeGold - spentGold;

  function handleBuy(room: HideoutRoom) {
    if (confirming !== room.id) {
      setConfirming(room.id);
      return;
    }
    setConfirming(null);
    if (!buyRoomTier(room.id, notorietyLevel)) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    playPurchase();
  }

  function handleBuyGear(gear: GearPiece) {
    const key = `gear:${gear.id}`;
    if (confirming !== key) {
      setConfirming(key);
      return;
    }
    setConfirming(null);
    if (!buyGear(gear.id, hiredCrew)) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    playPurchase();
  }

  function gearRow(gear: GearPiece) {
    const member = crewMembers.find(m => m.id === gear.crewId)!;
    const owned = ownedGear.includes(gear.id);
    const hired = hiredCrew.includes(gear.crewId);
    const canAfford = availableGold >= gear.cost;
    return (
      <View key={gear.id} style={styles.gearRow}>
        <View style={styles.tierText}>
          <Text style={[styles.tierName, !hired && styles.dim]}>
            {gear.name} <Text style={styles.gearCrew}>· {member.nickname}</Text>
          </Text>
          <Text style={[styles.tierEffect, !hired && styles.dim]}>{gear.effect}</Text>
        </View>
        {owned ? (
          <Text style={styles.gearOwned}>✓ Owned</Text>
        ) : !hired ? (
          <Text style={styles.gearHire}>Hire {member.nickname} first</Text>
        ) : (
          <TouchableOpacity
            style={[styles.gearButton, !canAfford && styles.buyButtonDisabled]}
            onPress={() => handleBuyGear(gear)}
            disabled={!canAfford}
            activeOpacity={0.75}
          >
            <Text style={[styles.gearButtonText, !canAfford && styles.buyButtonTextDisabled]}>
              {confirming === `gear:${gear.id}` ? `Pay ${gear.cost.toLocaleString()}?` : `◆ ${gear.cost.toLocaleString()}`}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <HideoutSubBar title="ROOMS" onBack={onBack} />
      <Text style={styles.gold}>{availableGold.toLocaleString()} Gold</Text>
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
        {[...HIDEOUT_ROOMS].sort((a, b) => a.notorietyLevel - b.notorietyLevel).map(room => {
          const open = roomOpen(room.id, notorietyLevel);
          const owned = roomTier(roomTiers, room.id);
          const next = room.tiers[owned];
          const canAfford = !!next && availableGold >= next.cost;
          return (
            <View key={room.id} style={[styles.card, !open && styles.cardLocked]}>
              <Text style={styles.roomName}>{room.name}</Text>
              <Text style={styles.flavor}>{room.flavor}</Text>
              {!open ? (
                <Text style={styles.locked}>Opens at Notoriety level {room.notorietyLevel}</Text>
              ) : (
                <>
                  {room.tiers.map((tier, i) => {
                    const done = i < owned;
                    const isNext = i === owned;
                    return (
                      <View key={tier.name} style={styles.tierRow}>
                        <Text style={[styles.tierMark, done && styles.tierMarkDone]}>{done ? '✓' : `${i + 1}`}</Text>
                        <View style={styles.tierText}>
                          <Text style={[styles.tierName, !done && !isNext && styles.dim]}>{tier.name}</Text>
                          <Text style={[styles.tierEffect, !done && !isNext && styles.dim]}>{tier.effect}</Text>
                        </View>
                        {!done && (
                          <Text style={[styles.tierCost, !isNext && styles.dim]}>◆ {tier.cost.toLocaleString()}</Text>
                        )}
                      </View>
                    );
                  })}
                  {next ? (
                    <TouchableOpacity
                      style={[styles.buyButton, !canAfford && styles.buyButtonDisabled]}
                      onPress={() => handleBuy(room)}
                      disabled={!canAfford}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.buyButtonText, !canAfford && styles.buyButtonTextDisabled]}>
                        {confirming === room.id
                          ? `Pay ${next.cost.toLocaleString()} for ${next.name}?`
                          : `Build ${next.name}`}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <Text style={styles.finished}>Fully built</Text>
                  )}
                  {room.id === 'armory' && armoryOpen(roomTiers) && (
                    <View style={styles.gearList}>
                      <Text style={styles.gearHeading}>CREW GEAR · always on when they work the job</Text>
                      {CREW_GEAR.map(gearRow)}
                    </View>
                  )}
                  {room.id === 'workshop' && lastDrop && <Text style={styles.drop}>After the last job: {workshopDropText(lastDrop)}.</Text>}
                </>
              )}
            </View>
          );
        })}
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
  roomName: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.5,
  },
  flavor: {
    color: theme.colors.text75,
    fontSize: theme.fontSizes.md,
    fontStyle: 'italic',
  },
  locked: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.bold,
  },
  tierRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
  },
  tierMark: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.black,
    width: 18,
    textAlign: 'center',
  },
  tierMarkDone: {
    color: theme.colors.successTeal,
  },
  tierText: {
    flex: 1,
    gap: theme.spacing.two,
  },
  tierName: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.heavy,
  },
  tierEffect: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.m,
  },
  tierCost: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.bold,
  },
  dim: {
    color: theme.colors.textDim,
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
  finished: {
    color: theme.colors.successTeal,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.bold,
  },
  gearList: {
    marginTop: theme.spacing.sm,
    gap: theme.spacing.md,
  },
  gearHeading: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.5,
  },
  gearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  gearCrew: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.bold,
  },
  gearOwned: {
    color: theme.colors.successTeal,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.bold,
  },
  gearHire: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.s,
    fontStyle: 'italic',
  },
  gearButton: {
    backgroundColor: theme.colors.gold,
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
  },
  gearButtonText: {
    color: theme.colors.bgDeep,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.black,
  },
  drop: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.s,
    fontStyle: 'italic',
  },
});
