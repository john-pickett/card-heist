import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useCrewStore, isCrewAvailable } from '../store/crewStore';
import { useHideoutStore } from '../store/hideoutStore';
import { crewShift } from '../utils/hideoutRules';
import { useHistoryStore } from '../store/historyStore';
import { track } from '../lib/analytics';
import { CrewMember } from '../types/crew';
import { HideoutSubBar } from '../components/HideoutSubBar';
import { CrewPortrait } from '../components/CrewPortrait';
import { getLocation } from '../data/locations';
import { isLocationReleased } from '../constants/release';
import { useNotorietyStore } from '../store/notorietyStore';
import { useSettingsStore } from '../store/settingsStore';
import { CREW_HIRE_LEVEL, crewByMeetLevel, crewHiringOpen, crewMeetLevel, crewOnRoster, hideoutOwned } from '../utils/crewRules';
import { levelForXp } from '../utils/notoriety';
import { crewStory } from '../utils/crewIntros';
import { CrewIntroScreen } from './CrewIntroScreen';
import theme from '../theme';

interface Props {
  // hire: the Crew tab, where crew are hired for the first time. roster: the Hideout's view of the crew already hired
  mode: 'hire' | 'roster';
  onBack?: () => void;
}

export function CrewScreen({ mode, onBack }: Props) {
  const unlockedIds = useCrewStore(s => s.unlockedIds);
  const consecutiveHeists = useCrewStore(s => s.consecutiveHeists);
  const restHeistsRemaining = useCrewStore(s => s.restHeistsRemaining);
  const purchaseCrew = useCrewStore(s => s.purchaseCrew);
  const shift = crewShift(useHideoutStore(s => s.roomTiers));
  const lifetimeGold = useHistoryStore(s => s.lifetimeGold);
  const spentGold = useHistoryStore(s => s.spentGold);
  const spendGold = useHistoryStore(s => s.spendGold);
  const notorietyLevel = useNotorietyStore(s => levelForXp(s.xp));
  const ownsHideout = useSettingsStore(s => hideoutOwned(s.hideoutIntroSeen));
  const [selectedMember, setSelectedMember] = useState<CrewMember | null>(null);
  const [infoVisible, setInfoVisible] = useState(false);
  const introsSeen = useCrewStore(s => s.introsSeen);
  const markIntroSeen = useCrewStore(s => s.markIntroSeen);
  const [storyMember, setStoryMember] = useState<CrewMember | null>(null);

  const availableGold = lifetimeGold - spentGold;

  function handleHire(member: CrewMember) {
    purchaseCrew(member.id);
    spendGold(member.cost);
    track('crew_hired', { crew: member.id, price: member.cost });
    if (crewStory(member.id, unlockedIds)) setStoryMember(member);
  }

  // The story waits for the hire, since the hire order decides who makes the introduction.
  // A card replays it only when a hired member's story was never finished
  function openCard(member: CrewMember) {
    const storyWaiting = unlockedIds.includes(member.id)
      && !introsSeen.includes(member.id)
      && crewStory(member.id, unlockedIds) !== null;
    if (mode === 'hire' && storyWaiting) setStoryMember(member);
    else setSelectedMember(member);
  }

  if (storyMember) {
    return (
      <CrewIntroScreen
        member={storyMember}
        story={crewStory(storyMember.id, unlockedIds)!}
        onContinue={() => {
          markIntroSeen(storyMember.id);
          setStoryMember(null);
        }}
      />
    );
  }

  const shown = crewByMeetLevel().filter(m => (mode === 'hire' ? true : unlockedIds.includes(m.id)));
  const infoButton = (
    <TouchableOpacity onPress={() => setInfoVisible(true)} hitSlop={12} activeOpacity={0.7}>
      <Text style={styles.infoIcon}>ⓘ</Text>
    </TouchableOpacity>
  );

  function getStatusLabel(member: CrewMember): string {
    const streak   = consecutiveHeists[member.id]     ?? 0;
    const restLeft = restHeistsRemaining[member.id]   ?? 0;
    if (restLeft === 1) return `${member.nickname} is sleeping it off — back next job`;
    if (restLeft > 1)   return `${member.nickname} is lying low — back in ${restLeft} jobs`;
    if (streak > 0 && streak === shift.maxStreak - 1) return 'Ready — one more job before a break';
    if (streak > 0) return `Ready — ${shift.maxStreak - streak} more jobs before a break`;
    return 'Ready';
  }

  return (
    <View style={styles.screen}>
      {mode === 'roster' && onBack ? (
        <HideoutSubBar title="CREW" onBack={onBack} rightElement={infoButton} />
      ) : (
        <View style={styles.tabHeader}>
          <Text style={styles.tabTitle}>CREW</Text>
          <View style={styles.tabHeaderRight}>{infoButton}</View>
        </View>
      )}

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {mode === 'roster' && shown.length === 0 && (
          <View style={[styles.card, styles.emptyChair]}>
            <Text style={styles.emptyChairTitle}>No one on the crew yet</Text>
            <Text style={styles.emptyChairText}>
              {crewHiringOpen(notorietyLevel)
                ? 'Hire crew from the Crew tab. Once they sign on, you can check on them here.'
                : `The Notary will send word at Notoriety L${CREW_HIRE_LEVEL}.`}
            </Text>
          </View>
        )}
        {shown.map((member) => {
          if (!crewOnRoster(member, notorietyLevel, ownsHideout, unlockedIds)) {
            return (
              <View key={member.id} style={[styles.card, styles.emptyChair]}>
                <Text style={styles.emptyChairTitle}>Empty chair</Text>
                <Text style={styles.emptyChairText}>
                  {member.locationId && !isLocationReleased(member.locationId)
                    ? `Someone at ${getLocation(member.locationId).name} · Coming soon`
                    : member.locationId && notorietyLevel >= crewMeetLevel(member)
                    ? `Someone at ${getLocation(member.locationId).name} · Needs the Hideout`
                    : member.locationId
                    ? `Someone at ${getLocation(member.locationId).name} · Notoriety L${crewMeetLevel(member)}`
                    : `Not met yet · Notoriety L${crewMeetLevel(member)}`}
                </Text>
              </View>
            );
          }
          const isUnlocked = unlockedIds.includes(member.id);
          const canAfford = availableGold >= member.cost;
          const available = isCrewAvailable(member.id, unlockedIds, consecutiveHeists, restHeistsRemaining, shift);

          return (
            <TouchableOpacity
              key={member.id}
              style={styles.card}
              activeOpacity={0.9}
              onPress={() => openCard(member)}
            >
              <View style={styles.cardHeader}>
                <View style={styles.headerMain}>
                  <CrewPortrait member={member} style={styles.thumbnail} showGear />
                  <View style={styles.nameBlock}>
                    <Text style={styles.nickname}>{member.nickname}</Text>
                    <Text style={styles.fullName}>{member.fullName}</Text>
                  </View>
                </View>
                {isUnlocked ? (
                  <View style={styles.hiredBadge}>
                    <Text style={styles.hiredBadgeText}>✓ HIRED</Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[styles.hireBtn, !canAfford && styles.hireBtnDisabled]}
                    onPress={() => handleHire(member)}
                    disabled={!canAfford}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.hireBtnText, !canAfford && styles.hireBtnTextDisabled]}>
                      HIRE
                    </Text>
                    <Text style={[styles.hireBtnCost, !canAfford && styles.hireBtnTextDisabled]}>
                      ◆ {member.cost.toLocaleString()}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {member.locationId && (
                <Text style={[styles.specialist, { color: theme.locationAccents[member.locationId] }]}>
                  {getLocation(member.locationId).name.toUpperCase()} SPECIALIST
                </Text>
              )}
              <Text style={styles.flavorText}>{member.flavorText}</Text>
              <Text style={styles.effect}>{member.effect}</Text>

              {isUnlocked && (
                <Text style={[
                  styles.statusLabel,
                  available ? styles.statusAvailable : styles.statusResting,
                ]}>
                  {getStatusLabel(member)}
                </Text>
              )}
            </TouchableOpacity>
          );
        })}

        {mode === 'hire' && (
          <View style={styles.goldRow}>
            <Text style={styles.goldLabel}>Your gold: </Text>
            <Text style={styles.goldAmount}>◆ {availableGold.toLocaleString()}</Text>
          </View>
        )}
      </ScrollView>

      {/* Crew info modal */}
      <Modal
        visible={infoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setInfoVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalTopBar}>
              <View style={styles.modalHeaderText}>
                <Text style={styles.modalEyebrow}>About</Text>
                <Text style={styles.modalTitle}>How Crew Works</Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setInfoVisible(false)}
                hitSlop={12}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.infoModalContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.infoSection}>
                <Text style={styles.infoSectionTitle}>Before Each Heist</Text>
                <Text style={styles.infoSectionBody}>
                  Before you head out, you can bring up to {shift.maxCrew} crew members with you. Each one has a unique specialty that kicks in automatically at different points in the job — no extra steps required.
                </Text>
              </View>
              <View style={styles.infoSection}>
                <Text style={styles.infoSectionTitle}>Passive Benefits</Text>
                <Text style={styles.infoSectionBody}>
                  You don't need to do anything special to use your crew. If they're on the job, their effect happens on its own. Just pick who you want and head in.
                </Text>
              </View>
              <View style={styles.infoSection}>
                <Text style={styles.infoSectionTitle}>Taking a Break</Text>
                <Text style={styles.infoSectionBody}>
                  Crew can pull a few jobs back-to-back, but if you rely on the same person too often they'll need a couple of heists off to recharge. A little variety goes a long way.
                </Text>
              </View>
              <View style={styles.infoSection}>
                <Text style={styles.infoSectionTitle}>Hiring New Crew</Text>
                <Text style={styles.infoSectionBody}>
                  The Notary sends word at Notoriety level {CREW_HIRE_LEVEL}, and from then on you can hire crew on the Crew tab with gold earned from heists. Specialists join once you've scouted their location; an empty chair shows when. Tap any card to read their dossier before you commit. Once hired, they're yours for good. No Hideout needed: this tab shows who's ready and who's resting.
                </Text>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Dossier modal */}
      <Modal
        visible={selectedMember !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMember(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {selectedMember ? (
              <>
                <View style={styles.modalTopBar}>
                  <View style={styles.modalHeaderText}>
                    <Text style={styles.modalEyebrow}>Crew Dossier</Text>
                    <Text style={styles.modalTitle}>{selectedMember.nickname}</Text>
                    <Text style={styles.modalFullName}>{selectedMember.fullName}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.modalCloseBtn}
                    onPress={() => setSelectedMember(null)}
                    hitSlop={12}
                  >
                    <Text style={styles.modalCloseText}>✕</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView
                  style={styles.modalScroll}
                  contentContainerStyle={styles.modalScrollContent}
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.portraitFrame}>
                    <CrewPortrait member={selectedMember} style={styles.portrait} />
                  </View>

                  <View style={styles.infoBand}>
                    <Text style={styles.modalFlavorText}>{selectedMember.flavorText}</Text>
                    <Text style={styles.modalEffectLabel}>Specialty</Text>
                    <Text style={styles.modalEffect}>{selectedMember.effect}</Text>
                  </View>

                  <Text style={styles.bioHeading}>Full Bio</Text>
                  <Text style={styles.bioText}>{selectedMember.bio}</Text>
                </ScrollView>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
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
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  headerMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  specialist: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1.2,
    marginTop: theme.spacing.sm,
  },
  thumbnail: {
    width: 56,
    height: 56,
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderBright,
    backgroundColor: theme.colors.bgDeep,
  },
  nameBlock: {
    flex: 1,
    gap: theme.spacing.two,
  },
  nickname: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.5,
  },
  fullName: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
  },
  hiredBadge: {
    backgroundColor: 'rgba(149,213,178,0.15)',
    borderRadius: theme.radii.sm,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.greenPastel,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.two,
  },
  hiredBadgeText: {
    color: theme.colors.greenPastel,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.5,
  },
  hireBtn: {
    backgroundColor: theme.colors.gold,
    borderRadius: theme.radii.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    alignItems: 'center',
    gap: theme.spacing.two,
  },
  hireBtnDisabled: {
    backgroundColor: theme.colors.bgOverlaySoft,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
  },
  hireBtnText: {
    color: theme.colors.bgDeep,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.5,
  },
  hireBtnCost: {
    color: theme.colors.bgDeep,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
  },
  hireBtnTextDisabled: {
    color: theme.colors.textSoft,
  },
  flavorText: {
    color: theme.colors.text72,
    fontSize: theme.fontSizes.md,
    fontStyle: 'italic',
    lineHeight: 18,
  },
  effect: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.base,
    lineHeight: 20,
  },
  statusLabel: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    marginTop: theme.spacing.two,
  },
  statusAvailable: {
    color: theme.colors.greenPastel,
  },
  statusResting: {
    color: theme.colors.textSoft,
  },
  tabHeader: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.xl,
  },
  tabTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 3,
    textAlign: 'center',
  },
  tabHeaderRight: {
    position: 'absolute',
    right: 0,
  },
  emptyChair: {
    borderStyle: 'dashed',
    opacity: 0.6,
  },
  emptyChairTitle: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.heavy,
  },
  emptyChairText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
  },
  goldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: theme.spacing.sm,
  },
  goldLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
  },
  goldAmount: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.heavy,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: theme.colors.overlayDark,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.forty,
  },
  modalCard: {
    width: '100%',
    flexShrink: 1,
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.xxl,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderBright,
    overflow: 'hidden',
    maxHeight: '88%',
    ...theme.shadows.heavy,
  },
  modalTopBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: theme.spacing.xl,
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.lg,
    backgroundColor: theme.colors.bgDeep,
    borderBottomWidth: theme.borderWidths.thin,
    borderBottomColor: theme.colors.borderMedium,
  },
  modalHeaderText: {
    flex: 1,
    gap: theme.spacing.two,
  },
  modalEyebrow: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  modalTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.5,
  },
  modalFullName: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.bgOverlaySoft,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderLight,
  },
  modalCloseText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  modalScroll: {
    flexShrink: 1,
  },
  modalScrollContent: {
    padding: theme.spacing.xl,
    paddingBottom: theme.spacing.lg,
    gap: theme.spacing.lg,
  },
  portraitFrame: {
    alignSelf: 'center',
    width: '76%',
    maxWidth: 260,
    maxHeight: 320,
    borderRadius: theme.radii.xl,
    overflow: 'hidden',
    borderWidth: theme.borderWidths.medium,
    borderColor: theme.colors.goldDim,
    backgroundColor: theme.colors.bgDeep,
  },
  portrait: {
    width: '100%',
    height: '100%',
    aspectRatio: 0.82,
  },
  infoBand: {
    backgroundColor: 'rgba(244,208,63,0.08)',
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: 'rgba(244,208,63,0.25)',
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  modalFlavorText: {
    color: theme.colors.textGreen,
    fontSize: theme.fontSizes.base,
    fontStyle: 'italic',
    lineHeight: 21,
  },
  modalEffectLabel: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  modalEffect: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
    lineHeight: 21,
  },
  bioHeading: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.5,
  },
  bioText: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.base,
    lineHeight: 23,
  },
  infoIcon: {
    color: theme.colors.text60,
    fontSize: theme.fontSizes.subtitle,
  },
  infoModalContent: {
    padding: theme.spacing.xl,
    paddingBottom: theme.spacing.lg,
    gap: theme.spacing.lg,
  },
  infoSection: {
    gap: theme.spacing.xs,
  },
  infoSectionTitle: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.5,
  },
  infoSectionBody: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.base,
    lineHeight: 22,
  },
});
