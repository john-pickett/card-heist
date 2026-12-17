import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ObolCount } from '../components/ObolCount';
import { RESULT_TEXT } from '../components/ObolStoreModal';
import { RESCUE_PACK } from '../data/obolPacks';
import { useAccount } from '../lib/account';
import { buyPack, usePrices } from '../lib/purchases';
import { SecondChanceOptions } from '../types/secondChance';
import { BUYOUT_OBOL_COST, RETRY_OBOL_COST } from '../utils/secondChance';
import theme from '../theme';

interface Props {
  // What paying the ferryman brings home, tip gold included
  walkOutGold: number;
  takeFallGold: number;
  takeFallRateLabel: string;
  obolBalance: number;
  options: SecondChanceOptions;
  onRetry: () => void;
  onBuyout: () => void;
  onTakeFall: () => void;
  // The haul is big enough to sell the fare on the ferryman himself
  pitchRescue: boolean;
  // Set when this build can sell Obols
  onGetObols?: () => void;
}

const obolsShort = (n: number) => `Need ${n} more ${n === 1 ? 'Obol' : 'Obols'}`;

export function SecondChanceScreen({
  walkOutGold,
  takeFallGold,
  takeFallRateLabel,
  obolBalance,
  options,
  onRetry,
  onBuyout,
  onTakeFall,
  pitchRescue,
  onGetObols,
}: Props) {
  const { prices } = usePrices();
  const account = useAccount();
  const [buying, setBuying] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const price = prices[RESCUE_PACK.productId];
  const sellFare = pitchRescue && !options.canBuyout && !!price;
  const ferrymanLit = options.canBuyout || sellFare;

  const buyFare = async () => {
    if (buying) return;
    setBuying(true);
    setMessage(null);
    const result = await buyPack(RESCUE_PACK, 'ferryman');
    setBuying(false);
    setMessage(result === 'bought' ? 'Your Obols are here. The ferryman is waiting.' : RESULT_TEXT[result]);
  };

  return (
    <View style={styles.screen}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>CAUGHT.</Text>
        <Text style={styles.subtitle}>
          {options.retryOffered
            ? 'The cuffs are on. Somebody owes you a favor.'
            : 'Caught again. The ferryman is still taking fares.'}
        </Text>

        <View style={styles.haulPanel}>
          <Text style={styles.haulLabel}>Haul at stake</Text>
          <Text style={styles.haulAmount}>{walkOutGold.toLocaleString()} gold</Text>
        </View>

        {options.retryOffered && (
          <TouchableOpacity
            style={[styles.option, !options.canRetry && styles.optionDisabled]}
            onPress={onRetry}
            disabled={!options.canRetry || buying}
            activeOpacity={0.85}
          >
            <ObolCount count={RETRY_OBOL_COST} />
            <View style={styles.optionBody}>
              <Text style={[styles.optionTitle, !options.canRetry && styles.textDisabled]}>Slip the cuffs</Text>
              <Text style={styles.optionDesc}>Run the escape again. Your loot from Acts 1 and 2 stays in the bag.</Text>
              {!options.canRetry && <Text style={styles.optionWarning}>{obolsShort(RETRY_OBOL_COST - obolBalance)}</Text>}
            </View>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.option, !ferrymanLit && styles.optionDisabled]}
          onPress={sellFare ? buyFare : onBuyout}
          disabled={!ferrymanLit || buying}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={sellFare
            ? `Pay the ferryman: ${BUYOUT_OBOL_COST} Obols. Buy ${RESCUE_PACK.obols} Obols for ${price}`
            : `Pay the ferryman: ${BUYOUT_OBOL_COST} Obols. Walk out with ${walkOutGold.toLocaleString()} gold`}
        >
          <ObolCount count={BUYOUT_OBOL_COST} />
          <View style={styles.optionBody}>
            <Text style={[styles.optionTitle, !ferrymanLit && styles.textDisabled]}>Pay the ferryman</Text>
            <Text style={styles.optionDesc}>Walk out with all {walkOutGold.toLocaleString()} gold.</Text>
            {sellFare && (
              <View style={styles.fare}>
                <Text style={styles.fareText}>{buying ? '…' : `Get ${RESCUE_PACK.obols} Obols · ${price}`}</Text>
              </View>
            )}
            {!ferrymanLit && (
              <Text style={styles.optionWarning}>{obolsShort(BUYOUT_OBOL_COST - obolBalance)}</Text>
            )}
          </View>
        </TouchableOpacity>

        {message && <Text style={styles.message}>{message}</Text>}
        {sellFare && !account && (
          <Text style={styles.backupNote}>Obols are kept with your save. Sign in from Settings to back them up.</Text>
        )}

        <TouchableOpacity style={[styles.option, styles.optionPlain]} onPress={onTakeFall} disabled={buying} activeOpacity={0.85}>
          <View style={styles.optionBody}>
            <Text style={styles.optionTitle}>Take the fall</Text>
            <Text style={styles.optionDesc}>Keep {takeFallGold.toLocaleString()} gold ({takeFallRateLabel}).</Text>
            {walkOutGold > takeFallGold && (
              <Text style={styles.optionLoss}>Lose {(walkOutGold - takeFallGold).toLocaleString()} gold</Text>
            )}
          </View>
        </TouchableOpacity>
      </ScrollView>

      <View style={styles.footer}>
        <Text style={styles.balanceLabel}>Your Obols</Text>
        <ObolCount count={obolBalance} />
        {onGetObols && (
          <TouchableOpacity style={styles.getObols} onPress={onGetObols} disabled={buying} activeOpacity={0.85}>
            <Text style={styles.getObolsText}>Get Obols</Text>
          </TouchableOpacity>
        )}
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
    paddingTop: theme.spacing.forty,
    paddingBottom: theme.spacing.xxl,
    paddingHorizontal: theme.spacing.xxl,
    alignItems: 'center',
  },
  title: {
    color: theme.colors.errorRed,
    fontSize: theme.fontSizes.hero,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 3,
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.base,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.xl,
  },
  haulPanel: {
    width: '100%',
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.r12,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderStrong,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
  },
  haulLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
  },
  haulAmount: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.black,
  },
  option: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.medium,
    borderColor: theme.colors.goldDim,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  optionDisabled: {
    backgroundColor: theme.colors.bgOverlaySoft,
    borderColor: theme.colors.borderSubtle,
  },
  optionPlain: {
    backgroundColor: theme.colors.bgOverlaySoft,
    borderColor: theme.colors.borderLight,
  },
  optionBody: {
    flex: 1,
    marginLeft: theme.spacing.md,
  },
  optionTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.heavy,
  },
  optionDesc: {
    color: theme.colors.text78,
    fontSize: theme.fontSizes.md,
    lineHeight: 18,
    marginTop: theme.spacing.two,
  },
  optionWarning: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    marginTop: theme.spacing.xs,
  },
  optionLoss: {
    color: theme.colors.errorRed,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
    marginTop: theme.spacing.xs,
  },
  fare: {
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.gold,
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.fourteen,
    marginTop: theme.spacing.sm,
  },
  fareText: {
    color: theme.colors.cardText,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.black,
  },
  message: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
    textAlign: 'center',
    marginBottom: theme.spacing.md,
  },
  backupNote: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
    marginBottom: theme.spacing.md,
  },
  textDisabled: {
    color: theme.colors.textDisabled,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: theme.spacing.lg,
    borderTopWidth: theme.borderWidths.thin,
    borderTopColor: theme.colors.borderSubtle,
  },
  getObols: {
    marginLeft: theme.spacing.lg,
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.goldDim,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.fourteen,
  },
  getObolsText: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.heavy,
  },
  balanceLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.bold,
    marginRight: theme.spacing.sm,
  },
});
