import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { GETAWAY_DELAY_MS, GETAWAY_SCENE_MS } from '../constants/celebrationBalance';
import { GETAWAY_LINES, GETAWAY_TITLES } from '../constants/celebrationCopy';
import { useGetawayCue } from '../hooks/useGetawayCue';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { GetawayMood, GetawayVariant } from '../types/celebration';
import theme from '../theme';
import { CelebrationOverlay } from './CelebrationOverlay';

interface Props {
  variant: GetawayVariant;
  mood: GetawayMood;
  onContinue: () => void;
}

// How an escape that was won plays out, over the act screen. Continue or a tap anywhere moves on
export function GetawayScene(props: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setOpen(true), GETAWAY_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  return open ? <OpenScene {...props} /> : null;
}

interface StageProps {
  // 0 to 1 over the scene
  t: Animated.Value;
  width: number;
  height: number;
  mood: GetawayMood;
}

const STAGES: Record<GetawayVariant, React.ComponentType<StageProps>> = {
  escape: VanStage,
  'rooftop-run': RooftopStage,
  'the-chase': MirrorStage,
};

// The moment shown when nothing may move
const STILL_FRAME = 0.5;

function OpenScene({ variant, mood, onContinue }: Props) {
  useGetawayCue(mood);
  const reduceMotion = useReduceMotion();
  const t = useRef(new Animated.Value(0)).current;
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const Stage = STAGES[variant];
  const ready = size !== null;

  useEffect(() => {
    if (!ready || reduceMotion === null) return;
    if (reduceMotion) {
      t.setValue(STILL_FRAME);
      return;
    }
    const scene = Animated.timing(t, { toValue: 1, duration: GETAWAY_SCENE_MS, easing: Easing.linear, useNativeDriver: true });
    scene.start();
    return () => scene.stop();
  }, [ready, reduceMotion, t]);

  const shake = mood === 'whisker'
    ? t.interpolate({ inputRange: [0, 0.3, 0.34, 0.38, 0.42, 0.46, 0.5, 1], outputRange: [0, 0, -7, 7, -5, 5, 0, 0] })
    : 0;

  return (
    <CelebrationOverlay
      title={GETAWAY_TITLES[mood]}
      body={GETAWAY_LINES[variant][mood]}
      origins={[]}
      coins={0}
      silent
      loud={mood === 'whisker'}
      onContinue={onContinue}
      scene={
        <Animated.View
          style={[styles.stage, { transform: [{ translateX: shake }] }]}
          onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {size && reduceMotion !== null && <Stage t={t} width={size.width} height={size.height} mood={mood} />}
        </Animated.View>
      }
    />
  );
}

// Red then blue, about two flashes a second and never bright
function SirenGlow({ t, strength }: { t: Animated.Value; strength: number }) {
  const glow = (outputRange: number[]) =>
    t.interpolate({ inputRange: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 1], outputRange });
  const on = strength;
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.glow, styles.glowRed, { opacity: glow([0, on, 0, 0, on, 0, 0, 0]) }]} />
      <Animated.View pointerEvents="none" style={[styles.glow, styles.glowBlue, { opacity: glow([0, 0, on, 0, 0, on, 0, 0]) }]} />
    </>
  );
}

const STARS = [[0.08, 0.1], [0.2, 0.24], [0.33, 0.08], [0.46, 0.19], [0.6, 0.07], [0.9, 0.28], [0.68, 0.3]];

function Sky({ width, height }: { width: number; height: number }) {
  return (
    <>
      {STARS.map(([x, y]) => (
        <View key={x} style={[styles.star, { left: x * width, top: y * height }]} />
      ))}
      <Text style={[styles.moon, { top: height * 0.1, right: width * 0.12 }]}>🌙</Text>
    </>
  );
}

const SKYLINE = [0.22, 0.34, 0.18, 0.4, 0.27, 0.36, 0.2, 0.31];

function VanStage({ t, width, height, mood }: StageProps) {
  const ground = height * 0.72;
  const vanX = t.interpolate({
    inputRange: [0, 0.3, 0.42, 0.8, 1],
    outputRange: mood === 'clean'
      ? [width * 0.5, width * 0.46, width * 0.38, width * 0.02, -width * 0.35]
      : [width * 0.36, width * 0.37, width * 0.32, -width * 0.35, -width * 0.6],
  });
  const policeX = t.interpolate({
    inputRange: [0, 0.3, 0.5, 0.85, 1],
    outputRange: mood === 'whisker'
      ? [width, width * 0.66, width * 0.5, width * 0.28, width * 0.28]
      : [width * 1.1, width * 1.1, width * 0.95, width * 0.55, width * 0.55],
  });
  const dust = t.interpolate({ inputRange: [0, 0.3, 0.4, 0.7, 1], outputRange: [0, 0, 0.9, 0, 0] });

  return (
    <>
      <Sky width={width} height={height} />
      {SKYLINE.map((h, i) => (
        <View
          key={i}
          style={[styles.skyline, {
            left: (i * width) / SKYLINE.length,
            width: width / SKYLINE.length - 3,
            top: ground - height * h,
            height: height * h,
          }]}
        />
      ))}
      <View style={[styles.ground, { top: ground }]} />
      {[0.05, 0.3, 0.55, 0.8].map(x => (
        <View key={x} style={[styles.roadDash, { left: x * width, top: ground + (height - ground) * 0.5 }]} />
      ))}
      {mood !== 'clean' && (
        <>
          <SirenGlow t={t} strength={mood === 'whisker' ? 0.28 : 0.14} />
          <Animated.Text style={[styles.vehicle, { top: ground - 52, transform: [{ translateX: policeX }] }]}>🚓</Animated.Text>
          <Animated.Text style={[styles.dust, { left: width * 0.5, top: ground - 24, opacity: dust }]}>💨</Animated.Text>
        </>
      )}
      <Animated.Text style={[styles.vehicle, { top: ground - 52, transform: [{ translateX: vanX }] }]}>🚐</Animated.Text>
    </>
  );
}

function Building({ left, top, width, height }: { left: number; top: number; width: number; height: number }) {
  return (
    <View style={[styles.building, { left, top, width, height }]}>
      {Array.from({ length: 8 }, (_, i) => (
        <View key={i} style={[styles.window, (i === 1 || i === 6) && styles.windowLit]} />
      ))}
    </View>
  );
}

function RooftopStage({ t, width, height, mood }: StageProps) {
  const nearRoof = height * 0.52;
  const farRoof = height * 0.6;
  const edge = width * 0.6;
  const feet = nearRoof - 54;
  const runnerX = t.interpolate({
    inputRange: [0, 0.35, 0.68, 1],
    outputRange: [width * 0.86, edge - 8, width * 0.18, -width * 0.2],
  });
  const runnerY = t.interpolate({
    inputRange: [0, 0.35, 0.43, 0.51, 0.6, 0.68, 1],
    outputRange: [feet, feet, feet - 46, feet - 62, feet - 34, feet + farRoof - nearRoof, feet + farRoof - nearRoof],
  });
  const policeX = t.interpolate({
    inputRange: [0, 0.42, 0.85, 1],
    outputRange: mood === 'whisker'
      ? [width, edge + 6, edge + 6, edge + 6]
      : [width * 1.15, width * 1.05, width * 0.8, width * 0.8],
  });

  return (
    <>
      <Sky width={width} height={height} />
      <Building left={0} top={farRoof} width={width * 0.36} height={height - farRoof} />
      <Building left={edge} top={nearRoof} width={width * 0.4} height={height - nearRoof} />
      {mood !== 'clean' && (
        <>
          <SirenGlow t={t} strength={mood === 'whisker' ? 0.28 : 0.14} />
          <Animated.Text style={[styles.person, { top: feet, transform: [{ translateX: policeX }] }]}>👮</Animated.Text>
        </>
      )}
      <Animated.Text style={[styles.person, { transform: [{ translateX: runnerX }, { translateY: runnerY }] }]}>🏃</Animated.Text>
    </>
  );
}

const NEON = [
  { y: 0.1, color: 'neonPink', from: 0.7, to: -0.6 },
  { y: 0.17, color: 'neonCyan', from: 1.1, to: -0.9 },
  { y: 0.8, color: 'neonCyan', from: 0.8, to: -1 },
  { y: 0.88, color: 'neonPink', from: 1.3, to: -0.7 },
] as const;

// The strip's signs, small along the mirror's horizon
const SIGNS = [
  { x: 0.1, h: 22, color: 'neonPink' },
  { x: 0.2, h: 14, color: 'neonCyan' },
  { x: 0.31, h: 26, color: 'gold' },
  { x: 0.64, h: 18, color: 'neonCyan' },
  { x: 0.75, h: 28, color: 'neonPink' },
  { x: 0.86, h: 16, color: 'gold' },
] as const;

// The rear-view mirror: the police car shrinks down the road behind
function MirrorStage({ t, width, height, mood }: StageProps) {
  const mirrorW = width * 0.86;
  const mirrorH = Math.min(height * 0.5, mirrorW * 0.58);
  const horizon = mirrorH * 0.36;
  const near = mood === 'whisker' ? 2.6 : 1.3;
  const scale = t.interpolate({ inputRange: [0, 0.3, 0.9, 1], outputRange: [near * 0.8, near, 0.12, 0.08] });
  const carY = t.interpolate({ inputRange: [0, 0.3, 0.9, 1], outputRange: [mirrorH * 0.5, mirrorH * 0.52, horizon - 26, horizon - 28] });
  const carOpacity = t.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] });

  return (
    <>
      {NEON.map(n => (
        <Animated.View
          key={n.y}
          style={[styles.neon, {
            top: n.y * height,
            width: width * 0.45,
            backgroundColor: theme.colors[n.color],
            transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [n.from * width, n.to * width] }) }],
          }]}
        />
      ))}
      <View style={[styles.mirror, { width: mirrorW, height: mirrorH, left: (width - mirrorW) / 2, top: (height - mirrorH) / 2 }]}>
        <View style={[styles.mirrorGround, { top: horizon }]} />
        {SIGNS.map(sign => (
          <View
            key={sign.x}
            style={[styles.sign, {
              left: sign.x * mirrorW,
              top: horizon - sign.h,
              height: sign.h,
              backgroundColor: theme.colors[sign.color],
            }]}
          />
        ))}
        <View
          style={[styles.mirrorRoad, {
            top: horizon,
            left: mirrorW * 0.08,
            borderBottomWidth: mirrorH - horizon,
            borderLeftWidth: mirrorW * 0.42,
            borderRightWidth: mirrorW * 0.42,
          }]}
        />
        {mood !== 'clean' && (
          <>
            <SirenGlow t={t} strength={mood === 'whisker' ? 0.28 : 0.14} />
            <Animated.Text
              style={[styles.mirrorCar, { left: mirrorW / 2 - 32, opacity: carOpacity, transform: [{ translateY: carY }, { scale }] }]}
            >
              🚔
            </Animated.Text>
          </>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  stage: {
    flex: 1,
  },
  glow: {
    ...StyleSheet.absoluteFill,
  },
  glowRed: {
    backgroundColor: theme.colors.sirenRed,
  },
  glowBlue: {
    backgroundColor: theme.colors.sirenBlue,
  },
  star: {
    position: 'absolute',
    width: 3,
    height: 3,
    borderRadius: theme.radii.xs,
    backgroundColor: theme.colors.text70,
  },
  moon: {
    position: 'absolute',
    fontSize: theme.fontSizes.hero,
  },
  skyline: {
    position: 'absolute',
    backgroundColor: theme.colors.nightSkyline,
  },
  ground: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: theme.colors.nightGround,
  },
  roadDash: {
    position: 'absolute',
    width: 44,
    height: 4,
    backgroundColor: theme.colors.roadLine,
  },
  vehicle: {
    position: 'absolute',
    left: 0,
    fontSize: theme.fontSizes.massive,
    lineHeight: 74,
  },
  dust: {
    position: 'absolute',
    fontSize: theme.fontSizes.hero,
    transform: [{ scaleX: -1 }],
  },
  building: {
    position: 'absolute',
    backgroundColor: theme.colors.nightBuilding,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'flex-start',
    justifyContent: 'space-evenly',
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    overflow: 'hidden',
  },
  window: {
    width: 18,
    height: 24,
    backgroundColor: theme.colors.nightSky,
  },
  windowLit: {
    backgroundColor: theme.colors.nightWindow,
  },
  person: {
    position: 'absolute',
    left: 0,
    top: 0,
    fontSize: theme.fontSizes.display,
    lineHeight: 54,
  },
  neon: {
    position: 'absolute',
    height: 5,
    borderRadius: theme.radii.xs,
    opacity: 0.8,
  },
  mirror: {
    position: 'absolute',
    borderRadius: theme.radii.xxl,
    borderWidth: 6,
    borderColor: theme.colors.mirrorFrame,
    backgroundColor: theme.colors.nightSkyline,
    overflow: 'hidden',
  },
  mirrorGround: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: theme.colors.nightGround,
  },
  sign: {
    position: 'absolute',
    width: 8,
    borderRadius: theme.radii.xs,
    opacity: 0.75,
  },
  mirrorRoad: {
    position: 'absolute',
    width: 0,
    height: 0,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: theme.colors.nightBuilding,
  },
  mirrorCar: {
    position: 'absolute',
    top: 0,
    width: 64,
    fontSize: theme.fontSizes.display,
    lineHeight: 54,
    textAlign: 'center',
  },
});
