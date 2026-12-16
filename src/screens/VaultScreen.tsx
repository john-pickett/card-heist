import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { HostInstance } from 'react-native';
import { AceModal } from '../components/vault/AceModal';
import { ReckoningHelpModal } from '../components/vault/VaultHelpModal';
import { VaultColumn } from '../components/vault/VaultColumn';
import { useReckoningStore } from '../store/vaultStore';
import { useCrewStore } from '../store/crewStore';
import { useCardSound } from '../hooks/useCardSound';
import { CelebrationOverlay } from '../components/CelebrationOverlay';
import { CoinOrigin } from '../types/celebration';
import { ActTutorialOverlay } from '../components/ActTutorialOverlay';
import { BuffChipBar, BuffChip } from '../components/BuffChipBar';
import { PerkCallout } from '../components/PerkCallout';
import { usePerkCallout } from '../hooks/usePerkCallout';
import { BuffInfoModal, BuffInfo } from '../components/BuffInfoModal';
import { getGear } from '../data/crewGear';
import { gearChipInitials, gearInfo, perkChip, perkInfo } from '../utils/buffInfo';
import { crewMembers } from '../data/crew';
import theme from '../theme';
import { CardBack } from '../components/CardBack';
import { useTableStyles } from '../hooks/useTableStyles';

const SUIT_SYMBOL: Record<string, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};
const RED_SUITS = new Set(['hearts', 'diamonds']);

type DropRect = { x: number; y: number; width: number; height: number };

function pointInRect(x: number, y: number, r: DropRect): boolean {
  return x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;
}

function vaultCoinOrigins(vaultRects: Record<number, DropRect>, screenOffset: { x: number; y: number }): CoinOrigin[] {
  return Object.values(vaultRects).map(rect => ({
    x: rect.x - screenOffset.x + rect.width / 2,
    y: rect.y - screenOffset.y + Math.min(rect.height * 0.25, 90),
  }));
}

const PERFECT_CRACK_COINS = 36;

interface VaultScreenProps {
  onGameEnd: () => void;
  showTutorial: boolean;
  onDismissTutorial: () => void;
}

export function VaultScreen({ onGameEnd, showTutorial, onDismissTutorial }: VaultScreenProps) {
  const styles = useTableStyles(baseStyles, 'bank');
  const [helpVisible, setHelpVisible] = useState(false);
  const [buffInfoVisible, setBuffInfoVisible] = useState(false);
  const { playTap, playLootGain, playLootLoss } = useCardSound();

  // Store reads
  const phase = useReckoningStore((s) => s.phase);
  const deck = useReckoningStore((s) => s.deck);
  const currentCard = useReckoningStore((s) => s.currentCard);
  const vaults = useReckoningStore((s) => s.vaults);
  const exactHits = useReckoningStore((s) => s.exactHits);
  const fuzzyMathActive = useReckoningStore((s) => s.fuzzyMathActive);
  const allInActive = useReckoningStore((s) => s.allInActive);
  const dealPerkIds = [fuzzyMathActive && 'fuzzy-math', allInActive && 'all-in'].filter((id): id is string => !!id);
  const { callout: perkCallout, dismiss: dismissPerkCallout, pulseId: perkPulseId } = usePerkCallout(dealPerkIds);
  const deadlockActive = useReckoningStore((s) => s.deadlockActive);
  const wrenchReady = useReckoningStore((s) => s.wrenchReady);
  const busts = useReckoningStore((s) => s.busts);

  const initGame = useReckoningStore((s) => s.initGame);
  const flipCard = useReckoningStore((s) => s.flipCard);
  const assignCard = useReckoningStore((s) => s.assignCard);
  const standVault = useReckoningStore((s) => s.standVault);

  // Crew
  const activeHeistCrew = useCrewStore((s) => s.activeHeistCrew);

  // Running score from vaults already in play
  const runningScore = useMemo(() => {
    return vaults.reduce((total, v) => {
      if (v.isBusted) return total;
      if (v.sum === v.target) return total + v.sum * 2 * 10;
      return total + v.sum * 10;
    }, 0);
  }, [vaults]);

  // Auto-draw: when returning to dealing after assigning or an ace
  const prevPhaseRef = useRef('idle');
  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = phase;
    if (
      (prev === 'assigning' || prev === 'ace') &&
      phase === 'dealing' &&
      deck.length > 0
    ) {
      const id = setTimeout(flipCard, 300);
      return () => clearTimeout(id);
    }
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Flip animation
  const flipAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (phase === 'assigning' && currentCard !== null) {
      flipAnim.setValue(0);
      Animated.timing(flipAnim, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }).start();
    } else {
      flipAnim.setValue(0);
    }
  }, [phase, currentCard]); // eslint-disable-line react-hooks/exhaustive-deps

  const backScaleX = flipAnim.interpolate({
    inputRange: [0, 0.5],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const frontScaleX = flipAnim.interpolate({
    inputRange: [0.5, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const backOpacity = flipAnim.interpolate({
    inputRange: [0, 0.49, 0.5],
    outputRange: [1, 1, 0],
    extrapolate: 'clamp',
  });

  const frontOpacity = flipAnim.interpolate({
    inputRange: [0.49, 0.5, 1],
    outputRange: [0, 1, 1],
    extrapolate: 'clamp',
  });

  // Drag refs and state (for assigning current card)
  const screenRef = useRef<HostInstance>(null);
  const screenOffsetRef = useRef({ x: 0, y: 0 });
  const dragPan = useRef(new Animated.ValueXY()).current;
  const cardRef = useRef<any>(null);
  const vaultColumnRefs = useRef<(any | null)[]>([null, null, null]);
  const [vaultRects, setVaultRects] = useState<Record<number, DropRect>>({});
  const [isDragging, setIsDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });

  const [holdPerfectFinish, setHoldPerfectFinish] = useState(false);
  const [holdBustEnd, setHoldBustEnd] = useState(false);
  const perfectFinishTriggeredRef = useRef(false);

  useEffect(() => {
    if (phase === 'idle') {
      initGame();
    }
  }, []);

  useEffect(() => {
    if (phase === 'done') {
      if (exactHits === vaults.length) {
        if (perfectFinishTriggeredRef.current) return;

        perfectFinishTriggeredRef.current = true;
        setHoldPerfectFinish(true);
        return;
      }
      if (busts > 0) {
        setHoldBustEnd(true);
        return;
      }
      onGameEnd();
    }
  }, [phase, exactHits, busts, onGameEnd]);

  useEffect(() => {
    if (phase !== 'done') {
      perfectFinishTriggeredRef.current = false;
      setHoldPerfectFinish(false);
      setHoldBustEnd(false);
    }
  }, [phase]);

  const prevVaultsRef = useRef(vaults);
  useEffect(() => {
    const prevVaults = prevVaultsRef.current;
    if (prevVaults !== vaults) {
      for (const vault of vaults) {
        const prev = prevVaults.find((v) => v.id === vault.id);
        if (!prev) continue;

        const bustedNow = !prev.isBusted && vault.isBusted;
        if (bustedNow) {
          playLootLoss();
          continue;
        }

        const hitExactNow = prev.sum !== prev.target && vault.sum === vault.target;
        const stoodNow = !prev.isStood && vault.isStood;
        if (hitExactNow || stoodNow) {
          playLootGain();
        }
      }
    }
    prevVaultsRef.current = vaults;
  }, [vaults, playLootGain, playLootLoss]);

  const canFlip = phase === 'dealing' && currentCard === null;
  const hasCard = currentCard !== null && phase === 'assigning';

  const isRed = currentCard ? RED_SUITS.has(currentCard.suit) : false;
  const symbol = currentCard ? (SUIT_SYMBOL[currentCard.suit] ?? '') : '';
  const tutorialParagraph =
    'Flip from the draw pile, then assign each card to one of the three vaults without busting its target. ' +
    'Exact hits pay double and auto-lock that vault, so balance risk across all columns to maximize gold before the deck or vaults run out.';

  const measureVaultRects = useCallback(() => {
    requestAnimationFrame(() => {
      vaultColumnRefs.current.forEach((ref, idx) => {
        ref?.measureInWindow((x: number, y: number, width: number, height: number) => {
          if (width <= 0) return;
          setVaultRects((prev) => ({ ...prev, [idx]: { x, y, width, height } }));
        });
      });
    });
  }, []);

  const handleDragEnd = useCallback(
    (dropX: number, dropY: number) => {
      setIsDragging(false);
      dragPan.setValue({ x: 0, y: 0 });
      for (const vault of vaults) {
        const rect = vaultRects[vault.id];
        if (!rect || vault.isBusted || vault.isStood) continue;
        if (pointInRect(dropX, dropY, rect)) {
          assignCard(vault.id);
          playTap();
          return;
        }
      }
    },
    [vaultRects, vaults, assignCard, playTap], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const handleDragEndRef = useRef(handleDragEnd);
  useEffect(() => {
    handleDragEndRef.current = handleDragEnd;
  }, [handleDragEnd]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => hasCard,
        onStartShouldSetPanResponderCapture: () => hasCard,
        onMoveShouldSetPanResponder: () => hasCard,
        onMoveShouldSetPanResponderCapture: () => hasCard,
        onPanResponderGrant: () => {
          cardRef.current?.measureInWindow((x: number, y: number) => {
            dragPan.setValue({ x: 0, y: 0 });
            const { x: ox, y: oy } = screenOffsetRef.current;
            setDragOrigin({ x: x - ox, y: y - oy });
            setIsDragging(true);
          });
        },
        onPanResponderMove: Animated.event([null, { dx: dragPan.x, dy: dragPan.y }], {
          useNativeDriver: false,
        }),
        onPanResponderRelease: (_: unknown, g: { moveX: number; moveY: number }) => {
          handleDragEndRef.current(g.moveX, g.moveY);
        },
        onPanResponderTerminate: () => {
          setIsDragging(false);
          dragPan.setValue({ x: 0, y: 0 });
        },
        onPanResponderTerminationRequest: () => false,
      }),
    [hasCard], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ── Derived state ─────────────────────────────────────────────────────────

  const showCurrentCard = phase === 'assigning' && currentCard !== null;
  const showPerfectFinishOverlay = phase === 'done' && exactHits === vaults.length && holdPerfectFinish;

  const assignHint = isDragging
    ? 'Drop on a vault'
    : hasCard
    ? 'Tap a vault — or drag to assign'
    : deck.length === 0
    ? 'Deck empty — stand remaining vaults'
    : 'Tap FLIP CARD to draw';

  return (
    <View
      ref={screenRef}
      style={styles.screen}
      onLayout={() => {
        screenRef.current?.measureInWindow((x, y) => {
          screenOffsetRef.current = { x, y };
        });
      }}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>VAULTS</Text>
        <View style={styles.scoreBadge}>
          <Text style={styles.scoreText}>Gold: {runningScore}</Text>
        </View>
        <TouchableOpacity style={styles.helpBtn} onPress={() => setHelpVisible(true)}>
          <Text style={styles.helpBtnText}>Help</Text>
        </TouchableOpacity>
      </View>

      {/* Buff chip bar */}
      {(() => {
        const chips: BuffChip[] = [];
        if (fuzzyMathActive) chips.push(perkChip('fuzzy-math'));
        if (allInActive) chips.push(perkChip('all-in'));
        if (deadlockActive) chips.push({ id: 'deadlock', icon: '🔐', initials: 'DD', isActive: true, isPassive: true, isDisabled: false, isCrew: true });
        if (wrenchReady) chips.push({ id: 'tension-wrench', icon: getGear('tension-wrench').icon, initials: gearChipInitials('tension-wrench'), isActive: true, isPassive: true, isDisabled: false });
        if (activeHeistCrew.includes('bishop')) chips.push({ id: 'bishop', icon: '♟️', initials: 'BP', isActive: true, isPassive: true, isDisabled: false, isCrew: true });
        if (chips.length === 0) return null;
        return (
          <View style={styles.buffChipBarWrapper}>
            <BuffChipBar chips={chips} onInfoPress={() => setBuffInfoVisible(true)} pulseId={perkPulseId} />
          </View>
        );
      })()}

      {/* Vaults */}
      <View style={styles.vaultsRow} onLayout={measureVaultRects}>
        {vaults.map((vault) => {
          const vaultTerminal = vault.isBusted || vault.isStood;
          const isAssignable = hasCard && !vaultTerminal;
          return (
            <VaultColumn
              key={vault.id}
              ref={(node) => {
                vaultColumnRefs.current[vault.id] = node;
              }}
              vault={vault}
              isAssignable={isAssignable}
              isDragTarget={isDragging && !vaultTerminal}
              onAssign={() => {
                assignCard(vault.id);
                playTap();
              }}
              onStand={() => standVault(vault.id)}
              fuzzyMathActive={fuzzyMathActive}
              deadlockActive={deadlockActive}
            />
          );
        })}
      </View>

      {/* Bottom bar */}
      <View style={styles.bottomBar}>
        <View style={styles.cardSlotArea}>
          <View
            style={styles.cardSlot}
            pointerEvents={hasCard ? 'box-none' : 'none'}
          >
            {/* Back face */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.cardDisplay,
                styles.cardFaceAbsolute,
                { opacity: backOpacity, transform: [{ scaleX: backScaleX }] },
                deck.length === 0 && !hasCard && { opacity: 0.35 },
              ]}
            >
              <CardBack width={72} />
            </Animated.View>

            {/* Front face */}
            <Animated.View
              ref={cardRef}
              {...panResponder.panHandlers}
              style={[
                styles.cardDisplay,
                styles.cardFaceAbsolute,
                { opacity: frontOpacity, transform: [{ scaleX: frontScaleX }] },
                isDragging && { opacity: 0 },
              ]}
            >
              {showCurrentCard && currentCard && (
                <>
                  <Text style={[styles.cardRank, isRed && styles.red]}>
                    {currentCard.rank}
                  </Text>
                  <Text style={[styles.cardSuit, isRed && styles.red]}>{symbol}</Text>
                </>
              )}
            </Animated.View>

          </View>

          <Text style={styles.assignHint}>{assignHint}</Text>
        </View>

        {holdBustEnd ? (
          <TouchableOpacity
            style={styles.flipBtn}
            onPress={onGameEnd}
            activeOpacity={0.85}
          >
            <Text style={styles.flipBtnText}>Continue →</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.flipBtn, !canFlip && styles.flipBtnDisabled]}
            onPress={canFlip ? flipCard : undefined}
            activeOpacity={canFlip ? 0.75 : 1}
          >
            <Text style={styles.flipBtnText}>
              {deck.length === 0 ? 'DECK EMPTY' : 'FLIP CARD'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Ghost card for current card drag */}
      {isDragging && currentCard && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ghostCard,
            {
              left: dragOrigin.x,
              top: dragOrigin.y,
              width: 72,
              height: 95,
              transform: dragPan.getTranslateTransform(),
            },
          ]}
        >
          <Text style={[styles.cardRank, isRed && styles.red]}>{currentCard.rank}</Text>
          <Text style={[styles.cardSuit, isRed && styles.red]}>{symbol}</Text>
        </Animated.View>
      )}

      {showPerfectFinishOverlay && (
        <CelebrationOverlay
          title="PERFECT CRACK"
          body="Exact hit on all three vaults!"
          origins={vaultCoinOrigins(vaultRects, screenOffsetRef.current)}
          coins={PERFECT_CRACK_COINS}
          onContinue={() => {
            setHoldPerfectFinish(false);
            onGameEnd();
          }}
        />
      )}

      <AceModal />
      <ReckoningHelpModal visible={helpVisible} onClose={() => setHelpVisible(false)} />
      {buffInfoVisible && (() => {
        const buffList: BuffInfo[] = [
          ...(fuzzyMathActive ? [perkInfo('fuzzy-math')] : []),
          ...(allInActive ? [perkInfo('all-in')] : []),
        ];
        const CREW_CHIPS: { id: 'deadlock' | 'bishop'; icon: string; initials: string; show: boolean }[] = [
          { id: 'bishop',   icon: '♟️', initials: 'BP', show: activeHeistCrew.includes('bishop') },
          { id: 'deadlock', icon: '🔐', initials: 'DD', show: deadlockActive },
        ];
        CREW_CHIPS.forEach(({ id, icon, initials, show }) => {
          if (show) {
            const member = crewMembers.find(c => c.id === id)!;
            buffList.push({ icon, initials, name: member.nickname, effect: member.effect, label: 'crew' });
          }
        });
        if (wrenchReady) buffList.push(gearInfo('tension-wrench'));
        return <BuffInfoModal visible actTitle="Vaults" buffList={buffList} onClose={() => setBuffInfoVisible(false)} />;
      })()}
      {showTutorial && (
        <ActTutorialOverlay
          title="Act 2 Tutorial: Crack the Vaults"
          paragraph={tutorialParagraph}
          onDismiss={onDismissTutorial}
        >
          <Image
            source={require('../../assets/images/vaults.png')}
            style={styles.tutorialImage}
            resizeMode="contain"
          />
        </ActTutorialOverlay>
      )}
      <PerkCallout callout={perkCallout} onDismiss={dismissPerkCallout} />
    </View>
  );
}

const baseStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bgPrimary,
    overflow: 'visible',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.ten,
    paddingBottom: theme.spacing.sm,
    gap: theme.spacing.ten,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
    flex: 1,
  },
  buffChipBarWrapper: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.xs,
  },
  scoreBadge: {
    backgroundColor: theme.colors.greenPrimary,
    borderRadius: theme.radii.r8,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.three,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderStrong,
  },
  scoreText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.bold,
  },
  helpBtn: {
    backgroundColor: theme.colors.borderLight,
    borderRadius: theme.radii.r8,
    paddingHorizontal: theme.spacing.ten,
    paddingVertical: theme.spacing.xs,
  },
  helpBtnText: {
    color: theme.colors.text75,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.bold,
  },
  vaultsRow: {
    flex: 1,
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.six,
    paddingTop: theme.spacing.xs,
    paddingBottom: theme.spacing.xs,
  },
  bottomBar: {
    backgroundColor: theme.colors.bgPanel,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderFaint,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
    alignItems: 'center',
    gap: theme.spacing.ten,
  },
  cardSlotArea: {
    alignItems: 'center',
    gap: theme.spacing.six,
  },
  cardSlot: {
    width: 72,
    height: 95,
  },
  cardFaceAbsolute: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  cardDisplay: {
    backgroundColor: theme.colors.cardFace,
    borderRadius: theme.radii.md,
    width: 72,
    height: 95,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
  cardRank: {
    fontSize: theme.fontSizes.xxl2,
    fontWeight: theme.fontWeights.black,
    color: theme.colors.cardText,
  },
  cardSuit: {
    fontSize: theme.fontSizes.title,
    color: theme.colors.cardText,
    marginTop: -2,
  },
  red: {
    color: theme.colors.red,
  },
  assignHint: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.s,
    fontStyle: 'italic',
  },
  flipBtn: {
    backgroundColor: theme.colors.greenPrimary,
    borderRadius: theme.radii.r12,
    paddingVertical: theme.spacing.fourteen,
    paddingHorizontal: theme.spacing.forty,
    alignItems: 'center',
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
  },
  flipBtnDisabled: {
    backgroundColor: theme.colors.borderFaint,
    borderColor: theme.colors.borderSubtle,
  },
  flipBtnText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.subtitle,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 1,
  },
  ghostCard: {
    position: 'absolute',
    zIndex: 9999,
    elevation: 50,
    backgroundColor: theme.colors.cardFace,
    borderRadius: theme.radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  snapTopRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: theme.spacing.ten,
    marginBottom: theme.spacing.sm,
  },
  snapPile: {
    width: 34,
    height: 46,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardBack,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderBright,
  },
  snapCard: {
    width: 34,
    height: 46,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.cardFace,
    alignItems: 'center',
    justifyContent: 'center',
  },
  snapCardRank: {
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.black,
    color: theme.colors.cardText,
  },
  snapCardSuit: {
    fontSize: theme.fontSizes.caption,
    color: theme.colors.cardText,
    marginTop: -2,
  },
  snapVaultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: theme.spacing.six,
  },
  snapVault: {
    flex: 1,
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.r8,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderFaint,
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
  },
  snapVaultLabel: {
    color: theme.colors.textDim,
    fontSize: theme.fontSizes.caption,
    fontWeight: theme.fontWeights.bold,
    textTransform: 'uppercase',
  },
  snapVaultTarget: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.m,
    fontWeight: theme.fontWeights.black,
  },
  tutorialImage: {
    width: '100%',
    height: '100%',
  },
});
