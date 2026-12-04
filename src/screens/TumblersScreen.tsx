import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ActTutorialOverlay } from '../components/ActTutorialOverlay';
import { PlayingCard } from '../components/jewelry/PlayingCard';
import { useCardSound } from '../hooks/useCardSound';
import { useTumblersStore } from '../store/tumblersStore';
import { Card } from '../types/card';
import { TumblerFlip, TumblerSafe } from '../types/tumblers';
import { safeBag, tumblersScore } from '../utils/tumblerRules';
import theme from '../theme';

const END_DELAY_MS = 1_200;
const SUIT_SYMBOL: Record<Card['suit'], string> = { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' };
const cardLabel = (card: Card) => `${card.rank}${SUIT_SYMBOL[card.suit]}`;

const STATUS_LABEL: Record<TumblerSafe['status'], string> = {
  open: '',
  banked: 'BANKED',
  cracked: 'CRACKED',
  jammed: 'JAMMED',
};

interface Props {
  onGameEnd: () => void;
  showTutorial: boolean;
  onDismissTutorial: () => void;
}

function flipMessage(flip: TumblerFlip | null, safes: TumblerSafe[]): string {
  if (!flip) return 'Pick a safe, then call the next card higher or lower than the one showing.';
  const safe = safes.find(s => s.id === flip.safeId)!;
  const card = cardLabel(flip.card.card);
  if (flip.result === 'tie') return `${card}. A tie jams the ${safe.name}.`;
  if (flip.result === 'wrong') return `${card}. Wrong call. The ${safe.name} jams and its bag is lost.`;
  if (safe.status === 'cracked') return `${card}. Click! The ${safe.name} swings open for ${safeBag(safe).toLocaleString()} gold.`;
  return `${card}. Click. The ${safe.name} has ${safeBag(safe).toLocaleString()} gold in the bag.`;
}

export function TumblersScreen({ onGameEnd, showTutorial, onDismissTutorial }: Props) {
  const phase = useTumblersStore(s => s.phase);
  const safes = useTumblersStore(s => s.safes);
  const current = useTumblersStore(s => s.current);
  const deckCount = useTumblersStore(s => s.deck.length);
  const lastFlip = useTumblersStore(s => s.lastFlip);
  const callSafe = useTumblersStore(s => s.callSafe);
  const bankSafe = useTumblersStore(s => s.bankSafe);
  const { playTap } = useCardSound();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const done = phase === 'done';
  const selected = safes.find(s => s.id === selectedId && s.status === 'open') ?? null;

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(onGameEnd, END_DELAY_MS);
    return () => clearTimeout(timer);
  }, [done, onGameEnd]);

  // Keep a safe picked so repeat calls on it are one tap
  useEffect(() => {
    if (selectedId !== null && safes.some(s => s.id === selectedId && s.status === 'open')) return;
    setSelectedId(safes.find(s => s.status === 'open')?.id ?? null);
  }, [safes, selectedId]);

  const call = (direction: 'higher' | 'lower') => {
    if (!selected) return;
    playTap();
    callSafe(selected.id, direction);
  };

  const status = done ? `🔓 The cage is done. You walk out with ${tumblersScore(safes).toLocaleString()} gold.` : flipMessage(lastFlip, safes);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>TUMBLERS</Text>
        <View style={styles.badge}>
          <Text style={styles.bankedText}>{tumblersScore(safes).toLocaleString()} banked</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.table}>
          {current && <PlayingCard card={current.card} width={72} />}
          <Text style={styles.deckText}>{deckCount} cards in the shoe</Text>
        </View>

        <Text style={styles.status}>{status}</Text>

        {safes.map(safe => {
          const open = safe.status === 'open';
          const isSelected = selected?.id === safe.id;
          const next = open ? safe.ladder[safe.clicks] : null;
          return (
            <TouchableOpacity
              key={safe.id}
              activeOpacity={0.8}
              disabled={!open || done}
              onPress={() => setSelectedId(safe.id)}
              style={[styles.safe, isSelected && styles.safeSelected, !open && styles.safeClosed]}
            >
              <View style={styles.safeHeader}>
                <Text style={styles.safeName}>{safe.name}</Text>
                {!open && (
                  <Text style={[styles.safeStatus, safe.status === 'jammed' ? styles.safeStatusJammed : styles.safeStatusPaid]}>
                    {STATUS_LABEL[safe.status]}
                  </Text>
                )}
              </View>
              <View style={styles.ladder}>
                {safe.ladder.map((gold, i) => (
                  <View key={i} style={[styles.tumbler, i < safe.clicks && styles.tumblerClicked]}>
                    <Text style={[styles.tumblerText, i < safe.clicks && styles.tumblerTextClicked]}>{gold.toLocaleString()}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.safeBag}>
                {safe.status === 'jammed'
                  ? 'Bag lost'
                  : `Bag ${safeBag(safe).toLocaleString()}${next !== null ? ` · next click ${next.toLocaleString()}` : ''}`}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.dock}>
        <View style={styles.actionRow}>
          <TouchableOpacity style={[styles.btnPrimary, !selected && styles.btnDisabled]} disabled={!selected} onPress={() => call('higher')}>
            <Text style={styles.btnPrimaryText}>▲ Higher</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btnPrimary, !selected && styles.btnDisabled]} disabled={!selected} onPress={() => call('lower')}>
            <Text style={styles.btnPrimaryText}>▼ Lower</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.btnSecondary, !selected && styles.btnDisabled]}
          disabled={!selected}
          onPress={() => selected && bankSafe(selected.id)}
        >
          <Text style={styles.btnSecondaryText}>
            {!selected ? 'Bank' : selected.clicks === 0 ? `Walk away from the ${selected.name}` : `Bank ${safeBag(selected).toLocaleString()} from the ${selected.name}`}
          </Text>
        </TouchableOpacity>
      </View>

      {showTutorial && (
        <ActTutorialOverlay
          title="Act 2 Tutorial: Tumblers"
          paragraph="Three safes share one face-up card. Pick a safe and call whether the next card is higher or lower (aces are low). A right call clicks a tumbler and fills that safe's bag. A wrong call or a tie jams it and the bag is lost. Bank a safe whenever you like, and put your surest calls on the safes worth the most."
          onDismiss={onDismissTutorial}
        >
          <View style={styles.tutorialCards}>
            <PlayingCard card={{ rank: '3', suit: 'spades', id: 't1' }} width={48} />
            <Text style={styles.tutorialArrow}>▲</Text>
            <PlayingCard card={{ rank: 'J', suit: 'hearts', id: 't2' }} width={48} />
          </View>
        </ActTutorialOverlay>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.locationFelt.casino,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.ten,
    paddingBottom: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
    flex: 1,
  },
  badge: {
    backgroundColor: theme.locationPanel.casino,
    borderRadius: theme.radii.r8,
    paddingHorizontal: theme.spacing.ten,
    paddingVertical: theme.spacing.xs,
  },
  bankedText: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  content: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  table: {
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  deckText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
  },
  status: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
    minHeight: 40,
  },
  safe: {
    padding: theme.spacing.md,
    borderRadius: theme.radii.r12,
    backgroundColor: theme.locationPanel.casino,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.cardBorderSubtle,
    gap: theme.spacing.sm,
  },
  safeSelected: {
    borderColor: theme.colors.gold,
    borderWidth: theme.borderWidths.thick,
  },
  safeClosed: {
    opacity: 0.6,
  },
  safeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  safeName: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  safeStatus: {
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 1.2,
  },
  safeStatusPaid: {
    color: theme.colors.gold,
  },
  safeStatusJammed: {
    color: theme.colors.errorRed,
  },
  ladder: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  tumbler: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.r6,
    backgroundColor: theme.colors.xpTrack,
  },
  tumblerClicked: {
    backgroundColor: theme.colors.gold,
  },
  tumblerText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
  },
  tumblerTextClicked: {
    color: theme.colors.cardText,
  },
  safeBag: {
    color: theme.colors.textBody,
    fontSize: theme.fontSizes.sm,
  },
  dock: {
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
    borderTopWidth: theme.borderWidths.thin,
    borderTopColor: theme.colors.cardBorderSubtle,
    backgroundColor: theme.locationPanel.casino,
  },
  actionRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  btnPrimary: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radii.r12,
    backgroundColor: theme.colors.gold,
  },
  btnPrimaryText: {
    color: theme.colors.cardText,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.black,
  },
  btnSecondary: {
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radii.r12,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
  },
  btnSecondaryText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  btnDisabled: {
    opacity: 0.4,
  },
  tutorialCards: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginVertical: theme.spacing.md,
  },
  tutorialArrow: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.black,
  },
});
