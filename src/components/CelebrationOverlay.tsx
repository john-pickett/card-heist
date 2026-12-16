import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CELEBRATION_TAP_GUARD_MS } from '../constants/celebrationBalance';
import { useCelebrationCue } from '../hooks/useCelebrationCue';
import { CoinOrigin } from '../types/celebration';
import theme from '../theme';
import { CoinBurst } from './CoinBurst';

interface Props {
  title: string;
  body: string;
  origins: CoinOrigin[];
  coins: number;
  // Fills the screen above the panel in place of the table
  scene?: React.ReactNode;
  // For a scene that plays its own sound
  silent?: boolean;
  loud?: boolean;
  onContinue: () => void;
}

// A big moment over an act screen: coins, fanfare and a buzz. Continue or a tap anywhere moves on
export function CelebrationOverlay({ title, body, origins, coins, scene, silent = false, loud = false, onContinue }: Props) {
  const playCue = useCelebrationCue();
  const openedAt = useRef(Date.now());
  const leftRef = useRef(false);

  useEffect(() => {
    if (!silent) playCue();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const leave = () => {
    if (leftRef.current) return;
    leftRef.current = true;
    onContinue();
  };

  const tapAnywhere = () => {
    if (Date.now() - openedAt.current >= CELEBRATION_TAP_GUARD_MS) leave();
  };

  return (
    <View style={styles.layer} accessibilityViewIsModal>
      <Pressable style={[styles.backdrop, !!scene && styles.backdropScene]} onPress={tapAnywhere} accessible={false}>
        {scene && <View style={styles.scene}>{scene}</View>}
        <View style={styles.panel}>
          <Text style={[styles.title, loud && styles.titleLoud]}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          <TouchableOpacity style={styles.button} onPress={leave} activeOpacity={0.85}>
            <Text style={styles.buttonText}>Continue</Text>
          </TouchableOpacity>
        </View>
      </Pressable>
      <CoinBurst origins={origins} coins={coins} />
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFill,
    zIndex: 70,
    elevation: 40,
  },
  backdrop: {
    flex: 1,
    backgroundColor: theme.colors.bgDarkOverlay,
    justifyContent: 'flex-end',
    paddingBottom: theme.spacing.xl,
  },
  backdropScene: {
    backgroundColor: theme.colors.nightSky,
  },
  scene: {
    flex: 1,
    overflow: 'hidden',
  },
  panel: {
    marginHorizontal: theme.spacing.lg,
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.gold,
    padding: theme.spacing.lg,
    gap: theme.spacing.ten,
  },
  title: {
    color: theme.colors.goldBright,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  titleLoud: {
    fontSize: theme.fontSizes.h1,
  },
  body: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.md,
    lineHeight: 18,
    textAlign: 'center',
  },
  button: {
    alignSelf: 'center',
    backgroundColor: theme.colors.greenPrimary,
    borderRadius: theme.radii.r12,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
    paddingVertical: theme.spacing.ten,
    paddingHorizontal: theme.spacing.forty,
    marginTop: theme.spacing.xs,
  },
  buttonText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 0.6,
  },
});
