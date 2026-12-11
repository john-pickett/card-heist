import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getCardBack } from '../data/cosmetics';
import { useHideoutStore } from '../store/hideoutStore';
import { CardBackId } from '../types/hideout';
import theme from '../theme';
import { featureReleased } from '../constants/release';

const GLYPHS = 25;
const COLUMNS = 5;

interface Props {
  width: number;
  // Draws this design instead of the player's chosen back (Trophy Room previews)
  design?: CardBackId;
}

// Fills its parent, so the parent sets the card's size
export function CardBack({ width, design }: Props) {
  const chosen = useHideoutStore(s => s.cardBack);
  const back = getCardBack(design ?? (featureReleased('trophyRoom') ? chosen : 'classic'));
  const colors = theme.cardBacks[back.id];
  const glyphSize = Math.max(theme.fontSizes.xxxs, Math.round(width / 6.5));
  const inset = Math.max(theme.spacing.two, Math.round(width * 0.07));

  return (
    <View style={[styles.back, { backgroundColor: colors.base, padding: inset }]}>
      <View style={[styles.frame, { borderColor: colors.ink }]}>
        <View style={styles.pattern}>
          {Array.from({ length: GLYPHS }).map((_, i) => {
            const faded = back.checker && (Math.floor(i / COLUMNS) + (i % COLUMNS)) % 2 === 1;
            return (
              <Text
                key={i}
                style={[styles.glyph, { color: colors.ink, fontSize: glyphSize, lineHeight: Math.round(glyphSize * 1.3), opacity: faded ? 0.2 : 0.8 }]}
              >
                {back.glyph}
              </Text>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    flex: 1,
    alignSelf: 'stretch',
    borderRadius: theme.radii.md,
  },
  frame: {
    flex: 1,
    borderWidth: theme.borderWidths.thin,
    borderRadius: theme.radii.xs,
    overflow: 'hidden',
  },
  pattern: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'center',
    justifyContent: 'center',
    alignItems: 'center',
  },
  glyph: {
    width: '20%',
    textAlign: 'center',
  },
});
