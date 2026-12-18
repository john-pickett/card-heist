import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { HideoutSubBar } from '../components/HideoutSubBar';
import { NotorietyBar } from '../components/NotorietyBar';
import { LOCATION_STORIES } from '../constants/locationStories';
import { crewMembers } from '../data/crew';
import { getLocation } from '../data/locations';
import { useCrewStore } from '../store/crewStore';
import { useHistoryStore } from '../store/historyStore';
import { useNotorietyStore } from '../store/notorietyStore';
import { useObolStore } from '../store/obolStore';
import { useSettingsStore } from '../store/settingsStore';
import { ChapterRef, seenChapters } from '../utils/chapters';
import { crewStory } from '../utils/crewIntros';
import { mintEscapes } from '../utils/mintJob';
import { CREW_LETTER, HIDEOUT_LETTER } from '../constants/notaryLetters';
import { NotaryLetterScreen } from './NotaryLetterScreen';
import { BlackMarketIntroScreen } from './BlackMarketIntroScreen';
import { CallingCardScreen } from './CallingCardScreen';
import { CrewIntroScreen } from './CrewIntroScreen';
import { HideoutIntroScreen } from './HideoutIntroScreen';
import { HistoryScreen } from './HistoryScreen';
import { LastPageScreen } from './LastPageScreen';
import { LocationIntroScreen } from './LocationIntroScreen';
import theme from '../theme';
import { hideoutPrice } from '../utils/crewRules';

interface Props {
  onBack: () => void;
}

type LedgerView = { kind: 'home' } | { kind: 'history' } | { kind: 'chapter'; ref: ChapterRef };

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function ChapterReplay({ chapter, onClose }: { chapter: ChapterRef; onClose: () => void }) {
  const returningPlayer = useNotorietyStore(s => s.returningPlayer);
  const hiredIds = useCrewStore(s => s.unlockedIds);
  switch (chapter.kind) {
    case 'calling-card':
      return <CallingCardScreen returning={returningPlayer} onContinue={onClose} continueLabel="Close" />;
    case 'hideout':
      return (
        <HideoutIntroScreen
          locked={false}
          requiredLevel={0}
          xpToGo={0}
          onContinue={onClose}
          continueLabel="Close"
          price={hideoutPrice()}
          replay
        />
      );
    case 'black-market':
      return <BlackMarketIntroScreen onContinue={onClose} continueLabel="Close" />;
    case 'location':
      return (
        <LocationIntroScreen
          location={getLocation(chapter.id)}
          story={LOCATION_STORIES[chapter.id]!}
          onContinue={onClose}
          continueLabel="Close"
        />
      );
    case 'last-page':
      return <LastPageScreen onContinue={onClose} continueLabel="Close" />;
    case 'crew-letter':
      return <NotaryLetterScreen letter={CREW_LETTER} onContinue={onClose} continueLabel="Close" />;
    case 'hideout-letter':
      return <NotaryLetterScreen letter={HIDEOUT_LETTER} onContinue={onClose} continueLabel="Close" />;
    case 'crew':
      return (
        <CrewIntroScreen
          member={crewMembers.find(m => m.id === chapter.id)!}
          story={crewStory(chapter.id, hiredIds)!}
          onContinue={onClose}
          continueLabel="Close"
        />
      );
  }
}

export function LedgerScreen({ onBack }: Props) {
  const [view, setView] = useState<LedgerView>({ kind: 'home' });
  const records = useHistoryStore(s => s.records);
  const lifetimeGold = useHistoryStore(s => s.lifetimeGold);
  const obolsEarned = useObolStore(s => s.earnedTotal);
  const obolsSpent = useObolStore(s => s.spentTotal);
  const callingCardSeen = useNotorietyStore(s => s.callingCardSeen);
  const locationIntrosSeen = useNotorietyStore(s => s.locationIntrosSeen);
  const lastPageSeen = useNotorietyStore(s => s.lastPageSeen);
  const hideoutIntroSeen = useSettingsStore(s => s.hideoutIntroSeen);
  const blackMarketIntroSeen = useSettingsStore(s => s.blackMarketIntroSeen);
  const crewLetterSeen = useSettingsStore(s => s.crewLetterSeen);
  const hideoutLetterSeen = useSettingsStore(s => s.hideoutLetterSeen);
  const crewIntrosSeen = useCrewStore(s => s.introsSeen);
  const hiredIds = useCrewStore(s => s.unlockedIds);

  const home = () => setView({ kind: 'home' });
  if (view.kind === 'history') return <HistoryScreen onBack={home} />;
  if (view.kind === 'chapter') return <ChapterReplay chapter={view.ref} onClose={home} />;

  const escapes = records.filter(r => r.won).length;
  const marks = mintEscapes(records);
  const chapters = seenChapters({ callingCardSeen, hideoutIntroSeen, blackMarketIntroSeen, locationIntrosSeen, lastPageSeen, crewLetterSeen, hideoutLetterSeen, crewIntrosSeen, hiredIds });

  return (
    <View style={styles.screen}>
      <HideoutSubBar title="THE LEDGER" onBack={onBack} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <NotorietyBar />

        <View style={styles.statsCard}>
          <Stat label="Heists" value={records.length.toLocaleString()} />
          <Stat label="Escapes" value={escapes.toLocaleString()} />
          {marks > 0 && <Stat label="Marks in the Ledger" value={marks.toLocaleString()} />}
          <Stat label="Gold earned" value={lifetimeGold.toLocaleString()} />
          <Stat label="Obols earned" value={obolsEarned.toLocaleString()} />
          <Stat label="Obols spent" value={obolsSpent.toLocaleString()} />
        </View>

        <TouchableOpacity style={styles.navButton} onPress={() => setView({ kind: 'history' })} activeOpacity={0.75}>
          <View style={styles.navButtonInner}>
            <Text style={styles.navButtonLabel}>Heist History</Text>
            <Text style={styles.navButtonSubtitle}>Every job, every score, every act</Text>
          </View>
          <Text style={styles.navButtonArrow}>›</Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Chapters</Text>
        {chapters.length === 0 ? (
          <Text style={styles.emptyText}>Nothing written yet. Get noticed.</Text>
        ) : (
          chapters.map(chapter => (
            <TouchableOpacity
              key={chapter.key}
              style={styles.chapterRow}
              onPress={() => setView({ kind: 'chapter', ref: chapter.ref })}
              activeOpacity={0.75}
            >
              <View style={styles.navButtonInner}>
                <Text style={styles.chapterTitle}>{chapter.title}</Text>
                <Text style={styles.chapterSubtitle}>{chapter.subtitle}</Text>
              </View>
              <Text style={styles.chapterArrow}>›</Text>
            </TouchableOpacity>
          ))
        )}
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
    gap: theme.spacing.md,
  },
  statsCard: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderFaint,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.sm,
    rowGap: theme.spacing.md,
  },
  stat: {
    width: '33.33%',
    alignItems: 'center',
  },
  statValue: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.heavy,
  },
  statLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  navButton: {
    width: '100%',
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.xl,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
    paddingVertical: theme.spacing.lg,
    paddingHorizontal: theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
  },
  navButtonInner: {
    flex: 1,
  },
  navButtonLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 0.5,
    marginBottom: theme.spacing.xs,
  },
  navButtonSubtitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
  },
  navButtonArrow: {
    color: theme.colors.greenPastel,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.bold,
    marginLeft: theme.spacing.md,
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.black,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    marginTop: theme.spacing.md,
  },
  emptyText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    fontStyle: 'italic',
  },
  chapterRow: {
    width: '100%',
    backgroundColor: theme.colors.bgStory,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderLight,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
  },
  chapterTitle: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.basePlus,
    fontWeight: theme.fontWeights.heavy,
  },
  chapterSubtitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.m,
    marginTop: theme.spacing.two,
  },
  chapterArrow: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold,
    marginLeft: theme.spacing.md,
  },
});
