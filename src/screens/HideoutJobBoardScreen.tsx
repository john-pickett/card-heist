import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { HideoutSubBar } from '../components/HideoutSubBar';
import { JobBoardList } from '../components/JobBoardList';
import theme from '../theme';

interface Props {
  onBack: () => void;
}

export function HideoutJobBoardScreen({ onBack }: Props) {
  return (
    <View style={styles.screen}>
      <HideoutSubBar title="JOB BOARD" onBack={onBack} />
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        <Text style={styles.note}>Intel on every target. Pick tonight's job from Start Heist.</Text>
        <JobBoardList />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bgPrimary,
    paddingHorizontal: theme.spacing.xl,
    paddingTop: theme.spacing.fourteen,
  },
  list: {
    width: '100%',
  },
  note: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
    marginBottom: theme.spacing.lg,
  },
});
