import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { HideoutSubBar } from '../components/HideoutSubBar';
import { getLocation } from '../data/locations';
import { useNotorietyStore } from '../store/notorietyStore';
import { levelForXp } from '../utils/notoriety';
import { PracticeGame, practiceGames } from '../utils/practice';
import theme from '../theme';

interface Props {
  onBack: () => void;
  onPlay: (game: PracticeGame, showTutorial: boolean) => void;
}

const ACT_TITLES = { 1: 'Act 1 · The Break-In', 2: 'Act 2 · The Score', 3: 'Act 3 · The Getaway' } as const;

export function PracticeTableScreen({ onBack, onPlay }: Props) {
  const level = useNotorietyStore(s => levelForXp(s.xp));
  const games = practiceGames(level);

  return (
    <View style={styles.screen}>
      <HideoutSubBar title="PRACTICE TABLE" onBack={onBack} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.intro}>
          A felt table in the back room and a fresh deck. No gold, no heat, no crew, no perks. Just the cards.
        </Text>

        {([1, 2, 3] as const).map(act => (
          <View key={act} style={styles.section}>
            <Text style={styles.sectionTitle}>{ACT_TITLES[act]}</Text>
            {games.filter(g => g.act === act).map(game => (
              <View key={game.variant} style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={styles.gameName}>{game.name}</Text>
                  <Text style={[styles.location, { color: theme.locationAccents[game.locationId] }]}>
                    {getLocation(game.locationId).name}
                  </Text>
                </View>
                <TouchableOpacity style={styles.howBtn} onPress={() => onPlay(game, true)} activeOpacity={0.75}>
                  <Text style={styles.howBtnText}>How to play</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.playBtn} onPress={() => onPlay(game, false)} activeOpacity={0.75}>
                  <Text style={styles.playBtnText}>PLAY</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ))}

        <Text style={styles.footnote}>More games come to the table as you scout new targets.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bgPrimary,
    paddingTop: theme.spacing.fourteen,
    paddingHorizontal: theme.spacing.xl,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.lg,
  },
  intro: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.base,
    lineHeight: 22,
    fontStyle: 'italic',
  },
  section: {
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.black,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderSubtle,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
  rowText: {
    flex: 1,
  },
  gameName: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.heavy,
  },
  location: {
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 0.5,
    marginTop: theme.spacing.two,
  },
  howBtn: {
    paddingVertical: theme.spacing.six,
    paddingHorizontal: theme.spacing.sm,
  },
  howBtnText: {
    color: theme.colors.greenPastel,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.bold,
  },
  playBtn: {
    backgroundColor: theme.colors.gold,
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.six,
    paddingHorizontal: theme.spacing.md,
  },
  playBtnText: {
    color: theme.colors.bgDeep,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1,
  },
  footnote: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
  },
});
