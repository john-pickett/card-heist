import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import theme from '../theme';

interface Props {
  locked: boolean;
  requiredLevel: number;
  xpToGo: number;
  onContinue: () => void;
  continueLabel?: string;
}

export function HideoutIntroScreen({ locked, requiredLevel, xpToGo, onContinue, continueLabel = 'Take the Key' }: Props) {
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
        <Text style={styles.subtitle}>A key from N.</Text>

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
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.continueBtn} onPress={onContinue} activeOpacity={0.8}>
          <Text style={styles.continueBtnText}>{continueLabel}</Text>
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
  continueBtnText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 0.5,
  },
});
