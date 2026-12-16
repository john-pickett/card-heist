import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { COIN_BURST_MS } from '../constants/celebrationBalance';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { CoinOrigin } from '../types/celebration';
import { buildCoinBurst } from '../utils/coinBurst';
import theme from '../theme';

interface Props {
  // Measured from this component's parent, which it fills
  origins: CoinOrigin[];
  coins: number;
}

// Plays once when mounted; shows nothing with Reduce Motion on
export function CoinBurst({ origins, coins }: Props) {
  const reduceMotion = useReduceMotion();
  const anim = useRef(new Animated.Value(0)).current;
  const [particles] = useState(() => buildCoinBurst(origins, coins));

  useEffect(() => {
    if (reduceMotion !== false) return;
    const burst = Animated.timing(anim, {
      toValue: 1,
      duration: COIN_BURST_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    burst.start();
    return () => burst.stop();
  }, [reduceMotion, anim]);

  if (reduceMotion !== false) return null;

  const opacity = anim.interpolate({ inputRange: [0, 0.06, 0.82, 1], outputRange: [0, 1, 1, 0] });
  const scale = anim.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0.45, 1.12, 0.9] });

  return (
    <View pointerEvents="none" style={styles.layer}>
      {particles.map(p => (
        <Animated.View
          key={p.id}
          style={[
            styles.coin,
            {
              left: p.x - p.size / 2,
              top: p.y - p.size / 2,
              width: p.size,
              height: p.size,
              borderRadius: p.size / 2,
              opacity,
              transform: [
                { translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
                { translateY: anim.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, p.peakY, p.endY] }) },
                { rotate: p.rotateDeg },
                { scale },
              ],
            },
          ]}
        >
          <Text style={styles.coinText}>$</Text>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFill,
    zIndex: 60,
    elevation: 30,
  },
  coin: {
    position: 'absolute',
    backgroundColor: theme.colors.goldBright,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.goldDim,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.35,
    shadowRadius: 2,
    elevation: 4,
  },
  coinText: {
    color: theme.colors.coinInk,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.black,
    lineHeight: 12,
  },
});
