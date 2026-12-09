import { useInsideContact } from '../hooks/useInsideContact';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { HostInstance } from 'react-native';
import { useSneakInStore } from '../store/sneakInStore';
import { useHeistInventory } from '../hooks/useHeistInventory';
import { useCrewStore } from '../store/crewStore';
import {
  AreaId,
  AREA_ICONS,
  AREA_LABELS,
  CardSource,
  SneakInCard,
} from '../types/sneakin';
import { SneakInHelpModal } from '../components/SneakInHelpModal';
import { BuffChipBar, BuffChip } from '../components/BuffChipBar';
import { BuffInfoModal, BuffInfo } from '../components/BuffInfoModal';
import { MARKET_ITEMS } from '../data/marketItems';
import { crewMembers } from '../data/crew';
import { useCardSound } from '../hooks/useCardSound';
import { ActTutorialOverlay } from '../components/ActTutorialOverlay';
import theme from '../theme';
import { useTableStyles } from '../hooks/useTableStyles';

const SUIT_SYMBOL: Record<string, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};
const RED_SUITS = new Set(['hearts', 'diamonds']);
const AREA_IDS: AreaId[] = [0, 1, 2, 3];

type DropRect = { x: number; y: number; width: number; height: number };

type ActiveDrag = {
  card: SneakInCard;
  source: CardSource;
  startX: number; // card top-left in screen-container local coords
  startY: number;
  width: number;
  height: number;
};

const TOTAL_TIME_MS = 120_000;

function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const t = Math.floor((ms % 1000) / 100);
  return `${m}:${String(s).padStart(2, '0')}.${t}`;
}

function pointInRect(x: number, y: number, rect: DropRect): boolean {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

// ---------------------------------------------------------------------------
// DraggableCard — writes directly to a screen-level dragPan ValueXY so the
// ghost card (rendered at the screen root) can float above everything.
// ---------------------------------------------------------------------------

interface DraggableCardProps {
  card: SneakInCard;
  source: CardSource;
  style: object;
  isDragging: boolean; // true → hide this card (ghost is shown instead)
  dragPan: Animated.ValueXY; // screen-level pan shared with ghost
  onDragStart: (
    card: SneakInCard,
    source: CardSource,
    screenX: number,
    screenY: number,
    w: number,
    h: number,
  ) => void;
  onDragEnd: (dropX: number, dropY: number) => void;
  children: React.ReactNode;
}

function DraggableCard({
  card,
  source,
  style,
  isDragging,
  dragPan,
  onDragStart,
  onDragEnd,
  children,
}: DraggableCardProps) {
  const styles = useTableStyles(baseStyles, 'bank');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cardRef = useRef<any>(null);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        onPanResponderGrant: () => {
          cardRef.current?.measureInWindow(
            (x: number, y: number, w: number, h: number) => {
              dragPan.setValue({ x: 0, y: 0 });
              onDragStart(card, source, x, y, w, h);
            },
          );
        },
        onPanResponderMove: Animated.event([null, { dx: dragPan.x, dy: dragPan.y }], {
          useNativeDriver: false,
        }),
        onPanResponderRelease: (_: unknown, g: { moveX: number; moveY: number }) => {
          onDragEnd(g.moveX, g.moveY);
        },
        onPanResponderTerminate: () => {
          onDragEnd(-1, -1); // -1 signals a cancelled drag
        },
        onPanResponderTerminationRequest: () => false, // never yield the gesture
      }),
    // dragPan is a stable ref — intentionally omitted from deps.
    // onDragStart is stable (empty useCallback deps).
    // onDragEnd is stable (only depends on dragPan + zustand stable fns).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [card.instanceId, source, onDragStart, onDragEnd],
  );

  return (
    <Animated.View
      ref={cardRef}
      {...panResponder.panHandlers}
      style={[style, isDragging && { opacity: 0 }]}
    >
      {children}
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

interface Props {
  onGameEnd: () => void;
  onCancelHeist: () => void;
  showTutorial: boolean;
  onDismissTutorial: () => void;
}

export function SneakInScreen({ onGameEnd, onCancelHeist, showTutorial, onDismissTutorial }: Props) {
  const styles = useTableStyles(baseStyles, 'bank');
  const phase = useSneakInStore(s => s.phase);
  const contact = useInsideContact(phase === 'idle', useSneakInStore(s => s.redeal));
  const hand = useSneakInStore(s => s.hand);
  const areas = useSneakInStore(s => s.areas);
  const startTime = useSneakInStore(s => s.startTime);
  const endTime = useSneakInStore(s => s.endTime);
  const timeBonusMs = useSneakInStore(s => s.timeBonusMs);
  const insideTipHint = useSneakInStore(s => s.insideTipHint);
  const blueprintHint = useSneakInStore(s => s.blueprintHint);
  const knucklesHints = useSneakInStore(s => s.knucklesHints);
  const freezeUntilMs = useSneakInStore(s => s.freezeUntilMs);
  const moveCard = useSneakInStore(s => s.moveCard);
  const returnAreaToHand = useSneakInStore(s => s.returnAreaToHand);
  const returnAllToHand = useSneakInStore(s => s.returnAllToHand);
  const timeoutGame = useSneakInStore(s => s.timeoutGame);
  const { activateFalseAlarm, activateInsideTip, clearInsideTipHint, activatePeekBlueprint, clearBlueprintHint, activateTimeFreeze, endTimeFreeze, activateQuickFingers } = useSneakInStore.getState();

  const activeHeistCrew = useCrewStore(s => s.activeHeistCrew);

  const { items: inventoryItems, removeItem } = useHeistInventory();

  const falseAlarmQty = inventoryItems.find(e => e.itemId === 'false-alarm')?.quantity ?? 0;
  const insideTipQty = inventoryItems.find(e => e.itemId === 'inside-tip')?.quantity ?? 0;
  const timeFreezeQty = inventoryItems.find(e => e.itemId === 'time-freeze')?.quantity ?? 0;
  const blueprintQty = inventoryItems.find(e => e.itemId === 'peek-blueprint')?.quantity ?? 0;
  const quickFingersQty = inventoryItems.find(e => e.itemId === 'quick-fingers')?.quantity ?? 0;
  const bonusCutActive = useSneakInStore(s => s.bonusCutActive);

  const [helpVisible, setHelpVisible] = useState(false);
  const [buffInfoVisible, setBuffInfoVisible] = useState(false);
  const [pickingHintArea, setPickingHintArea] = useState(false);
  const [pickingBlueprintArea, setPickingBlueprintArea] = useState(false);
  const [pickingQuickFingersArea, setPickingQuickFingersArea] = useState(false);
  const { playTap } = useCardSound();

  // --- Screen-level drag state ---
  const dragPan = useRef(new Animated.ValueXY()).current;
  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
  // Ref so onDragEnd callback (inside useMemo) always sees the latest value
  const activeDragRef = useRef<ActiveDrag | null>(null);
  useEffect(() => {
    activeDragRef.current = activeDrag;
  }, [activeDrag]);

  // Offset of the screen root view in window coords — used to convert
  // measureInWindow (window-relative) to local position for the ghost card.
  const screenRef = useRef<HostInstance>(null);
  const screenOffsetRef = useRef({ x: 0, y: 0 });

  // --- Drop-target measurement ---
  const areaRefs = useRef<Partial<Record<AreaId, HostInstance | null>>>({});
  const handDropRef = useRef<HostInstance | null>(null);
  const dockRef = useRef<HostInstance | null>(null);

  const [areaRects, setAreaRects] = useState<Partial<Record<AreaId, DropRect>>>({});
  const [handRect, setHandRect] = useState<DropRect | null>(null);
  const [dockRect, setDockRect] = useState<DropRect | null>(null);

  const measureDropTargets = useCallback(() => {
    AREA_IDS.forEach(id => {
      const ref = areaRefs.current[id];
      if (!ref) return;
      ref.measureInWindow((x, y, width, height) => {
        if (width <= 0 || height <= 0) return;
        setAreaRects(prev => ({ ...prev, [id]: { x, y, width, height } }));
      });
    });

    if (handDropRef.current) {
      handDropRef.current.measureInWindow((x, y, width, height) => {
        if (width <= 0 || height <= 0) return;
        setHandRect({ x, y, width, height });
      });
    }

    if (dockRef.current) {
      dockRef.current.measureInWindow((x, y, width, height) => {
        if (width <= 0 || height <= 0) return;
        setDockRect({ x, y, width, height });
      });
    }
  }, []);

  const scheduleMeasure = useCallback(() => {
    requestAnimationFrame(() => {
      measureDropTargets();
    });
  }, [measureDropTargets]);

  const effectiveTotalMs = TOTAL_TIME_MS + timeBonusMs;
  const warningThresholdMs = effectiveTotalMs * (30_000 / 120_000);
  const dangerThresholdMs  = effectiveTotalMs * (10_000 / 120_000);

  // Force re-render every 100 ms while the timer is running; also check for timeout.
  const [, tick] = useState(0);
  useEffect(() => {
    if (phase !== 'playing') return;
    const interval = setInterval(() => {
      tick(n => n + 1);
      const now = Date.now();
      if (freezeUntilMs !== null && now >= freezeUntilMs) {
        endTimeFreeze();
        return;
      }
      if (!freezeUntilMs && startTime && now - startTime >= effectiveTotalMs) {
        timeoutGame();
      }
    }, 100);
    return () => clearInterval(interval);
  }, [phase, startTime, timeoutGame, effectiveTotalMs, freezeUntilMs, endTimeFreeze]);

  useEffect(() => {
    scheduleMeasure();
  }, [areas, hand, scheduleMeasure]);

  const isFrozen = freezeUntilMs !== null && Date.now() < freezeUntilMs;
  const effectiveNow = isFrozen ? freezeUntilMs! - 15_000 : (endTime ?? Date.now());
  const elapsedMs = startTime ? effectiveNow - startTime : 0;
  const freezeRemainingMs = isFrozen ? Math.max(0, freezeUntilMs! - Date.now()) : 0;
  const remainingMs = Math.max(0, effectiveTotalMs - elapsedMs);
  const solvedCount = areas.filter(a => a.isSolved).length;

  // Keep resolveDropTarget in a ref so handleDragEnd stays stable even when
  // measured rects update mid-drag.
  const resolveDropTarget = useCallback(
    (dropX: number, dropY: number): CardSource | null => {
      for (const id of AREA_IDS) {
        const rect = areaRects[id];
        const area = areas[id];
        if (!rect) continue;
        if (!area.isUnlocked || area.cards.length >= 3) continue;
        if (pointInRect(dropX, dropY, rect)) return id;
      }
      if (dockRect && pointInRect(dropX, dropY, dockRect)) return 'hand';
      if (handRect && pointInRect(dropX, dropY, handRect)) return 'hand';
      return null;
    },
    [areaRects, areas, dockRect, handRect],
  );
  const resolveDropTargetRef = useRef(resolveDropTarget);
  useEffect(() => {
    resolveDropTargetRef.current = resolveDropTarget;
  }, [resolveDropTarget]);

  // Stable: only depends on dragPan (stable) and zustand's moveCard (stable)
  const handleDragStart = useCallback(
    (
      card: SneakInCard,
      source: CardSource,
      screenX: number,
      screenY: number,
      w: number,
      h: number,
    ) => {
      const { x: ox, y: oy } = screenOffsetRef.current;
      setActiveDrag({
        card,
        source,
        startX: screenX - ox,
        startY: screenY - oy,
        width: w,
        height: h,
      });
    },
    [],
  );

  const handleDragEnd = useCallback(
    (dropX: number, dropY: number) => {
      const drag = activeDragRef.current;
      if (!drag) return;
      setActiveDrag(null);
      dragPan.setValue({ x: 0, y: 0 });
      if (dropX < 0) return; // terminated / cancelled
      const target = resolveDropTargetRef.current(dropX, dropY);
      if (target !== null && target !== drag.source) {
        moveCard(drag.card, drag.source, target);
        if (typeof target === 'number') playTap();
      }
    },
    [dragPan, moveCard, playTap],
  );

  const hasAnyReturnable = areas.some(a => a.isUnlocked && a.cards.length > 0);

  const rows = [areas.slice(0, 2), areas.slice(2, 4)];
  const handRows = [hand.slice(0, 5), hand.slice(5, 10)].filter(row => row.length > 0);
  const tutorialParagraph =
    'Drag cards from your hand into unlocked areas and match each target sum to crack every zone. Each zone requires two or three cards (no more and no less!).' +
    ' You can move cards back and forth to fix mistakes, but the timer never stops, so solve all four quickly to lock in the best bonus.';

  useEffect(() => {
    if (phase === 'done' || phase === 'timeout') onGameEnd();
  }, [phase, onGameEnd]);

  return (
    <View
      ref={screenRef}
      style={styles.screen}
      onLayout={() => {
        screenRef.current?.measureInWindow((x, y) => {
          screenOffsetRef.current = { x, y };
        });
        scheduleMeasure();
      }}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>SNEAK IN</Text>
        <View style={[
          styles.timerBadge,
          isFrozen ? styles.timerBadgeFrozen :
            (remainingMs <= warningThresholdMs && styles.timerBadgeWarning),
          !isFrozen && remainingMs <= dangerThresholdMs && styles.timerBadgeDanger,
        ]}>
          <Text style={[
            styles.timerText,
            isFrozen ? styles.timerTextFrozen :
              (remainingMs <= warningThresholdMs && styles.timerTextWarning),
            !isFrozen && remainingMs <= dangerThresholdMs && styles.timerTextDanger,
          ]}>
            {isFrozen ? `🧊 ${formatTime(elapsedMs)}` : formatTime(remainingMs)}
          </Text>
        </View>
        {isFrozen && (
          <View style={styles.freezeCountdownBadge}>
            <Text style={styles.freezeCountdownText}>+{formatTime(freezeRemainingMs)}</Text>
          </View>
        )}
        <View style={styles.progressBadge}>
          <Text style={styles.progressText}>{solvedCount}/4</Text>
        </View>
        <TouchableOpacity style={styles.helpBtn} onPress={() => setHelpVisible(true)}>
          <Text style={styles.helpBtnText}>Help</Text>
        </TouchableOpacity>
      </View>

      {(() => {
        const chips: BuffChip[] = [];
        if (insideTipQty > 0) chips.push({ id: 'inside-tip', icon: '🕵️', initials: 'IT', isActive: pickingHintArea, isPassive: false, isDisabled: false, onPress: () => setPickingHintArea(v => !v) });
        if (falseAlarmQty > 0) chips.push({ id: 'false-alarm', icon: '🚨', initials: 'FA', isActive: false, isPassive: false, isDisabled: false, onPress: () => { activateFalseAlarm(); removeItem('false-alarm'); } });
        if (timeFreezeQty > 0) chips.push({ id: 'time-freeze', icon: '🧊', initials: 'TF', isActive: false, isPassive: false, isDisabled: isFrozen, onPress: () => { if (!isFrozen) { activateTimeFreeze(); removeItem('time-freeze'); } } });
        if (blueprintQty > 0) chips.push({ id: 'peek-blueprint', icon: '🗺️', initials: 'PB', isActive: pickingBlueprintArea, isPassive: false, isDisabled: false, onPress: () => setPickingBlueprintArea(v => !v) });
        if (quickFingersQty > 0) chips.push({ id: 'quick-fingers', icon: '🖐️', initials: 'QF', isActive: pickingQuickFingersArea, isPassive: false, isDisabled: false, onPress: () => setPickingQuickFingersArea(v => !v) });
        if (bonusCutActive) chips.push({ id: 'bonus-cut', icon: '💰', initials: 'BC', isActive: true, isPassive: true, isDisabled: false });
        if (contact.chip) chips.push(contact.chip);
        if (activeHeistCrew.includes('knuckles')) chips.push({ id: 'knuckles', icon: '🤜', initials: 'KN', isActive: true, isPassive: true, isDisabled: false, isCrew: true });
        if (activeHeistCrew.includes('tico')) chips.push({ id: 'tico', icon: '⏱️', initials: 'TC', isActive: true, isPassive: true, isDisabled: false, isCrew: true });
        if (chips.length === 0) return null;
        return (
          <View style={styles.buffChipBarWrapper}>
            <BuffChipBar chips={chips} onInfoPress={() => setBuffInfoVisible(true)} />
          </View>
        );
      })()}

      {/* Areas grid */}
      <View style={styles.areasGrid} onLayout={scheduleMeasure}>
        {rows.map((row, rowIdx) => (
          <View key={rowIdx} style={styles.areasRow}>
            {row.map(area => {
              const locked = !area.isUnlocked;
              const active = area.isUnlocked && !area.isSolved;
              const cardSum = area.cards.reduce(
                (s, sc) => s + parseInt(sc.card.rank, 10),
                0,
              );
              const isDragTarget =
                activeDrag !== null &&
                area.isUnlocked &&
                !area.isSolved &&
                area.cards.length < 3 &&
                activeDrag.source !== area.id;

              return (
                <View
                  key={area.id}
                  ref={node => {
                    areaRefs.current[area.id] = node;
                  }}
                  onLayout={scheduleMeasure}
                  style={[
                    styles.areaCard,
                    active && styles.areaCardActive,
                    area.isSolved && styles.areaCardSolved,
                    locked && styles.areaCardLocked,
                    isDragTarget && styles.areaCardDropTarget,
                  ]}
                >
                  <View pointerEvents="none" style={styles.areaBackgroundLayer}>
                    <Text style={[styles.areaIcon, locked && styles.dimmed]}>
                      {AREA_ICONS[area.id]}
                    </Text>
                  </View>

                  {area.isUnlocked && area.cards.length > 0 && !activeDrag && (
                    <TouchableOpacity
                      style={styles.areaReturnBtn}
                      onPress={() => returnAreaToHand(area.id)}
                      hitSlop={8}
                    >
                      <Text style={styles.areaReturnBtnText}>↩</Text>
                    </TouchableOpacity>
                  )}

                  <View style={styles.areaTopContent}>
                    <Text style={[styles.areaLabel, locked && styles.dimmed]}>
                      {AREA_LABELS[area.id].toUpperCase()}
                    </Text>

                    {locked ? (
                      <Text style={styles.lockedLabel}>LOCKED</Text>
                    ) : !area.isSolved ? (
                      <View style={styles.targetRow}>
                        <Text style={styles.targetValue}>{area.target}</Text>
                      </View>
                    ) : null}
                  </View>

                  {!locked && (
                    <View style={styles.areaBottomContent}>
                      <View style={styles.cardsZone}>
                        <View style={styles.cardsRow}>
                          {area.cards.map(sc => {
                            const red = RED_SUITS.has(sc.card.suit);
                            return (
                              <DraggableCard
                                key={sc.instanceId}
                                card={sc}
                                source={area.id}
                                style={styles.chip}
                                isDragging={activeDrag?.card.instanceId === sc.instanceId}
                                dragPan={dragPan}
                                onDragStart={handleDragStart}
                                onDragEnd={handleDragEnd}
                              >
                                <Text style={[styles.chipRank, red && styles.red]}>
                                  {sc.card.rank}
                                </Text>
                                <Text style={[styles.chipSuit, red && styles.red]}>
                                  {SUIT_SYMBOL[sc.card.suit]}
                                </Text>
                              </DraggableCard>
                            );
                          })}
                        </View>

                        {area.cards.length > 0 && (
                          <Text
                            style={[
                              styles.sumText,
                              area.isSolved && styles.sumTextSolved,
                            ]}
                          >
                            {area.isSolved ? `${area.target} Done ✓` : `${cardSum} of ${area.target}`}
                          </Text>
                        )}
                      </View>

                      {area.failedCombos.length > 0 && (
                        <View style={styles.failedCombosSection}>
                          <Text style={styles.failedCombosLabel}>Tried</Text>
                          {area.failedCombos.map((combo, idx) => (
                            <View key={idx} style={styles.failedComboRow}>
                              {combo.map(sc => {
                                const red = RED_SUITS.has(sc.card.suit);
                                return (
                                  <View key={sc.instanceId} style={styles.failedChip}>
                                    <Text style={[styles.failedChipText, red && styles.failedChipRed]}>
                                      {sc.card.rank}
                                    </Text>
                                  </View>
                                );
                              })}
                              <Text style={styles.failedComboSum}>
                                ={combo.reduce((s, sc) => s + parseInt(sc.card.rank, 10), 0)}
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  )}

                  {insideTipHint && insideTipHint.areaId === area.id && !area.isSolved && (
                    <View style={styles.hintGhostOverlay} pointerEvents="none">
                      <View style={[styles.hintGhostCard, styles.hintGhostCardGold]}>
                        <Text style={[styles.hintGhostRank, RED_SUITS.has(insideTipHint.card.card.suit) && styles.hintGhostTextRed]}>
                          {insideTipHint.card.card.rank}
                        </Text>
                        <Text style={[styles.hintGhostSuit, RED_SUITS.has(insideTipHint.card.card.suit) && styles.hintGhostTextRed]}>
                          {SUIT_SYMBOL[insideTipHint.card.card.suit]}
                        </Text>
                      </View>
                    </View>
                  )}

                  {knucklesHints?.[area.id] != null &&
                    area.isUnlocked &&
                    !area.isSolved &&
                    insideTipHint?.areaId !== area.id && (
                    <View style={styles.hintGhostOverlay} pointerEvents="none">
                      <View style={[styles.hintGhostCard, styles.hintGhostCardGold]}>
                        <Text style={[styles.hintGhostRank, RED_SUITS.has(knucklesHints[area.id]!.card.suit) && styles.hintGhostTextRed]}>
                          {knucklesHints[area.id]!.card.rank}
                        </Text>
                        <Text style={[styles.hintGhostSuit, RED_SUITS.has(knucklesHints[area.id]!.card.suit) && styles.hintGhostTextRed]}>
                          {SUIT_SYMBOL[knucklesHints[area.id]!.card.suit]}
                        </Text>
                      </View>
                    </View>
                  )}

                  {blueprintHint && blueprintHint.areaId === area.id && !area.isSolved && (
                    <View style={styles.hintGhostOverlay} pointerEvents="none">
                      {blueprintHint.cards.map(bc => {
                        const red = RED_SUITS.has(bc.card.suit);
                        return (
                          <View key={bc.instanceId} style={[styles.hintGhostCard, styles.hintGhostCardBlue]}>
                            <Text style={[styles.hintGhostRank, red && styles.hintGhostTextRed]}>{bc.card.rank}</Text>
                            <Text style={[styles.hintGhostSuit, red && styles.hintGhostTextRed]}>{SUIT_SYMBOL[bc.card.suit]}</Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </View>

      {/* Dock / hand */}
      <View ref={dockRef} style={styles.dock} onLayout={scheduleMeasure}>
        <Text style={styles.dockHint}>
          {phase === 'idle'
            ? 'Drag a card into an unlocked area to start the clock'
            : 'Drag cards between areas or back to your hand'}
        </Text>

        {(phase === 'playing' || phase === 'idle') && (
          <View style={styles.toolbar}>
            <View style={styles.toolbarLeft}>
              {phase === 'idle' && (
                <TouchableOpacity
                  style={[styles.toolbarBtn, styles.cancelHeistBtn]}
                  onPress={onCancelHeist}
                >
                  <Text style={styles.toolbarBtnText}>Cancel Heist</Text>
                </TouchableOpacity>
              )}
            </View>
            <View style={styles.toolbarRight}>
              <TouchableOpacity
                style={[styles.toolbarBtn, (!hasAnyReturnable || !!activeDrag) && styles.toolbarBtnDisabled]}
                disabled={!hasAnyReturnable || !!activeDrag}
                onPress={returnAllToHand}
              >
                <Text style={[styles.toolbarBtnText, (!hasAnyReturnable || !!activeDrag) && styles.toolbarBtnTextDisabled]}>
                  ↩ Return All
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View ref={handDropRef} onLayout={scheduleMeasure} style={styles.handDropZone}>
          {hand.length === 0 ? (
            <Text style={styles.emptyHand}>All cards placed</Text>
          ) : (
            <View style={styles.handGrid}>
              {handRows.map((row, rowIndex) => (
                <View key={`hand-row-${rowIndex}`} style={styles.handRow}>
                  {row.map(sc => {
                    const red = RED_SUITS.has(sc.card.suit);
                    return (
                      <DraggableCard
                        key={sc.instanceId}
                        card={sc}
                        source="hand"
                        style={styles.handCard}
                        isDragging={activeDrag?.card.instanceId === sc.instanceId}
                        dragPan={dragPan}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                      >
                        <Text style={[styles.handRank, red && styles.red]}>
                          {sc.card.rank}
                        </Text>
                        <Text style={[styles.handSuit, red && styles.red]}>
                          {SUIT_SYMBOL[sc.card.suit]}
                        </Text>
                      </DraggableCard>
                    );
                  })}
                </View>
              ))}
            </View>
          )}
        </View>
      </View>

      {pickingBlueprintArea && (
        <View style={styles.hintPickerOverlay}>
          <Text style={styles.hintPickerTitle}>Choose an area to reveal all cards:</Text>
          {AREA_IDS.map(areaId => (
            <TouchableOpacity
              key={areaId}
              style={styles.hintPickerCard}
              onPress={() => {
                activatePeekBlueprint(areaId);
                removeItem('peek-blueprint');
                setPickingBlueprintArea(false);
              }}
            >
              <Text style={styles.hintPickerCardIcon}>{AREA_ICONS[areaId]}</Text>
              <Text style={styles.hintPickerCardLabel}>{AREA_LABELS[areaId]}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[styles.hintPickerCard, styles.hintPickerCancel]}
            onPress={() => setPickingBlueprintArea(false)}
          >
            <Text style={styles.hintPickerCancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      )}

      {pickingHintArea && (
        <View style={styles.hintPickerOverlay}>
          <Text style={styles.hintPickerTitle}>Choose an area to reveal a hint:</Text>
          {AREA_IDS.map(areaId => (
            <TouchableOpacity
              key={areaId}
              style={styles.hintPickerCard}
              onPress={() => {
                activateInsideTip(areaId);
                removeItem('inside-tip');
                setPickingHintArea(false);
              }}
            >
              <Text style={styles.hintPickerCardIcon}>{AREA_ICONS[areaId]}</Text>
              <Text style={styles.hintPickerCardLabel}>{AREA_LABELS[areaId]}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[styles.hintPickerCard, styles.hintPickerCancel]}
            onPress={() => setPickingHintArea(false)}
          >
            <Text style={styles.hintPickerCancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      )}

      {pickingQuickFingersArea && (
        <View style={styles.hintPickerOverlay}>
          <Text style={styles.hintPickerTitle}>Choose an area to instantly solve:</Text>
          {AREA_IDS.map(areaId => (
            <TouchableOpacity
              key={areaId}
              style={styles.hintPickerCard}
              onPress={() => {
                activateQuickFingers(areaId);
                removeItem('quick-fingers');
                setPickingQuickFingersArea(false);
              }}
            >
              <Text style={styles.hintPickerCardIcon}>{AREA_ICONS[areaId]}</Text>
              <Text style={styles.hintPickerCardLabel}>{AREA_LABELS[areaId]}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[styles.hintPickerCard, styles.hintPickerCancel]}
            onPress={() => setPickingQuickFingersArea(false)}
          >
            <Text style={styles.hintPickerCancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      )}

      <SneakInHelpModal visible={helpVisible} onClose={() => setHelpVisible(false)} />
      {buffInfoVisible && (() => {
        const ACT_ONE_IDS = ['inside-tip', 'false-alarm', 'time-freeze', 'peek-blueprint', 'quick-fingers', 'bonus-cut'];
        const INITIALS: Record<string, string> = { 'inside-tip': 'IT', 'false-alarm': 'FA', 'time-freeze': 'TF', 'peek-blueprint': 'PB', 'quick-fingers': 'QF', 'bonus-cut': 'BC' };
        const ownedIds = new Set(inventoryItems.filter(e => e.quantity > 0).map(e => e.itemId));
        const buffList: BuffInfo[] = MARKET_ITEMS
          .filter(item =>
            ACT_ONE_IDS.includes(item.id) &&
            ownedIds.has(item.id) &&
            (item.type !== 'perk' || bonusCutActive)
          )
          .map(item => ({ icon: item.icon, initials: INITIALS[item.id], name: item.title, effect: item.effect, label: item.type === 'perk' ? 'perk' as const : undefined }));
        const CREW_CHIPS: { id: 'knuckles' | 'tico'; icon: string; initials: string }[] = [
          { id: 'knuckles', icon: '🤜', initials: 'KN' },
          { id: 'tico',     icon: '⏱️', initials: 'TC' },
        ];
        if (contact.info) buffList.push(contact.info);
        CREW_CHIPS.forEach(({ id, icon, initials }) => {
          if (activeHeistCrew.includes(id)) {
            const member = crewMembers.find(c => c.id === id)!;
            buffList.push({ icon, initials, name: member.nickname, effect: member.effect, label: 'crew' });
          }
        });
        return <BuffInfoModal visible actTitle="Sneak In" buffList={buffList} onClose={() => setBuffInfoVisible(false)} />;
      })()}

      {/* Ghost card — rendered last so it paints above everything */}
      {activeDrag &&
        (() => {
          const { card, startX, startY, width, height } = activeDrag;
          const red = RED_SUITS.has(card.card.suit);
          const isHandCard = activeDrag.source === 'hand';
          return (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.ghostCard,
                isHandCard ? styles.ghostHandCard : styles.ghostChip,
                {
                  left: startX,
                  top: startY,
                  width,
                  height,
                  transform: dragPan.getTranslateTransform(),
                },
              ]}
            >
              <Text style={[isHandCard ? styles.handRank : styles.chipRank, red && styles.red]}>
                {card.card.rank}
              </Text>
              <Text style={[isHandCard ? styles.handSuit : styles.chipSuit, red && styles.red]}>
                {SUIT_SYMBOL[card.card.suit]}
              </Text>
            </Animated.View>
          );
        })()}

      {showTutorial && (
        <ActTutorialOverlay
          title="Act 1 Tutorial: Sneak In"
          paragraph={tutorialParagraph}
          onDismiss={onDismissTutorial}
        >
          <Image
            source={require('../../assets/images/sneakin.png')}
            style={styles.tutorialImage}
            resizeMode="contain"
          />
        </ActTutorialOverlay>
      )}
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
    gap: theme.spacing.sm,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
    flex: 1,
  },
  timerBadge: {
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.r8,
    paddingHorizontal: theme.spacing.ten,
    paddingVertical: theme.spacing.xs,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderMedium,
  },
  timerBadgeWarning: {
    backgroundColor: theme.colors.timerWarningBg,
    borderColor: theme.colors.gold,
  },
  timerBadgeDanger: {
    backgroundColor: theme.colors.timerDangerBg,
    borderColor: theme.colors.errorRed,
  },
  timerBadgeFrozen: {
    backgroundColor: '#0d3d5c',
    borderColor: '#4dd0e1',
  },
  timerText: {
    color: theme.colors.textGreen,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
    fontVariant: ['tabular-nums'],
  },
  timerTextWarning: {
    color: theme.colors.gold,
  },
  timerTextDanger: {
    color: theme.colors.errorRed,
  },
  timerTextFrozen: {
    color: '#4dd0e1',
  },
  freezeCountdownBadge: {
    backgroundColor: '#0d3d5c',
    borderRadius: theme.radii.r8,
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: theme.spacing.xs,
    borderWidth: theme.borderWidths.thin,
    borderColor: '#4dd0e1',
  },
  freezeCountdownText: {
    color: '#4dd0e1',
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.bold,
    fontVariant: ['tabular-nums'],
  },
  progressBadge: {
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.r8,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
  },
  progressText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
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
  areasGrid: {
    flex: 1,
    padding: theme.spacing.sm,
    gap: theme.spacing.sm,
    overflow: 'visible',
  },
  buffChipBarWrapper: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.xs,
  },
  areasRow: {
    flex: 1,
    flexDirection: 'row',
    gap: theme.spacing.sm,
    overflow: 'visible',
  },
  areaCard: {
    flex: 1,
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.xl,
    padding: theme.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: theme.borderWidths.medium,
    borderColor: theme.colors.borderSubtle,
    overflow: 'visible',
    position: 'relative',
  },
  areaCardActive: { // disabling this to see if i like it
    // borderColor: theme.colors.areaGlowBorder,
    // shadowColor: theme.colors.areaGlowShadow,
    // shadowOffset: { width: 0, height: 0 },
    // shadowOpacity: 0.9,
    // shadowRadius: 22,
    // elevation: 18,
  },
  areaCardSolved: {
    borderColor: theme.colors.gold,
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  areaCardLocked: {
    opacity: 0.3,
    shadowOpacity: 0,
    elevation: 0,
  },
  areaCardDropTarget: {
    borderColor: theme.colors.textSoft,
    borderWidth: theme.borderWidths.thick,
  },
  areaBackgroundLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
  },
  areaIcon: {
    fontSize: theme.fontSizes.display,
    textAlign: 'center',
    opacity: 0.22,
  },
  areaTopContent: {
    marginTop: 0,
    paddingTop: theme.spacing.xs,
    alignItems: 'center',
    minHeight: 58,
    zIndex: 1,
  },
  areaLabel: {
    color: theme.colors.text50,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 1,
    textAlign: 'center',
    marginBottom: theme.spacing.xs,
  },
  dimmed: {
    opacity: 0.5,
  },
  lockedLabel: {
    color: theme.colors.textFaint,
    fontSize: theme.fontSizes.caption,
    fontWeight: theme.fontWeights.medium,
    letterSpacing: 0.5,
  },
  solvedBadge: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 0.5,
  },
  targetRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  targetValue: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.black,
    lineHeight: 30,
  },
  cardsZone: {
    marginTop: theme.spacing.two,
    alignItems: 'center',
    gap: theme.spacing.xs,
    overflow: 'visible',
  },
  areaBottomContent: {
    marginTop: 'auto',
    paddingBottom: theme.spacing.xs,
    alignItems: 'center',
    width: '100%',
  },
  cardsRow: {
    flexDirection: 'row',
    gap: theme.spacing.five,
    flexWrap: 'wrap',
    justifyContent: 'center',
    overflow: 'visible',
  },
  chip: {
    backgroundColor: theme.colors.cardFace,
    borderRadius: theme.radii.sm,
    width: 40,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.22,
    shadowRadius: 2,
    elevation: 2,
  },
  chipRank: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.black,
    color: theme.colors.cardText,
  },
  chipSuit: {
    fontSize: theme.fontSizes.s,
    color: theme.colors.cardText,
    marginTop: -2,
  },
  sumText: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
    fontVariant: ['tabular-nums'],
  },
  sumTextSolved: {
    color: theme.colors.gold,
    fontWeight: theme.fontWeights.heavy,
    fontSize: theme.fontSizes.s,
  },
  red: {
    color: theme.colors.red,
  },
  dock: {
    backgroundColor: theme.colors.bgPanel,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderFaint,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.ten,
    gap: theme.spacing.sm,
    overflow: 'visible',
    zIndex: 5,
  },
  dockHint: {
    color: theme.colors.textDim,
    fontSize: theme.fontSizes.sm,
    textAlign: 'center',
    paddingHorizontal: theme.spacing.md,
    fontStyle: 'italic',
  },
  handDropZone: {
    minHeight: 150,
    overflow: 'visible',
  },
  handGrid: {
    paddingHorizontal: theme.spacing.md,
    gap: theme.spacing.six,
    alignItems: 'center',
    overflow: 'visible',
  },
  handRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    justifyContent: 'center',
    minHeight: 68,
  },
  handCard: {
    backgroundColor: theme.colors.cardFace,
    borderRadius: theme.radii.md,
    width: 54,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 3,
  },
  handRank: {
    fontSize: theme.fontSizes.lgPlus,
    fontWeight: theme.fontWeights.black,
    color: theme.colors.cardText,
  },
  handSuit: {
    fontSize: theme.fontSizes.base,
    color: theme.colors.cardText,
    marginTop: -2,
  },
  emptyHand: {
    color: theme.colors.textFaint,
    fontSize: theme.fontSizes.s,
    fontStyle: 'italic',
    alignSelf: 'center',
  },
  // Ghost card — absolute overlay, always on top
  ghostCard: {
    position: 'absolute',
    zIndex: 9999,
    elevation: 50,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.cardFace,
  },
  ghostHandCard: {
    borderRadius: theme.radii.md,
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  ghostChip: {
    borderRadius: theme.radii.sm,
    shadowColor: theme.colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
  },
  snapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.six,
    justifyContent: 'center',
  },
  snapArea: {
    width: '47%',
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.r8,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderFaint,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.two,
  },
  snapAreaIcon: {
    fontSize: theme.fontSizes.lg,
  },
  snapAreaTarget: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.s,
    fontWeight: theme.fontWeights.heavy,
  },
  tutorialImage: {
    width: '100%',
    height: '100%',
  },

  // Dock toolbar
  toolbar: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.md,
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  toolbarLeft: {
    flex: 1,
    alignItems: 'flex-start',
  },
  toolbarRight: {
    flex: 1,
    alignItems: 'flex-end',
  },
  cancelHeistBtn: {
    backgroundColor: theme.colors.gray,
  },
  toolbarBtn: {
    backgroundColor: theme.colors.greenSuccess,
    borderRadius: theme.radii.r8,
    paddingHorizontal: theme.spacing.fourteen,
    paddingVertical: theme.spacing.five,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderStrong,
  },
  toolbarBtnDisabled: {
    backgroundColor: theme.colors.borderGhost,
    borderColor: theme.colors.borderSubtle,
  },
  toolbarBtnText: { color: theme.colors.textPrimary, fontSize: theme.fontSizes.s, fontWeight: theme.fontWeights.bold },
  toolbarBtnTextDisabled: { color: theme.colors.textDisabled },

  // Per-area return button
  areaReturnBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: theme.colors.borderFaint,
    borderRadius: theme.radii.r6,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  areaReturnBtnText: { color: theme.colors.text70, fontSize: theme.fontSizes.md },

  // Failed combos history
  failedCombosSection: {
    marginTop: theme.spacing.two,
    alignItems: 'center',
    gap: theme.spacing.three,
  },
  failedCombosLabel: {
    color: theme.colors.textDisabled,
    fontSize: theme.fontSizes.tiny,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  failedComboRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.three,
  },
  failedChip: {
    backgroundColor: theme.colors.borderSubtle,
    borderRadius: theme.radii.xs,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderStrong,
    borderStyle: 'dashed',
    width: 26,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.5,
  },
  failedChipText: { fontSize: theme.fontSizes.sm, fontWeight: theme.fontWeights.heavy, color: theme.colors.textPrimary },
  failedChipRed: { color: theme.colors.dangerMuted },
  failedComboSum: {
    color: theme.colors.textDisabled,
    fontSize: theme.fontSizes.caption,
    fontWeight: theme.fontWeights.medium,
    marginLeft: theme.spacing.two,
  },

  // Hint ghost card overlay shown in the area when inside-tip or peek-blueprint is active
  hintGhostOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    borderRadius: theme.radii.xl,
  },
  hintGhostCard: {
    width: 46,
    height: 60,
    borderRadius: theme.radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(12, 11, 18, 0.88)',
    borderWidth: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 12,
  },
  hintGhostCardGold: {
    borderColor: theme.colors.gold,
    shadowColor: theme.colors.gold,
  },
  hintGhostCardBlue: {
    borderColor: '#4dd0e1',
    shadowColor: '#4dd0e1',
  },
  hintGhostRank: {
    color: theme.colors.textPrimary,
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 24,
  },
  hintGhostSuit: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    lineHeight: 16,
  },
  hintGhostTextRed: {
    color: theme.colors.red,
  },

  // Full-screen overlay for Inside Tip area picker
  hintPickerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.78)',
    zIndex: 200,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
  },
  hintPickerTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
    marginBottom: theme.spacing.sm,
    textAlign: 'center',
  },
  hintPickerCard: {
    backgroundColor: theme.colors.bgPanel,
    borderRadius: theme.radii.xl,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.ten,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    borderWidth: theme.borderWidths.medium,
    borderColor: theme.colors.borderMedium,
  },
  hintPickerCardIcon: {
    fontSize: theme.fontSizes.lg,
  },
  hintPickerCardLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  hintPickerCancel: {
    borderColor: theme.colors.borderSubtle,
    justifyContent: 'center',
    marginTop: theme.spacing.sm,
  },
  hintPickerCancelText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.medium,
  },

});
