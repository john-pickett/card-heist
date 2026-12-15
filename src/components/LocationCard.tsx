import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { VARIANT_NAMES } from '../data/locations';
import { TIP_HEADLINE, tipStory } from '../constants/tipStories';
import { HeistLocation, LocationStatus } from '../types/location';
import { HeistTip } from '../types/tip';
import { JobModifier } from '../types/jobModifier';
import { BANKROLL_PAYOUT_MULTIPLIER, BANKROLL_XP_BONUS } from '../constants/bankrollBalance';
import { rankTitle } from '../utils/notoriety';
import { hideoutPrice } from '../utils/crewRules';
import { isLocationReleased } from '../constants/release';
import theme from '../theme';

interface Props {
  location: HeistLocation;
  status: LocationStatus;
  canAfford: boolean;
  tip?: HeistTip | null;
  // A tip rolled for the heist after next, shown with the Planning Room's Casing Reports
  upcomingTip?: HeistTip | null;
  onPress?: () => void;
  // Where a card that needs the Hideout leads
  onOpenHideout?: () => void;
  // Shown in place of the games line (tonight's Mint job)
  jobPanel?: React.ReactNode;
  bankroll?: BankrollOption;
}

export interface BankrollOption {
  on: boolean;
  stake: number;
  // Every game's heat for this job
  heat: JobModifier[];
  onToggle: () => void;
}

const MAX_RISK = 5;

function gamesLine(location: HeistLocation): string {
  const { act1, act2, act3 } = location.variantPool;
  if (act1.length > 1 || act2.length > 1 || act3.length > 1) return 'Every job rolls three games from every location';
  return [act1[0], act2[0], act3[0]].map(v => VARIANT_NAMES[v]).join(' · ');
}

export function LocationCard({ location, status, canAfford, tip, upcomingTip, onPress, onOpenHideout, jobPanel, bankroll }: Props) {
  const accent = theme.locationAccents[location.id];
  const needsHideout = status === 'needs-hideout';
  const press = needsHideout ? onOpenHideout : status === 'open' && canAfford ? onPress : undefined;
  const heldBack = !isLocationReleased(location.id);
  const risk = '★'.repeat(location.riskStars) + '☆'.repeat(MAX_RISK - location.riskStars);

  const statusLine = heldBack
    ? 'Coming soon'
    : status === 'locked'
      ? `Unlocks at Notoriety ${location.notorietyLevel} · ${rankTitle(location.notorietyLevel)}`
      : status === 'coming-soon'
        ? 'Scouted. The crew is still planning this one.'
        : needsHideout
          ? `The Notary won't send you here without a Hideout. Yours for ${hideoutPrice().toLocaleString()} gold ›`
        : !canAfford
          ? bankroll?.on
            ? `Need ${(location.entryFee + bankroll.stake).toLocaleString()} gold for the Notary's fee and the stake`
            : `Need ${location.entryFee.toLocaleString()} gold for the Notary's fee`
          : null;

  return (
    <TouchableOpacity
      style={[styles.card, { borderLeftColor: accent }, status !== 'open' && styles.cardDim, tip && styles.cardTipped]}
      onPress={press}
      disabled={!press}
      activeOpacity={0.85}
    >
      <View style={styles.header}>
        <Text style={[styles.name, status === 'locked' && styles.textLocked]}>
          {status === 'locked' && !heldBack ? '🔒 ' : ''}{location.name}
        </Text>
        {!heldBack && <Text style={[styles.risk, { color: accent }]}>{risk}</Text>}
      </View>
      {tip && !heldBack && (
        <View style={styles.tip}>
          <Text style={styles.tipHeadline}>💼 {TIP_HEADLINE} · +{tip.bonus.toLocaleString()} GOLD</Text>
          <Text style={styles.tipBody}>{tipStory(location.id, tip.bonus)}</Text>
          <Text style={styles.tipTerms}>Paid on top of the haul if you get out. Gone after your next heist.</Text>
        </View>
      )}
      {upcomingTip && !heldBack && (
        <Text style={styles.upcoming}>
          📒 Casing report: a tip here next time, +{upcomingTip.bonus.toLocaleString()} gold if you get out. Live after your next heist.
        </Text>
      )}
      {status !== 'locked' && !heldBack && <Text style={styles.tagline}>{location.tagline}</Text>}
      {status !== 'locked' && !heldBack && (jobPanel ?? <Text style={styles.games}>{gamesLine(location)}</Text>)}

      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Payout</Text>
          <Text style={styles.statValue}>×{location.payoutMultiplier}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Notary's fee</Text>
          <Text style={styles.statValue}>
            {location.entryFee === 0 ? 'Free' : `${location.entryFee.toLocaleString()} gold`}
          </Text>
        </View>
      </View>

      {status === 'open' && bankroll && (
        <View style={[styles.bankroll, bankroll.on && styles.bankrollOn]}>
          <TouchableOpacity style={styles.bankrollToggle} onPress={bankroll.onToggle} activeOpacity={0.75}>
            <Text style={styles.bankrollBox}>{bankroll.on ? '☑' : '☐'}</Text>
            <Text style={styles.bankrollLabel}>💰 Bankroll it · stake {bankroll.stake.toLocaleString()} gold</Text>
          </TouchableOpacity>
          {bankroll.on && (
            <>
              {bankroll.heat.map(m => (
                <Text key={m.id} style={styles.bankrollHeat}>
                  🔥 {m.name} ({VARIANT_NAMES[m.variant]}): {m.effect}
                </Text>
              ))}
              <Text style={styles.bankrollTerms}>
                Get out: haul ×{BANKROLL_PAYOUT_MULTIPLIER} and +{Math.round(BANKROLL_XP_BONUS * 100)}% Notoriety. Get caught: the stake is gone.
              </Text>
            </>
          )}
        </View>
      )}

      {statusLine && <Text style={styles.statusLine}>{statusLine}</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderFaint,
    borderLeftWidth: theme.spacing.five,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  cardDim: {
    backgroundColor: theme.colors.bgOverlaySoft,
  },
  cardTipped: {
    borderColor: theme.colors.gold,
  },
  tip: {
    backgroundColor: theme.colors.bgDarkOverlay,
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  tipHeadline: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 0.5,
  },
  tipBody: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.md,
    lineHeight: 18,
    marginTop: theme.spacing.xs,
  },
  upcoming: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.s,
    fontStyle: 'italic',
  },
  tipTerms: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.sm,
    marginTop: theme.spacing.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  name: {
    flex: 1,
    color: theme.colors.gold,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.heavy,
  },
  textLocked: {
    color: theme.colors.textDim,
  },
  risk: {
    fontSize: theme.fontSizes.m,
    letterSpacing: 1,
    marginLeft: theme.spacing.sm,
  },
  tagline: {
    color: theme.colors.text78,
    fontSize: theme.fontSizes.md,
    lineHeight: 18,
    marginTop: theme.spacing.xs,
  },
  games: {
    color: theme.colors.greenPastel,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.bold,
    marginTop: theme.spacing.six,
  },
  statsRow: {
    flexDirection: 'row',
    marginTop: theme.spacing.ten,
  },
  stat: {
    marginRight: theme.spacing.xxl,
  },
  statLabel: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValue: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.heavy,
  },
  bankroll: {
    marginTop: theme.spacing.ten,
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  bankrollOn: {
    borderColor: theme.colors.orange,
    backgroundColor: theme.colors.bgDarkOverlay,
  },
  bankrollToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  bankrollBox: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.lg,
  },
  bankrollLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.heavy,
  },
  bankrollHeat: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.s,
    lineHeight: 17,
  },
  bankrollTerms: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.bold,
    marginTop: theme.spacing.xs,
  },
  statusLine: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.bold,
    marginTop: theme.spacing.sm,
  },
});
