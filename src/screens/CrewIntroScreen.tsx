import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CrewPortrait } from '../components/CrewPortrait';
import { CrewStory } from '../constants/crewStories';
import { useCrewStore } from '../store/crewStore';
import { CrewMember } from '../types/crew';
import theme from '../theme';

interface Props {
  member: CrewMember;
  story: CrewStory;
  onContinue: () => void;
  continueLabel?: string;
}

export function CrewIntroScreen({ member, story, onContinue, continueLabel = 'Shake Hands' }: Props) {
  const hired = useCrewStore(s => s.unlockedIds.includes(member.id));
  return (
    <View style={styles.screen}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.kicker}>{hired ? 'A NEW FACE ON THE CREW' : 'A NEW FACE'}</Text>
        <CrewPortrait member={member} style={styles.portrait} />
        <Text style={styles.title}>{member.fullName.toUpperCase()}</Text>
        <Text style={styles.subtitle}>Introduced by {story.introducedBy}</Text>

        <View style={styles.storyCard}>
          <Text style={styles.storyLead}>{story.lead}</Text>
          {story.paragraphs.map(paragraph => (
            <Text key={paragraph} style={styles.storyText}>{paragraph}</Text>
          ))}
        </View>

        <View style={styles.hintCard}>
          <Text style={styles.hintText}>{member.summary}</Text>
          <Text style={styles.hintCost}>{hired ? 'On your crew' : `Hire on the Crew tab · ◆ ${member.cost.toLocaleString()}`}</Text>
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
    paddingTop: theme.spacing.xxl,
    paddingBottom: theme.spacing.xxl,
    paddingHorizontal: theme.spacing.xxl,
    alignItems: 'center',
  },
  kicker: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 1.5,
    marginBottom: theme.spacing.md,
  },
  portrait: {
    width: 96,
    height: 96,
    borderRadius: theme.radii.xl,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderBright,
    backgroundColor: theme.colors.bgDeep,
    marginBottom: theme.spacing.md,
  },
  title: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.xxl,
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
    gap: theme.spacing.xs,
  },
  hintText: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.md,
    lineHeight: 18,
  },
  hintCost: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.bold,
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
