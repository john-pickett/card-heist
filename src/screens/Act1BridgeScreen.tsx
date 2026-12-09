import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { HeatNotice } from '../components/HeatNotice';
import { JobModifierId } from '../types/jobModifier';
import theme from '../theme';
import { SneakInSolutionModal } from '../components/SneakInSolutionModal';
import { CrewBonusesPanel } from '../components/CrewBonusesPanel';
import { useSneakInStore } from '../store/sneakInStore';
import { CrewMemberId } from '../types/crew';
import { ActVariants } from '../types/location';
import { VARIANT_NAMES } from '../data/locations';
import { ACT1_ARRIVAL, ACT2_PREVIEW, ACT3_PREVIEW } from '../constants/actCopy';
import { SHOWROOM_BONUS_TIERS } from '../constants/jewelryBalance';
import { DISGUISE_BONUS_TIERS, DISGUISE_PASS_SCORE } from '../constants/casinoBalance';
import { ACT1_BONUS_TIERS } from '../utils/heistPayout';
import { TRIPWIRES_BONUS_TIERS, TRIPWIRES_EXCELLENT_SCORE } from '../constants/museumBalance';
import { SENSOR_SLOTS } from '../utils/tripwiresRules';

type TimingGrade = 'excellent' | 'superb' | 'great' | 'solid' | 'notbad' | 'timeout';
type TimingRating = { grade: TimingGrade; label: string; bonus: number };

function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const t = Math.floor((ms % 1000) / 100);
  return `${m}:${String(s).padStart(2, '0')}.${t}`;
}

const GRADES: { grade: TimingGrade; label: string }[] = [
  { grade: 'excellent', label: 'Excellent' },
  { grade: 'superb', label: 'Superb' },
  { grade: 'great', label: 'Great' },
  { grade: 'solid', label: 'Solid' },
  { grade: 'notbad', label: 'Not Bad' },
];

function getTimingRating(elapsedMs: number, failed: boolean, tripped: boolean, tiers: { maxSec: number; bonus: number }[]): TimingRating {
  if (tripped) return { grade: 'timeout', label: 'Alarm Tripped', bonus: 0 };
  if (failed) return { grade: 'timeout', label: 'Time Ran Out', bonus: 0 };
  const s = Math.floor(elapsedMs / 1000);
  const idx = Math.max(0, tiers.findIndex(t => s <= t.maxSec));
  return { ...GRADES[Math.min(idx, GRADES.length - 1)], bonus: tiers[idx].bonus };
}

// The Disguise is graded by points over the pass line, not by time
function getDisguiseRating(score: number, timedOut: boolean, passScore: number): TimingRating {
  if (timedOut) return { grade: 'timeout', label: 'Time Ran Out', bonus: 0 };
  if (score < passScore) return { grade: 'timeout', label: 'Spotted', bonus: 0 };
  const idx = Math.max(0, DISGUISE_BONUS_TIERS.findIndex(t => score - passScore >= t.minOver));
  return { ...GRADES[Math.min(idx, GRADES.length - 1)], bonus: DISGUISE_BONUS_TIERS[idx].bonus };
}

// Tripwires is graded by entry score; a timeout still pays for the sensors cut
function getTripwiresRating(score: number, spotted: boolean): TimingRating {
  if (spotted) return { grade: 'timeout', label: 'Spotted', bonus: 0 };
  const idx = Math.max(0, TRIPWIRES_BONUS_TIERS.findIndex(t => score >= t.minScore));
  const excellentIdx = TRIPWIRES_BONUS_TIERS.findIndex(t => t.minScore === TRIPWIRES_EXCELLENT_SCORE);
  const grade = GRADES[Math.min(Math.max(0, idx - excellentIdx), GRADES.length - 1)];
  return { ...grade, bonus: TRIPWIRES_BONUS_TIERS[idx].bonus };
}

const GRADE_COLORS: Record<TimingGrade, string> = {
  excellent: theme.colors.goldBright,
  superb:    theme.colors.gold,
  great:     theme.colors.greenPastel,
  solid:     theme.colors.greenSoft,
  notbad:    theme.colors.textSoft,
  timeout:   theme.colors.errorRed,
};

interface Props {
  elapsedMs: number | null;
  timedOut: boolean;
  tripped?: boolean;
  disguiseScore?: number | null;
  disguisePassScore?: number;
  tripwires?: { score: number; sensors: number; spotted: boolean } | null;
  variants: ActVariants;
  baseBonus: number;
  timingBonus: number;
  bonusCutApplied: boolean;
  ticoApplied: boolean;
  goldWatchApplied?: boolean;
  crewIds: CrewMemberId[];
  cumulativeGold: number;
  // The Mint's rate for this act's game; absent elsewhere
  mintRate?: number;
  modifiers?: JobModifierId[];
  onContinue: () => void;
}

export function Act1BridgeScreen({ elapsedMs, timedOut, tripped = false, disguiseScore = null, disguisePassScore = DISGUISE_PASS_SCORE, tripwires = null, variants, baseBonus, timingBonus, bonusCutApplied, ticoApplied, goldWatchApplied = false, crewIds, cumulativeGold, mintRate, modifiers, onContinue }: Props) {
  const tiers = variants.act1 === 'showroom' ? SHOWROOM_BONUS_TIERS : ACT1_BONUS_TIERS;
  const rating =
    tripwires !== null
      ? getTripwiresRating(tripwires.score, tripwires.spotted)
      : disguiseScore !== null
      ? getDisguiseRating(disguiseScore, timedOut, disguisePassScore)
      : getTimingRating(elapsedMs ?? 0, timedOut || tripped, tripped, tiers);
  const sneakInSolution = useSneakInStore(s => s.solution);
  const solution = variants.act1 === 'sneak-in' ? sneakInSolution : null;
  const areas = useSneakInStore(s => s.areas);
  const [showSolutionModal, setShowSolutionModal] = useState(false);

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.heading}>ACT 1 COMPLETE</Text>
        <Text style={styles.subheading}>{VARIANT_NAMES[variants.act1].toUpperCase()}</Text>

        {/* Performance summary */}
        <View style={styles.perfBlock}>
          {tripwires !== null ? (
            <>
              <Text style={styles.perfTimeLabel}>
                {`ENTRY SCORE · ${tripwires.sensors}/${SENSOR_SLOTS.length} SENSORS CUT${timedOut ? " · TIME'S UP" : ''}`}
              </Text>
              <Text style={styles.perfTimeValue}>{tripwires.score}</Text>
            </>
          ) : disguiseScore !== null ? (
            <>
              <Text style={styles.perfTimeLabel}>{timedOut ? "TIME'S UP" : `DISGUISE SCORE · ${disguisePassScore} TO PASS`}</Text>
              <Text style={styles.perfTimeValue}>{timedOut ? '—' : disguiseScore}</Text>
            </>
          ) : (
            <>
              <Text style={styles.perfTimeLabel}>{tripped ? 'ALARM TRIPPED' : timedOut ? "TIME'S UP" : 'YOUR TIME'}</Text>
              <Text style={styles.perfTimeValue}>
                {timedOut || tripped ? '—' : formatTime(elapsedMs ?? 0)}
              </Text>
            </>
          )}
          <Text style={[styles.perfGrade, { color: GRADE_COLORS[rating.grade] }]}>
            {rating.label}
          </Text>
          {(bonusCutApplied || ticoApplied) ? (
            <View style={styles.bonusCutBreakdown}>
              <View style={styles.bonusCutRow}>
                <Text style={styles.bonusCutLabel}>{goldWatchApplied ? '⌚ Gold Watch (slowest tier)' : 'Base bonus'}</Text>
                <Text style={styles.bonusCutValue}>+{baseBonus} gold</Text>
              </View>
              {bonusCutApplied && (
                <View style={styles.bonusCutRow}>
                  <Text style={styles.bonusCutLabel}>💰 Bonus Cut</Text>
                  <Text style={styles.bonusCutMultiplier}>×2</Text>
                </View>
              )}
              {ticoApplied && (
                <View style={styles.bonusCutRow}>
                  <Text style={styles.bonusCutLabel}>🎯 Two-Tap Tico</Text>
                  <Text style={styles.bonusCutMultiplier}>×1.5</Text>
                </View>
              )}
              <View style={[styles.bonusCutRow, styles.bonusCutTotalRow]}>
                <Text style={styles.bonusCutTotalLabel}>Total bonus</Text>
                <Text style={styles.bonusCutTotal}>+{timingBonus} gold</Text>
              </View>
            </View>
          ) : (
            <Text style={styles.perfBonus}>
              {timingBonus > 0 ? `+${timingBonus} gold bonus` : 'No gold bonus'}
            </Text>
          )}
        </View>

        <CrewBonusesPanel crewIds={crewIds} />

        <View style={styles.storyBox}>
          <Text style={styles.storyTitle}>{ACT1_ARRIVAL[variants.act1]}</Text>
          <Text style={styles.storyText}>
            The outer security is down and the crew is moving deeper. You have banked{' '}
            <Text style={styles.storyGold}>{cumulativeGold} gold</Text> so far, and every decision
            from here carries more risk and bigger rewards.
          </Text>
        </View>

        <View style={styles.panel}>
          {mintRate !== undefined && (
            <View style={styles.row}>
              <Text style={styles.label}>Mint rate</Text>
              <Text style={styles.label}>×{mintRate}</Text>
            </View>
          )}
          <View style={styles.row}>
            <Text style={styles.label}>Run gold so far</Text>
            <Text style={styles.bonus}>{cumulativeGold} gold</Text>
          </View>
        </View>

        <View style={styles.expectBox}>
          <Text style={styles.expectTitle}>What comes next</Text>
          <Text style={styles.expectText}>{ACT2_PREVIEW[variants.act2]}</Text>
          <Text style={styles.expectText}>{ACT3_PREVIEW[variants.act3]}</Text>
          <HeatNotice modifiers={modifiers} variants={[variants.act2, variants.act3]} />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {solution && (
          <TouchableOpacity style={styles.reviewBtn} onPress={() => setShowSolutionModal(true)}>
            <Text style={styles.reviewBtnText}>Review Solution</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.continueBtn} onPress={onContinue}>
          <Text style={styles.continueBtnText}>Continue to Act 2 →</Text>
        </TouchableOpacity>
      </View>

      {solution && (
        <SneakInSolutionModal
          visible={showSolutionModal}
          onClose={() => setShowSolutionModal(false)}
          solution={solution}
          areas={areas}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bgPrimary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    alignItems: 'center',
    paddingTop: theme.spacing.sixty,
    paddingHorizontal: theme.spacing.xxl,
    paddingBottom: theme.spacing.xxl,
  },
  footer: {
    paddingHorizontal: theme.spacing.xxl,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
    backgroundColor: theme.colors.bgPrimary,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderSubtle,
  },
  heading: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.h1,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
    marginBottom: theme.spacing.six,
  },
  subheading: {
    color: theme.colors.text50,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 2,
    marginBottom: theme.spacing.fourteen,
  },
  perfBlock: {
    alignItems: 'center',
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.xl,
    paddingVertical: theme.spacing.eighteen,
    paddingHorizontal: theme.spacing.xxxl,
    width: '100%',
    marginBottom: theme.spacing.fourteen,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderFaint,
    gap: theme.spacing.xs,
  },
  perfTimeLabel: {
    color: theme.colors.textDim,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  perfTimeValue: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.display,
    fontWeight: theme.fontWeights.black,
    fontVariant: ['tabular-nums'],
    lineHeight: 52,
  },
  perfGrade: {
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1,
  },
  perfBonus: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.medium,
  },
  bonusCutBreakdown: {
    width: '100%',
    marginTop: theme.spacing.xs,
    gap: theme.spacing.xs,
  },
  bonusCutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bonusCutTotalRow: {
    borderTopWidth: theme.borderWidths.thin,
    borderTopColor: theme.colors.borderFaint,
    paddingTop: theme.spacing.xs,
    marginTop: theme.spacing.two,
  },
  bonusCutLabel: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.medium,
  },
  bonusCutValue: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.medium,
  },
  bonusCutMultiplier: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.black,
  },
  bonusCutTotalLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.heavy,
  },
  bonusCutTotal: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.title,
    fontWeight: theme.fontWeights.black,
  },
  storyBox: {
    width: '100%',
    backgroundColor: theme.colors.bgStory,
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.fourteen,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderLight,
    marginBottom: theme.spacing.fourteen,
  },
  storyTitle: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.heavy,
    marginBottom: theme.spacing.xs,
  },
  storyText: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.md,
    lineHeight: 19,
  },
  storyGold: {
    color: theme.colors.gold,
    fontWeight: theme.fontWeights.black,
  },
  panel: {
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.xl,
    padding: theme.spacing.xl,
    width: '100%',
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderFaint,
    gap: theme.spacing.fourteen,
    marginBottom: theme.spacing.fourteen,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
  },
  bonus: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.title,
    fontWeight: theme.fontWeights.black,
  },
  expectBox: {
    width: '100%',
    backgroundColor: theme.colors.bgOverlaySoft,
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.fourteen,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderFaint,
    gap: theme.spacing.sm,
  },
  expectTitle: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.heavy,
  },
  expectText: {
    color: theme.colors.text76,
    fontSize: theme.fontSizes.md,
    lineHeight: 18,
  },
  reviewBtn: {
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.lg,
    alignItems: 'center',
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderStrong,
    marginBottom: theme.spacing.sm,
  },
  reviewBtnText: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 0.5,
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
