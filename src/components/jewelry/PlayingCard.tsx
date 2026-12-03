import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Card } from '../../types/card';
import theme from '../../theme';

const SUIT_SYMBOL: Record<Card['suit'], string> = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };
const RED = new Set<Card['suit']>(['hearts', 'diamonds']);

interface Props {
  card: Card;
  faceDown?: boolean;
  width: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export function PlayingCard({ card, faceDown = false, width, style, children }: Props) {
  const height = Math.round(width * 1.4);
  if (faceDown) {
    return (
      <View style={[styles.card, styles.back, { width, height }, style]}>
        <View style={styles.backInner} />
        {children}
      </View>
    );
  }
  const color = RED.has(card.suit) ? theme.colors.red : theme.colors.cardText;
  return (
    <View style={[styles.card, styles.face, { width, height }, style]}>
      <Text style={[styles.rank, { color, fontSize: Math.round(width * 0.36) }]}>{card.rank}</Text>
      <Text style={[styles.suit, { color, fontSize: Math.round(width * 0.32) }]}>{SUIT_SYMBOL[card.suit]}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: theme.radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: theme.borderWidths.thin,
    overflow: 'hidden',
  },
  face: {
    backgroundColor: theme.colors.cardFace,
    borderColor: theme.colors.cardBorder,
  },
  back: {
    backgroundColor: theme.colors.cardBack,
    borderColor: theme.colors.cardBorderSubtle,
    padding: theme.spacing.xs,
  },
  backInner: {
    flex: 1,
    alignSelf: 'stretch',
    borderRadius: theme.radii.sm,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.text50,
  },
  rank: {
    fontWeight: theme.fontWeights.black,
  },
  suit: {
    marginTop: -theme.spacing.xs,
  },
});
