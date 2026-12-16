import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HAUL_TIER_COINS, RECORD_COINS } from '../constants/celebrationBalance';
import { HAUL_TIER_TITLES } from '../constants/celebrationCopy';
import { useCardSound } from '../hooks/useCardSound';
import { useCelebrationCue } from '../hooks/useCelebrationCue';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { CoinOrigin, Commiseration, HaulCelebration, HaulTier, PayoutStep } from '../types/celebration';
import { countAt } from '../utils/payoutCelebration';
import theme from '../theme';
import { CoinBurst } from './CoinBurst';
import { PayoutLedgerRow } from './PayoutLedgerRow';
import { Stamp } from './Stamp';

interface Props {
  steps: PayoutStep[];
  totalGold: number;
  won: boolean;
  celebration: HaulCelebration;
  recordText: string | null;
  commiseration: Commiseration | null;
  startDelayMs?: number;
  // Turns true when the player taps past the count
  skipped: boolean;
  onDone: () => void;
  // Notes under the ledger, shown once the count is over
  children?: React.ReactNode;
}

// Where the coins start, across the panel's width
const ORIGINS: Record<HaulTier, number[]> = { nice: [0.5], big: [0.3, 0.7], legendary: [0.2, 0.5, 0.8] };

export function PayoutReveal({ steps, totalGold, won, celebration, recordText, commiseration, startDelayMs = 0, skipped, onDone, children }: Props) {
  const reduceMotion = useReduceMotion();
  const { playLootGain, playLootLoss } = useCardSound();
  const playCue = useCelebrationCue();
  const [shown, setShown] = useState({ landed: 0, gold: 0 });
  const [done, setDone] = useState(false);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const doneRef = useRef(false);

  const { tier, record } = celebration;
  const coins = tier ? HAUL_TIER_COINS[tier] : record ? RECORD_COINS : 0;

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setDone(true);
    if (tier || record) playCue(tier === 'big' || tier === 'legendary' || record === 'overall');
    onDone();
  }, [tier, record, playCue, onDone]);

  // Read through a ref so a re-render never restarts the count
  const latest = useRef({ finish, playLootGain, playLootLoss });
  latest.current = { finish, playLootGain, playLootLoss };

  useEffect(() => {
    if (skipped || reduceMotion) {
      latest.current.finish();
      return;
    }
    if (reduceMotion === null) return;
    let frame = 0;
    let startedAt: number | null = null;
    let line = -1;
    const tick = (now: number) => {
      startedAt ??= now;
      const at = countAt(steps, now - startedAt);
      if (at.index !== line && steps.length > 0) {
        line = at.index;
        const { kind, amount, result } = steps[line];
        if (amount < 0 || result === 'Caught') latest.current.playLootLoss();
        else if (amount > 0 || result) latest.current.playLootGain();
        Haptics.impactAsync(
          kind === 'left-behind' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Medium,
        ).catch(() => {});
      }
      setShown({ landed: at.index + 1, gold: at.gold });
      if (at.done) latest.current.finish();
      else frame = requestAnimationFrame(tick);
    };
    const timer = setTimeout(() => {
      frame = requestAnimationFrame(tick);
    }, startDelayMs);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [skipped, reduceMotion, steps, startDelayMs]);

  const gold = done ? totalGold : shown.gold;
  const landed = done ? steps.length : shown.landed;
  const falling = landed > 1 && steps[landed - 1].total < steps[landed - 2].total;
  const origins: CoinOrigin[] = size
    ? ORIGINS[tier ?? 'nice'].map(x => ({ x: size.width * x, y: size.height }))
    : [];

  return (
    <View
      style={styles.wrap}
      onLayout={({ nativeEvent: { layout } }) => setSize(s => s ?? { width: layout.width, height: layout.height })}
    >
      <View style={[styles.panel, done && tier === 'legendary' && styles.panelLegendary]}>
        <Text style={styles.label}>Heist payout</Text>
        <Text
          style={[styles.gold, ((done && !won) || falling) && styles.goldLost]}
          accessibilityLabel={`${totalGold} gold`}
          adjustsFontSizeToFit
          numberOfLines={1}
        >
          {gold.toLocaleString()} gold
        </Text>
        <View style={styles.ledger}>
          {steps.map((step, i) => <PayoutLedgerRow key={step.label} step={step} landed={i < landed} />)}
        </View>
        {done && commiseration && (
          <Stamp style={styles.stamps}>
            <Text style={styles.lossTitle}>{commiseration.title}</Text>
            <Text style={styles.lossLine}>{commiseration.line}</Text>
          </Stamp>
        )}
        {done && (tier || recordText) && (
          <Stamp style={styles.stamps}>
            {tier && <Text style={[styles.tier, tier === 'legendary' && styles.tierLegendary]}>{HAUL_TIER_TITLES[tier]}</Text>}
            {recordText && <Text style={styles.record}>{recordText}</Text>}
          </Stamp>
        )}
        <View style={[styles.notes, !done && styles.hidden]}>{children}</View>
      </View>
      {done && coins > 0 && size && <CoinBurst origins={origins} coins={coins} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: theme.spacing.xl,
    zIndex: 1,
  },
  panel: {
    backgroundColor: theme.colors.bgPanel,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderStrong,
    borderRadius: theme.radii.r12,
    padding: theme.spacing.lg,
    alignItems: 'center',
  },
  panelLegendary: {
    borderColor: theme.colors.gold,
  },
  label: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    marginBottom: theme.spacing.xs,
  },
  gold: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.display,
    fontWeight: theme.fontWeights.black,
    fontVariant: ['tabular-nums'],
    lineHeight: 50,
  },
  goldLost: {
    color: theme.colors.errorRed,
  },
  ledger: {
    alignSelf: 'stretch',
    marginTop: theme.spacing.sm,
  },
  lossTitle: {
    color: theme.colors.errorRed,
    fontSize: theme.fontSizes.title,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
    textAlign: 'center',
  },
  lossLine: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
  },
  stamps: {
    alignItems: 'center',
    gap: theme.spacing.six,
    marginVertical: theme.spacing.sm,
  },
  tier: {
    color: theme.colors.goldBright,
    fontSize: theme.fontSizes.title,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
    textAlign: 'center',
  },
  tierLegendary: {
    fontSize: theme.fontSizes.xxl,
  },
  record: {
    color: theme.colors.gold,
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
    borderRadius: theme.radii.r6,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1,
    paddingHorizontal: theme.spacing.ten,
    paddingVertical: theme.spacing.xs,
    textAlign: 'center',
    transform: [{ rotate: '-3deg' }],
  },
  notes: {
    alignItems: 'center',
  },
  hidden: {
    opacity: 0,
  },
});
