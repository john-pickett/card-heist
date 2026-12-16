import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, ViewStyle } from 'react-native';
import { useReduceMotion } from '../hooks/useReduceMotion';

interface Props {
  delayMs?: number;
  // Called as the stamp hits the page
  onLand?: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

// Slams its children onto the page once; with Reduce Motion they just appear
export function Stamp({ delayMs = 0, onLand, style, children }: Props) {
  const reduceMotion = useReduceMotion();
  const anim = useRef(new Animated.Value(0)).current;
  const landRef = useRef(onLand);
  landRef.current = onLand;

  useEffect(() => {
    if (reduceMotion === null) return;
    const timer = setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      landRef.current?.();
      if (reduceMotion) anim.setValue(1);
      else Animated.spring(anim, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }).start();
    }, delayMs);
    return () => clearTimeout(timer);
  }, [reduceMotion, anim]); // eslint-disable-line react-hooks/exhaustive-deps

  const opacity = anim.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' });
  const scale = anim.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] });
  return <Animated.View style={[style, { opacity, transform: [{ scale }] }]}>{children}</Animated.View>;
}
