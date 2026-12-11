import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import theme from '../theme';
import { hideoutSubtitle } from '../utils/chapters';

interface Props {
  locked: boolean;
  requiredLevel: number;
  xpToGo: number;
  onContinue: () => void;
  continueLabel?: string;
  // The key's price; 0 when the Notary hands it over free
  price?: number;
  availableGold?: number;
  // A Ledger replay: the story only, never the offer
  replay?: boolean;
}

export function HideoutIntroScreen({
  locked,
  requiredLevel,
  xpToGo,
  onContinue,
  continueLabel = 'Take the Key',
  price = 0,
  availableGold = 0,
  replay = false,
}: Props) {
  const paid = price > 0;
  const offer = paid && !replay;
  const canAfford = availableGold >= price;

  if (locked) {
    return (
      <View style={styles.screen}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>THE HIDEOUT</Text>
          <Text style={styles.subtitle}>Nowhere to lie low</Text>
          <View style={styles.hintCard}>
            <Text style={styles.hintText}>
              Right now you count your take in a parked car. Make some noise and someone will offer
              you a back room. Opens at Notoriety level {requiredLevel}.
            </Text>
            <Text style={styles.hintProgress}>{xpToGo.toLocaleString()} XP to go</Text>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>THE HIDEOUT</Text>
        <Text style={styles.subtitle}>{hideoutSubtitle(paid)}</Text>

        {paid ? (
          <View style={styles.storyCard}>
            <Text style={styles.storyLead}>The second envelope is lighter than the first.</Text>
            <Text style={styles.storyText}>
              Inside: an address on a dead-end block and a photograph of a brass key. A disused print
              shop, no deed under any name you'd recognize, its back rooms long since turned into
              something quieter.
            </Text>
            <Text style={styles.storyText}>
              A place to count the take, sleep off the bad nights, and meet people who'd rather not be
              met anywhere else. On the back of the photograph, one line.
            </Text>
            <Text style={styles.storyText}>
              "Every crew needs a back room. {price.toLocaleString()} gold and the key is yours. Nobody
              else gets one. — N."
            </Text>
          </View>
        ) : (
          <View style={styles.storyCard}>
            <Text style={styles.storyLead}>The second envelope is heavier than the first.</Text>
            <Text style={styles.storyText}>
              Inside: a brass key and an address on a dead-end block. A disused print shop, no deed
              under any name you'd recognize, its back rooms long since turned into something quieter.
            </Text>
            <Text style={styles.storyText}>
              A place to count the take, sleep off the bad nights, and meet people who'd rather not be
              met anywhere else. The card with the key has one line on it.
            </Text>
            <Text style={styles.storyText}>
              "Every crew needs a back room. Somebody will be along to see you. — N."
            </Text>
          </View>
        )}

        {offer && (
          <View style={styles.hintCard}>
            <Text style={styles.hintTitle}>Safe house</Text>
            <Text style={styles.hintText}>
              Costs {price.toLocaleString()} gold. You have {availableGold.toLocaleString()} gold.
            </Text>
            {!canAfford && (
              <Text style={styles.hintWarning}>
                You need {(price - availableGold).toLocaleString()} more gold for the key.
              </Text>
            )}
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.continueBtn, offer && !canAfford && styles.continueBtnDisabled]}
          onPress={onContinue}
          disabled={offer && !canAfford}
          activeOpacity={0.8}
        >
          <Text style={[styles.continueBtnText, offer && !canAfford && styles.continueBtnTextDisabled]}>
            {!offer ? continueLabel : canAfford ? `Pay ${price.toLocaleString()} Gold` : `Need ${price.toLocaleString()} Gold`}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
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
    backgroundColor: theme.colors.bgOverlaySoft,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  hintTitle: {
    color: theme.colors.greenPastel,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.heavy,
    marginBottom: theme.spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  hintWarning: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    marginTop: theme.spacing.sm,
  },
  hintText: {
    color: theme.colors.text78,
    fontSize: theme.fontSizes.md,
    lineHeight: 18,
  },
  hintProgress: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.heavy,
    marginTop: theme.spacing.sm,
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
  continueBtnDisabled: {
    backgroundColor: theme.colors.bgOverlaySoft,
    borderColor: theme.colors.borderSubtle,
  },
  continueBtnTextDisabled: {
    color: theme.colors.textMuted,
  },
  continueBtnText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 0.5,
  },
});
