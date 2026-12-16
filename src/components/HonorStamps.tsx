import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HONOR_LEAD_MS, HONOR_STEP_MS, PERFECT_HEIST_COINS } from '../constants/celebrationBalance';
import { PERFECT_HEIST } from '../constants/celebrationCopy';
import { VARIANT_NAMES } from '../data/locations';
import { useCardSound } from '../hooks/useCardSound';
import { useCelebrationCue } from '../hooks/useCelebrationCue';
import { HeistHonors } from '../types/celebration';
import theme from '../theme';
import { CoinBurst } from './CoinBurst';
import { Stamp } from './Stamp';

interface Props {
  honors: HeistHonors;
}

// What the crew did perfectly, stamped in one at a time; mount it once the payout has landed
export function HonorStamps({ honors: { acts, perfectHeist } }: Props) {
  const { playLootGain } = useCardSound();
  const playCue = useCelebrationCue();
  const [burst, setBurst] = useState(false);
  const [width, setWidth] = useState(0);

  if (acts.length === 0) return null;
  return (
    <View style={styles.wrap} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      {acts.map((honor, i) => (
        <Stamp key={honor.variant} delayMs={HONOR_LEAD_MS + i * HONOR_STEP_MS} onLand={playLootGain}>
          <View style={[styles.honor, i % 2 === 0 ? styles.tiltLeft : styles.tiltRight]}>
            <Text style={styles.kicker}>{VARIANT_NAMES[honor.variant].toUpperCase()}</Text>
            <Text style={styles.title}>{honor.title}</Text>
            <Text style={styles.detail}>{honor.detail}</Text>
          </View>
        </Stamp>
      ))}
      {perfectHeist && (
        <Stamp
          delayMs={HONOR_LEAD_MS + acts.length * HONOR_STEP_MS}
          onLand={() => {
            playCue();
            setBurst(true);
          }}
        >
          <View style={styles.perfect}>
            <Text style={styles.perfectTitle} adjustsFontSizeToFit numberOfLines={1}>{PERFECT_HEIST.title}</Text>
            <Text style={styles.perfectDetail}>{PERFECT_HEIST.detail}</Text>
          </View>
        </Stamp>
      )}
      {burst && (
        <CoinBurst origins={[0.2, 0.5, 0.8].map(x => ({ x: width * x, y: HONOR_BURST_Y }))} coins={PERFECT_HEIST_COINS} />
      )}
    </View>
  );
}

const HONOR_BURST_Y = 180;

const styles = StyleSheet.create({
  wrap: {
    gap: theme.spacing.md,
    marginBottom: theme.spacing.xl,
    zIndex: 1,
  },
  honor: {
    alignItems: 'center',
    backgroundColor: theme.colors.bgPanel,
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
    borderRadius: theme.radii.r8,
    marginHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.ten,
    paddingHorizontal: theme.spacing.md,
  },
  tiltLeft: {
    transform: [{ rotate: '-1.5deg' }],
  },
  tiltRight: {
    transform: [{ rotate: '1.5deg' }],
  },
  kicker: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 1.5,
  },
  title: {
    color: theme.colors.goldBright,
    fontSize: theme.fontSizes.title,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
    textAlign: 'center',
  },
  detail: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.s,
    textAlign: 'center',
  },
  perfect: {
    alignItems: 'center',
    backgroundColor: theme.colors.gold,
    borderRadius: theme.radii.r8,
    paddingVertical: theme.spacing.lg,
    paddingHorizontal: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  perfectTitle: {
    color: theme.colors.cardTextDark,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
  },
  perfectDetail: {
    color: theme.colors.cardTextDark,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
  },
});
