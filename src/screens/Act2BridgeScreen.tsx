import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Act2Record, Act2VaultResult } from '../types/history';
import { CrewMemberId } from '../types/crew';
import { CrewBonusesPanel } from '../components/CrewBonusesPanel';
import { BISHOP_MULTIPLIER, exactMultiplier, SIGNET_MULTIPLIER } from '../utils/vaultRules';
import { POKER_HAND_LABELS } from '../utils/pokerHands';
import { DEADLOCK_PAYS_AS, JEWEL_BISHOP_MULTIPLIER } from '../constants/jewelryBalance';
import { TUMBLER_BISHOP_MULTIPLIER } from '../constants/casinoBalance';
import { COMBINATION_BISHOP_MULTIPLIER } from '../constants/museumBalance';
import { ACT2_DEPARTURE } from '../constants/actCopy';
import { VARIANT_NAMES } from '../data/locations';
import { HeatNotice } from '../components/HeatNotice';
import { JobModifierId } from '../types/jobModifier';
import { Act3VariantId } from '../types/location';
import { MintRates } from '../utils/heistPayout';
import theme from '../theme';

interface Props {
  act1Gold: number;
  act2Gold: number;
  cumulativeGold: number;
  vaultResults: Act2VaultResult[];
  act2Record: Act2Record | null;
  crewIds: CrewMemberId[];
  // The Mint's rates for tonight's games; act gold here is already at these rates
  mintRates?: MintRates | null;
  modifiers?: JobModifierId[];
  act3Variant?: Act3VariantId;
  onContinue: () => void;
}

export function Act2BridgeScreen({
  act1Gold,
  act2Gold,
  cumulativeGold,
  vaultResults,
  act2Record,
  crewIds,
  mintRates = null,
  modifiers,
  act3Variant,
  onContinue,
}: Props) {
  const vaultRecord = act2Record?.variant === 'crack-the-vaults' ? act2Record : null;
  const casesRecord = act2Record?.variant === 'jewel-cases' ? act2Record : null;
  const safesRecord = act2Record?.variant === 'tumblers' ? act2Record : null;
  const combinationRecord = act2Record?.variant === 'combination' ? act2Record : null;
  const anyBuffActive =
    vaultRecord?.allInActive || vaultRecord?.offshoreAccountActive || vaultRecord?.fuzzyMathActive || casesRecord?.pasteSwapActive || casesRecord?.secondDrawActive || combinationRecord?.codeBookActive;

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.heading}>ACT 2 COMPLETE</Text>
        <Text style={styles.subheading}>{VARIANT_NAMES[act2Record?.variant ?? 'crack-the-vaults'].toUpperCase()}</Text>

        {/* Per-vault breakdown */}
        {casesRecord && (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>CASE RESULTS</Text>
            {casesRecord.cases.map((c, i) => (
              <View key={i} style={styles.vaultRow}>
                <View style={styles.vaultRowLeft}>
                  <Text style={styles.vaultRowLabel}>Case {i + 1}</Text>
                  <Text style={styles.vaultRowSub}>
                    {POKER_HAND_LABELS[c.hand]}
                    {c.nearMissPaid ? ` · Deadlock pays ${POKER_HAND_LABELS[DEADLOCK_PAYS_AS]}` : ''}
                  </Text>
                </View>
                <View style={styles.vaultRowRight}>
                  {c.bishopApplied && (
                    <View style={[styles.resultBadge, styles.resultBadgeBishop]}>
                      <Text style={styles.resultBadgeTextBishop}>BISHOP ×{JEWEL_BISHOP_MULTIPLIER}</Text>
                    </View>
                  )}
                  <Text style={[styles.vaultGold, c.hand !== 'nothing' && styles.vaultGoldExact]}>+{c.gold}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {combinationRecord && (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>VAULT RESULTS</Text>
            {combinationRecord.vaults.map((vault, i) => (
              <View key={i} style={styles.vaultRow}>
                <View style={styles.vaultRowLeft}>
                  <Text style={styles.vaultRowLabel}>{vault.name}</Text>
                  <Text style={styles.vaultRowSub}>
                    {vault.cracked ? `${vault.guesses} ${vault.guesses === 1 ? 'guess' : 'guesses'} · par ${vault.par}` : 'Still locked'}
                  </Text>
                </View>
                <View style={styles.vaultRowRight}>
                  {vault.bishopApplied ? (
                    <View style={[styles.resultBadge, styles.resultBadgeBishop]}>
                      <Text style={styles.resultBadgeTextBishop}>BISHOP ×{COMBINATION_BISHOP_MULTIPLIER}</Text>
                    </View>
                  ) : vault.withinPar ? (
                    <View style={[styles.resultBadge, styles.resultBadgeExact]}>
                      <Text style={styles.resultBadgeTextExact}>WITHIN PAR</Text>
                    </View>
                  ) : vault.cracked ? (
                    <View style={[styles.resultBadge, styles.resultBadgeUnder]}>
                      <Text style={styles.resultBadgeTextUnder}>CRACKED</Text>
                    </View>
                  ) : (
                    <View style={[styles.resultBadge, styles.resultBadgeBust]}>
                      <Text style={styles.resultBadgeTextBust}>LOCKED</Text>
                    </View>
                  )}
                  <Text style={[styles.vaultGold, vault.withinPar && styles.vaultGoldExact, !vault.cracked && styles.vaultGoldBust]}>
                    {vault.gold > 0 ? `+${vault.gold}` : '0'}
                  </Text>
                </View>
              </View>
            ))}
            {combinationRecord.poolLeft > 0 && (
              <Text style={styles.vaultRowSub}>{combinationRecord.poolLeft} guesses left unused</Text>
            )}
          </View>
        )}

        {safesRecord && (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>SAFE RESULTS</Text>
            {safesRecord.safes.map((safe, i) => (
              <View key={i} style={styles.vaultRow}>
                <View style={styles.vaultRowLeft}>
                  <Text style={styles.vaultRowLabel}>{safe.name}</Text>
                  <Text style={styles.vaultRowSub}>
                    {safe.clicks} / {safe.depth} tumblers
                  </Text>
                </View>
                <View style={styles.vaultRowRight}>
                  {safe.status === 'cracked' && !safe.bishopApplied && (
                    <View style={[styles.resultBadge, styles.resultBadgeExact]}>
                      <Text style={styles.resultBadgeTextExact}>CRACKED</Text>
                    </View>
                  )}
                  {safe.bishopApplied && (
                    <View style={[styles.resultBadge, styles.resultBadgeBishop]}>
                      <Text style={styles.resultBadgeTextBishop}>BISHOP ×{TUMBLER_BISHOP_MULTIPLIER}</Text>
                    </View>
                  )}
                  {safe.status === 'banked' && (
                    <View style={[styles.resultBadge, styles.resultBadgeUnder]}>
                      <Text style={styles.resultBadgeTextUnder}>BANKED</Text>
                    </View>
                  )}
                  {safe.status === 'jammed' && (
                    <View style={[styles.resultBadge, styles.resultBadgeBust]}>
                      <Text style={styles.resultBadgeTextBust}>JAMMED</Text>
                    </View>
                  )}
                  <Text
                    style={[
                      styles.vaultGold,
                      safe.status === 'cracked' && styles.vaultGoldExact,
                      safe.status === 'jammed' && styles.vaultGoldBust,
                    ]}
                  >
                    {safe.gold > 0 ? `+${safe.gold}` : '0'}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {vaultRecord && vaultResults.length > 0 && (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>VAULT RESULTS</Text>
            {vaultResults.map((vr) => (
              <View key={vr.id} style={styles.vaultRow}>
                <View style={styles.vaultRowLeft}>
                  <Text style={styles.vaultRowLabel}>Vault {vr.id}</Text>
                  <Text style={styles.vaultRowSub}>
                    {vr.sum} / {vr.target}
                  </Text>
                </View>
                <View style={styles.vaultRowRight}>
                  {vr.result === 'exact' && !vr.bishopApplied && (
                    <View style={[styles.resultBadge, styles.resultBadgeExact]}>
                      <Text style={styles.resultBadgeTextExact}>EXACT ×{exactMultiplier(!!vaultRecord.deadlockActive)}</Text>
                    </View>
                  )}
                  {vr.bishopApplied && (
                    <View style={[styles.resultBadge, styles.resultBadgeBishop]}>
                      <Text style={styles.resultBadgeTextBishop}>BISHOP ×{BISHOP_MULTIPLIER}</Text>
                    </View>
                  )}
                  {vr.result === 'busted' && (
                    <View style={[styles.resultBadge, styles.resultBadgeBust]}>
                      <Text style={styles.resultBadgeTextBust}>BUST</Text>
                    </View>
                  )}
                  {vr.signetApplied && (
                    <View style={[styles.resultBadge, styles.resultBadgeBishop]}>
                      <Text style={styles.resultBadgeTextBishop}>SIGNET ×{SIGNET_MULTIPLIER}</Text>
                    </View>
                  )}
                  {vr.result === 'under' && !vr.signetApplied && (
                    <View style={[styles.resultBadge, styles.resultBadgeUnder]}>
                      <Text style={styles.resultBadgeTextUnder}>STOOD</Text>
                    </View>
                  )}
                  <Text
                    style={[
                      styles.vaultGold,
                      vr.result === 'exact' && styles.vaultGoldExact,
                      vr.result === 'busted' && styles.vaultGoldBust,
                    ]}
                  >
                    {vr.gold > 0 ? `+${vr.gold}` : '0'}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <CrewBonusesPanel crewIds={crewIds} />

        <View style={styles.storyBox}>
          <Text style={styles.storyTitle}>{ACT2_DEPARTURE[act2Record?.variant ?? 'crack-the-vaults']}</Text>
          <Text style={styles.storyText}>
            Cash is in hand and alarms are waking up the city. You are carrying{' '}
            <Text style={styles.storyGold}>{cumulativeGold} gold</Text> into the final stretch.
            One clean getaway keeps the haul. One mistake leaves it behind.
          </Text>
        </View>

        {/* Active buffs panel */}
        {anyBuffActive && (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>BUFFS ACTIVE</Text>
            {combinationRecord?.codeBookActive && (
              <View style={styles.buffRow}>
                <Text style={styles.buffIcon}>📖</Text>
                <Text style={styles.buffLabel}>Code Book</Text>
                <Text style={styles.buffDesc}>Clues showed higher or lower</Text>
              </View>
            )}
            {casesRecord?.secondDrawActive && (
              <View style={styles.buffRow}>
                <Text style={styles.buffIcon}>🔁</Text>
                <Text style={styles.buffLabel}>Second Draw</Text>
                <Text style={styles.buffDesc}>Two draws per case</Text>
              </View>
            )}
            {casesRecord?.pasteSwapActive && (
              <View style={styles.buffRow}>
                <Text style={styles.buffIcon}>💎</Text>
                <Text style={styles.buffLabel}>Paste Swap</Text>
                <Text style={styles.buffDesc}>Deuces were wild</Text>
              </View>
            )}
            {vaultRecord?.allInActive && (
              <View style={styles.buffRow}>
                <Text style={styles.buffIcon}>🃏</Text>
                <Text style={styles.buffLabel}>All In</Text>
                <Text style={styles.buffDesc}>Double target for each vault</Text>
              </View>
            )}
            {vaultRecord?.offshoreAccountActive && (
              <View style={styles.buffRow}>
                <Text style={styles.buffIcon}>🏦</Text>
                <Text style={styles.buffLabel}>Offshore Account</Text>
                <Text style={styles.buffDesc}>Unlock a new vault</Text>
              </View>
            )}
            {vaultRecord?.fuzzyMathActive && (
              <View style={styles.buffRow}>
                <Text style={styles.buffIcon}>🧮</Text>
                <Text style={styles.buffLabel}>Fuzzy Math</Text>
                <Text style={styles.buffDesc}>Up to 3 over still counts as exact</Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.panel}>
          <View style={styles.row}>
            <Text style={styles.label}>Act 1 gold{mintRates ? ` (Mint ×${mintRates.act1})` : ''}</Text>
            <Text style={styles.value}>{act1Gold}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Act 2 gold{mintRates ? ` (Mint ×${mintRates.act2})` : ''}</Text>
            <Text style={styles.value}>{act2Gold}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.row}>
            <Text style={styles.label}>Run total so far</Text>
            <Text style={styles.bonus}>{cumulativeGold} gold</Text>
          </View>
        </View>

        <View style={styles.expectBox}>
          <Text style={styles.expectTitle}>What comes next</Text>
          <Text style={styles.expectText}>
            Act 3 is all escape. Your total gold becomes your stake, and your route decisions
            determine whether you keep the full payout or lose part of the take.
          </Text>
          {act3Variant && <HeatNotice modifiers={modifiers} variants={[act3Variant]} />}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.continueBtn} onPress={onContinue}>
          <Text style={styles.continueBtnText}>Continue to Act 3 →</Text>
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
  panelTitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  vaultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  vaultRowLeft: {
    gap: theme.spacing.two,
  },
  vaultRowLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.heavy,
  },
  vaultRowSub: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
    fontVariant: ['tabular-nums'],
  },
  vaultRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  resultBadge: {
    borderRadius: theme.radii.r5,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.two,
  },
  resultBadgeExact: {
    backgroundColor: 'rgba(244,208,63,0.15)',
    borderWidth: 1,
    borderColor: theme.colors.gold,
  },
  resultBadgeBust: {
    backgroundColor: 'rgba(231,76,60,0.15)',
    borderWidth: 1,
    borderColor: theme.colors.errorRed,
  },
  resultBadgeUnder: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: theme.colors.borderFaint,
  },
  resultBadgeTextExact: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.5,
  },
  resultBadgeTextBust: {
    color: theme.colors.errorRed,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.5,
  },
  resultBadgeTextUnder: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 0.5,
  },
  resultBadgeBishop: {
    backgroundColor: 'rgba(160,100,220,0.15)',
    borderWidth: 1,
    borderColor: '#a064dc',
  },
  resultBadgeTextBishop: {
    color: '#a064dc',
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 0.5,
  },
  vaultGold: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.title,
    fontWeight: theme.fontWeights.black,
    fontVariant: ['tabular-nums'],
    minWidth: 40,
    textAlign: 'right',
  },
  vaultGoldExact: {
    color: theme.colors.gold,
  },
  vaultGoldBust: {
    color: theme.colors.textDisabled,
  },
  buffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  buffIcon: {
    fontSize: theme.fontSizes.basePlus,
  },
  buffLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.heavy,
    flex: 1,
  },
  buffDesc: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.borderFaint,
    marginVertical: theme.spacing.two,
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
  value: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.title,
    fontWeight: theme.fontWeights.black,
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
  },
  expectTitle: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.heavy,
    marginBottom: theme.spacing.sm,
  },
  expectText: {
    color: theme.colors.text76,
    fontSize: theme.fontSizes.md,
    lineHeight: 18,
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
