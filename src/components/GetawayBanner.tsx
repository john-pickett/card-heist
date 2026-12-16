import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GETAWAY_LINES, GETAWAY_TITLES } from '../constants/celebrationCopy';
import { VARIANT_NAMES } from '../data/locations';
import { useGetawayCue } from '../hooks/useGetawayCue';
import { Getaway, GetawayMood } from '../types/celebration';
import { Act3VariantId } from '../types/location';
import theme from '../theme';
import { Stamp } from './Stamp';

interface Props {
  getaway: Getaway;
  // Replaces the story line
  line?: string;
}

const ACCENTS: Record<Act3VariantId, string> = {
  escape: theme.locationAccents.bank,
  'rooftop-run': theme.locationAccents.jewelry,
  'the-chase': theme.locationAccents.casino,
  'sewer-tunnels': theme.locationAccents.museum,
};

const INK: Record<GetawayMood, string> = {
  whisker: theme.colors.errorRed,
  clean: theme.colors.gold,
  usual: theme.colors.textPrimary,
};

const SKYLINE = [18, 30, 14, 36, 24, 32, 16, 40, 21, 29, 15, 33];
const SIREN_BLOCKS = 12;
const TITLE_DELAY_MS = 150;

// The top of Game Over after an escape that was won: how close it was, stamped over the city that night
export function GetawayBanner({ getaway: { variant, mood, gapText }, line }: Props) {
  useGetawayCue(mood);
  const accent = ACCENTS[variant];
  const ink = INK[mood];

  return (
    <View style={[styles.banner, { borderColor: mood === 'usual' ? accent : ink }]}>
      <View style={styles.skyline}>
        {SKYLINE.map((height, i) => (
          <View key={i} style={[styles.building, { height }]}>
            {i % 3 !== 0 && <View style={[styles.window, { backgroundColor: accent }]} />}
          </View>
        ))}
      </View>
      {mood === 'whisker' && (
        <View style={styles.siren}>
          {Array.from({ length: SIREN_BLOCKS }, (_, i) => (
            <View key={i} style={[styles.sirenBlock, i % 2 === 0 ? styles.sirenRed : styles.sirenBlue]} />
          ))}
        </View>
      )}
      <View style={styles.content}>
        <Text style={styles.kicker}>{VARIANT_NAMES[variant].toUpperCase()}</Text>
        <Stamp delayMs={TITLE_DELAY_MS}>
          <Text
            style={[styles.title, { color: ink, borderColor: ink }, mood === 'whisker' && styles.titleTilted]}
            accessibilityRole="header"
            adjustsFontSizeToFit
            numberOfLines={1}
          >
            {GETAWAY_TITLES[mood]}
          </Text>
        </Stamp>
        <Text style={styles.line}>{line ?? GETAWAY_LINES[variant][mood]}</Text>
        <Text style={[styles.gap, { color: mood === 'usual' ? theme.colors.textBody : ink }]}>{gapText.toUpperCase()}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: theme.colors.nightSky,
    borderRadius: theme.radii.r12,
    borderWidth: theme.borderWidths.thick,
    marginBottom: theme.spacing.lg,
    overflow: 'hidden',
  },
  skyline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: theme.spacing.two,
  },
  building: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: theme.colors.nightSkyline,
    paddingTop: theme.spacing.six,
  },
  window: {
    width: 4,
    height: 6,
    opacity: 0.8,
  },
  siren: {
    flexDirection: 'row',
  },
  sirenBlock: {
    flex: 1,
    height: 6,
  },
  sirenRed: {
    backgroundColor: theme.colors.sirenRed,
  },
  sirenBlue: {
    backgroundColor: theme.colors.sirenBlue,
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    // Clear of the skyline
    paddingBottom: theme.spacing.fortyEight,
    gap: theme.spacing.ten,
  },
  kicker: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.caption,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 1.5,
  },
  title: {
    fontSize: theme.fontSizes.h1,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
    borderWidth: theme.borderWidths.thick,
    borderRadius: theme.radii.r6,
    paddingHorizontal: theme.spacing.fourteen,
    paddingVertical: theme.spacing.six,
    textAlign: 'center',
  },
  titleTilted: {
    transform: [{ rotate: '-3deg' }],
  },
  line: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.md,
    lineHeight: 18,
    textAlign: 'center',
  },
  gap: {
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1,
  },
});
