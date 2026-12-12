import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ObolCount } from '../components/ObolCount';
import { CALLING_CARD_OBOLS, OBOLS_PER_LEVEL, RETURNING_PLAYER_LEVEL } from '../utils/notoriety';
import theme from '../theme';

interface Props {
  onContinue: () => void;
  continueLabel?: string;
  // A player with heists from before the ladder: N. has been watching all along
  returning?: boolean;
}

export function CallingCardScreen({ onContinue, continueLabel = 'Pocket the Coin', returning = false }: Props) {
  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>THE CALLING CARD</Text>
        <Text style={styles.subtitle}>Chapter One</Text>

        {returning ? <ReturningStory /> : <FirstEscapeStory />}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.continueBtn} onPress={onContinue} activeOpacity={0.8}>
          <Text style={styles.continueBtnText}>{continueLabel}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function ReturningStory() {
  return (
    <>
      <View style={styles.storyCard}>
        <Text style={styles.storyLead}>Someone has been keeping count.</Text>
        <Text style={styles.storyText}>
          The cash is where you left it. But on the dashboard of the getaway car sits a coin: black iron, heavier than
          it looks, a ferryman's oar stamped in gold leaf on one face. Under it, a page torn from a ledger, every job
          you've pulled written out in clean black ink.
        </Text>
        <Text style={styles.storyText}>
          At the bottom: "You've been at this a while. So have I. From here on, every job goes in my book, and the book
          decides who gets a seat at the table. Keep the coin. — N."
        </Text>
      </View>

      <View style={[styles.hintCard, styles.hintSpaced]}>
        <Text style={styles.levelBadge}>L{RETURNING_PLAYER_LEVEL}</Text>
        <View style={styles.hintBody}>
          <Text style={styles.hintTitle}>Notoriety</Text>
          <Text style={styles.hintText}>
            Your name in N.'s ledger. Every heist raises it, and new levels open the Hideout, the Notary's offers, new crew
            and new targets. The jobs you've already pulled put you at Level {RETURNING_PLAYER_LEVEL}.
          </Text>
        </View>
      </View>

      <View style={styles.hintCard}>
        <ObolCount count={CALLING_CARD_OBOLS + OBOLS_PER_LEVEL} size="lg" />
        <View style={styles.hintBody}>
          <Text style={styles.hintTitle}>Obols</Text>
          <Text style={styles.hintText}>
            Rare coins of the trade: one for the calling card, one for Level {RETURNING_PLAYER_LEVEL}. Every new level
            pays out more.
          </Text>
        </View>
      </View>
    </>
  );
}

function FirstEscapeStory() {
  return (
    <>
      <View style={styles.storyCard}>
        <Text style={styles.storyLead}>Someone was in the getaway car.</Text>
        <Text style={styles.storyText}>
          Nothing is missing. The cash is where you left it. But on the dashboard, centered like it was set down with a
          ruler, sits a coin: black iron, heavier than it looks, a ferryman's oar stamped in gold leaf on one face.
        </Text>
        <Text style={styles.storyText}>
          Under it, a card in clean black ink: "You've been noticed. Keep this. It buys you passage back from places
          people don't usually come back from. — N."
        </Text>
        <Text style={styles.storyText}>
          Every job you pull now goes in the Notary's ledger. Make the entries worth reading.
        </Text>
      </View>

      <View style={styles.hintCard}>
        <ObolCount count={CALLING_CARD_OBOLS} size="lg" />
        <View style={styles.hintBody}>
          <Text style={styles.hintTitle}>Obols</Text>
          <Text style={styles.hintText}>
            Rare coins of the trade. Earn them by raising your Notoriety: every heist adds to it, and every new level
            pays out.
          </Text>
        </View>
      </View>
    </>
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
    color: theme.colors.gold,
    fontSize: theme.fontSizes.h1,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
    textAlign: 'center',
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1.5,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.xl,
    textTransform: 'uppercase',
  },
  storyCard: {
    width: '100%',
    backgroundColor: theme.colors.bgStory,
    borderRadius: theme.radii.xl,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderLight,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
  },
  storyLead: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.heavy,
    marginBottom: theme.spacing.sm,
  },
  storyText: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.base,
    lineHeight: 22,
    marginBottom: theme.spacing.md,
  },
  hintCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.bgOverlaySoft,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  hintSpaced: {
    marginBottom: theme.spacing.md,
  },
  levelBadge: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.black,
  },
  hintBody: {
    flex: 1,
    marginLeft: theme.spacing.sm,
  },
  hintTitle: {
    color: theme.colors.greenPastel,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.heavy,
    marginBottom: theme.spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  hintText: {
    color: theme.colors.text78,
    fontSize: theme.fontSizes.md,
    lineHeight: 18,
  },
  footer: {
    paddingHorizontal: theme.spacing.xxl,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
    borderTopWidth: theme.borderWidths.thin,
    borderTopColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.bgPrimary,
  },
  continueBtn: {
    backgroundColor: theme.colors.greenPrimary,
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
  },
  continueBtnText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 0.5,
  },
});
