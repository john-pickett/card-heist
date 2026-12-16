import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Act1Record, Act2Record } from '../types/history';
import { getLocation, VARIANT_NAMES } from '../data/locations';
import { getJobModifier } from '../data/jobModifiers';
import { JobModifierId } from '../types/jobModifier';
import { heistTake, MintRates } from '../utils/heistPayout';
import { ActVariants, LocationId } from '../types/location';
import { POKER_HAND_LABELS } from '../utils/pokerHands';
import { MarketAct } from '../types/market';
import { MARKET_ITEMS } from '../data/marketItems';
import { crewMembers } from '../data/crew';
import { CrewMemberId } from '../types/crew';
import { CrewBonusesPanel } from '../components/CrewBonusesPanel';
import { PayoutReveal } from '../components/PayoutReveal';
import { GETAWAY_LEAD_MS, HONOR_STEP_MS, LEVEL_UP_DELAY_MS } from '../constants/celebrationBalance';
import { haulRecordText } from '../constants/celebrationCopy';
import { Getaway, HaulCelebration } from '../types/celebration';
import { heistHonors } from '../utils/honors';
import { GetawayBanner } from '../components/GetawayBanner';
import { HonorStamps } from '../components/HonorStamps';
import { payoutSteps } from '../utils/payoutCelebration';
import { LevelUpModal } from '../components/LevelUpModal';
import { LevelUpReward, NotorietyBreakdown } from '../types/notoriety';
import { SecondChanceState } from '../types/secondChance';
import { HeistTip } from '../types/tip';
import { WorkshopDrop } from '../types/hideout';
import { workshopDropText } from '../utils/hideoutRules';
import { SafeStatus } from '../types/tumblers';
import { BANKROLL_PAYOUT_MULTIPLIER } from '../constants/bankrollBalance';
import theme from '../theme';

type Act2VaultResult = {
  id: number;
  target: number;
  sum: number;
  result: 'exact' | 'busted' | 'under';
  gold: number;
};

type UsedBuff = {
  itemId: string;
  icon: string;
  title: string;
  act: MarketAct;
  quantity: number;
};

interface Props {
  runNumber: number;
  locationId: LocationId;
  variants: ActVariants;
  totalScore: number;
  payoutMultiplier: number;
  // The Mint scales each act's gold before the location multiplier
  mintRates?: MintRates | null;
  modifiers?: JobModifierId[];
  entryFee: number;
  rerollGold?: number;
  // Gold staked on a Bankrolled job
  bankroll?: number;
  tip: HeistTip | null;
  workshopDrop?: WorkshopDrop | null;
  totalGoldWon: number;
  celebration: HaulCelebration;
  // Set when the escape itself was won; null when caught or bought out
  getaway: Getaway | null;
  won: boolean;
  secondChance: SecondChanceState;
  jinxApplied?: boolean;
  luckyCoinApplied?: boolean;
  act1Record: Act1Record | null;
  act1Gold: number;
  act2Record: Act2Record | null;
  act2Gold: number;
  act2VaultResults: Act2VaultResult[];
  crewIds: CrewMemberId[];
  buffsUsed: UsedBuff[];
  notoriety: { breakdown: NotorietyBreakdown; reward: LevelUpReward } | null;
  onPlayAgain: () => void;
  onHome: () => void;
}

function formatElapsed(ms: number | null): string {
  if (ms === null) return 'Time ran out';
  const totalSec = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  const tenths = Math.floor((ms % 1000) / 100);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

function vaultResultLabel(result: Act2VaultResult['result']): string {
  if (result === 'exact') return '🎯 Exact';
  if (result === 'busted') return '💥 Busted';
  return '🪙 Under';
}

const SAFE_STATUS_LABEL: Record<SafeStatus, string> = {
  open: '—',
  banked: '💼 Banked',
  cracked: '🔓 Cracked',
  jammed: '🔒 Jammed',
};

function act1Medal(elapsedMs: number | null, timedOut: boolean): string {
  if (timedOut || elapsedMs === null) return '';
  if (elapsedMs < 20_000) return ' 🥇';
  if (elapsedMs < 30_000) return ' 🥈';
  if (elapsedMs < 60_000) return ' 🥉';
  return '';
}

function act2GoldMedal(gold: number): string {
  if (gold > 1_000) return ' 🥇';
  if (gold > 700) return ' 🥈';
  if (gold > 250) return ' 🥉';
  return '';
}

export function GameOverScreen({
  runNumber,
  locationId,
  variants,
  totalScore,
  payoutMultiplier,
  mintRates = null,
  modifiers = [],
  entryFee,
  rerollGold = 0,
  bankroll = 0,
  tip,
  workshopDrop = null,
  totalGoldWon,
  celebration,
  getaway,
  won,
  secondChance,
  jinxApplied,
  luckyCoinApplied = false,
  act1Record,
  act1Gold,
  act2Record,
  act2Gold,
  act2VaultResults,
  crewIds,
  buffsUsed,
  notoriety,
  onPlayAgain,
  onHome,
}: Props) {
  const [levelUpDismissed, setLevelUpDismissed] = useState(false);
  // Set on arrival: recording the heist on the way out must not judge it against itself
  const [haulCelebration] = useState(celebration);
  const [steps] = useState(() => payoutSteps({
    act1Gold,
    act2Gold,
    haul: totalScore,
    totalGold: totalGoldWon,
    tipGold: won && tip ? tip.bonus : 0,
    won,
    locationLabel: mintRates ? 'Location payout' : `Location payout ×${payoutMultiplier}`,
  }));
  const [escape] = useState(getaway);
  const [honors] = useState(() => heistHonors(act1Record, act2Record, getaway !== null));
  const [skipped, setSkipped] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [levelUpReady, setLevelUpReady] = useState(false);
  const onRevealed = useCallback(() => setRevealed(true), []);
  const leveledUp = !!notoriety && notoriety.reward.toLevel > notoriety.reward.fromLevel;
  const levelUpWaiting = leveledUp && !levelUpDismissed;

  const stampCount = honors.acts.length + (honors.perfectHeist ? 1 : 0);
  useEffect(() => {
    if (!revealed) return;
    const timer = setTimeout(() => setLevelUpReady(true), LEVEL_UP_DELAY_MS + stampCount * HONOR_STEP_MS);
    return () => clearTimeout(timer);
  }, [revealed, stampCount]);

  // Leaving early still shows a level-up first
  const leave = (go: () => void) => {
    if (!levelUpWaiting) {
      go();
      return;
    }
    setSkipped(true);
    setLevelUpReady(true);
  };

  const totalBuffInvestment = buffsUsed.reduce((sum, buff) => {
    const item = MARKET_ITEMS.find(m => m.id === buff.itemId);
    return sum + (item?.cost ?? 0) * buff.quantity;
  }, 0);
  const netResult = totalGoldWon - totalBuffInvestment;
  const { subtotal: runSubtotal, caughtDeduction, takeHome } = heistTake({
    act1Gold, act2Gold, haul: totalScore, payoutGold: totalGoldWon, won, entryFee, bankroll, rerollGold,
  });

  const solvedAllAreas = act1Record ? !act1Record.timedOut : false;
  const act1Time = act1Record ? formatElapsed(act1Record.elapsedMs) : '—';
  const act1TimeWithMedal = act1Record
    ? `${act1Time}${act1Medal(act1Record.elapsedMs, act1Record.timedOut)}`
    : act1Time;
  const act2GoldWithMedal = `${act2Gold}${act2GoldMedal(act2Gold)}`;
  const crewNames = crewIds
    .map(id => crewMembers.find(member => member.id === id)?.nickname)
    .filter((name): name is string => !!name);

  const shareResults = async () => {
    const payload = [
      '🏦 Card Heist',
      `Run #${runNumber}`,
      `Total Gold Won: ${totalGoldWon}`,
      `Escaped Police: ${won ? 'Yes ✅' : 'No 🚨'}`,
      `Act One Time: ${act1TimeWithMedal}`,
      `Act Two Gold: ${act2GoldWithMedal}`,
      ...(crewNames.length > 0 ? [`Crew: ${crewNames.join(', ')}`] : []),
    ].join('\n');

    await Share.share({ message: payload });
  };

  return (
    <View style={styles.screen}>
      <View style={styles.summary}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {escape ? (
          <GetawayBanner
            getaway={escape}
            line={secondChance.retried ? 'You slipped the cuffs and made it out on the second run.' : undefined}
          />
        ) : (
          <>
            <Text style={[styles.heading, won ? styles.headingGold : styles.headingRed]}>
              {secondChance.boughtOut ? 'PAID THE FERRYMAN' : 'CAUGHT! 🚨'}
            </Text>
            <Text style={styles.subheading}>
              {secondChance.boughtOut
                ? 'Five Obols and one phone call. The cuffs came off and the haul walked out with you.'
                : 'The police got too close. You dropped bags to get away with part of the haul.'}
            </Text>
          </>
        )}

        <PayoutReveal
          steps={steps}
          totalGold={totalGoldWon}
          won={won}
          celebration={haulCelebration}
          recordText={haulRecordText(haulCelebration.record, getLocation(locationId).name)}
          startDelayMs={escape ? GETAWAY_LEAD_MS : 0}
          skipped={skipped}
          onDone={onRevealed}
        >
          <Text style={styles.panelNote}>
            {won
              ? '🏆 100% kept'
              : jinxApplied
                ? `🃏 80% kept from ${totalScore} total potential`
                : `🧯 33% kept from ${totalScore} total potential`}
          </Text>
          {tip && (
            <Text style={[styles.tipNote, !won && styles.tipNoteLost]}>
              {won
                ? `💼 Tip: +${tip.bonus.toLocaleString()} gold on top`
                : `💼 The ${tip.bonus.toLocaleString()} gold tip stayed behind`}
            </Text>
          )}
          {workshopDrop && (
            <Text style={styles.dropNote}>🔧 Workshop: {workshopDropText(workshopDrop)}</Text>
          )}
        </PayoutReveal>
        {revealed && <HonorStamps honors={honors} />}
        <View style={!revealed && styles.hidden}>
        {notoriety && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📖 Notoriety</Text>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>{won ? 'Escaped' : luckyCoinApplied ? 'Caught · 🪙 Lucky Coin' : 'Caught'}</Text>
              <Text style={styles.statValue}>+{notoriety.breakdown.base}</Text>
            </View>
            {notoriety.breakdown.fastBreakIn > 0 && (
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Fast break-in</Text>
                <Text style={styles.statValue}>+{notoriety.breakdown.fastBreakIn}</Text>
              </View>
            )}
            {notoriety.breakdown.perfectHits > 0 && (
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Perfect hits</Text>
                <Text style={styles.statValue}>+{notoriety.breakdown.perfectHits}</Text>
              </View>
            )}
            {notoriety.breakdown.cleanEscape > 0 && (
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Clean escape</Text>
                <Text style={styles.statValue}>+{notoriety.breakdown.cleanEscape}</Text>
              </View>
            )}
            {notoriety.breakdown.bankroll > 0 && (
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Bankrolled job</Text>
                <Text style={styles.statValue}>+{notoriety.breakdown.bankroll}</Text>
              </View>
            )}
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Total</Text>
              <Text style={styles.statGold}>+{notoriety.breakdown.total} XP</Text>
            </View>
          </View>
        )}
        <View style={styles.section}>
            <Text style={styles.sectionTitle}>🧾 The Take</Text>
            {modifiers.map(getJobModifier).map(m => (
              <View key={m.id} style={styles.statRow}>
                <Text style={styles.statLabel}>🔥 {m.name} ({VARIANT_NAMES[m.variant]})</Text>
                <Text style={[styles.statValue, styles.statValueWrap]}>{m.effect}</Text>
              </View>
            ))}
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Act One: {VARIANT_NAMES[variants.act1]}</Text>
              <Text style={styles.statValue}>+{act1Gold} gold</Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Act Two: {VARIANT_NAMES[variants.act2]}</Text>
              <Text style={styles.statValue}>+{act2Gold} gold</Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Run subtotal</Text>
              <Text style={styles.statGold}>{runSubtotal} gold</Text>
            </View>
            {mintRates && (
              <>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Mint rate: {VARIANT_NAMES[variants.act1]}</Text>
                  <Text style={styles.statValue}>×{mintRates.act1}</Text>
                </View>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Mint rate: {VARIANT_NAMES[variants.act2]}</Text>
                  <Text style={styles.statValue}>×{mintRates.act2}</Text>
                </View>
              </>
            )}
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Location payout</Text>
              <Text style={styles.statValue}>×{payoutMultiplier}</Text>
            </View>
            {entryFee > 0 && (
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Notary's fee (paid up front)</Text>
                <Text style={styles.statValue}>−{entryFee} gold</Text>
              </View>
            )}
            {bankroll > 0 && (
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>💰 Bankroll stake (paid up front)</Text>
                <Text style={styles.statValue}>−{bankroll} gold</Text>
              </View>
            )}
            {bankroll > 0 && (
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Bankrolled cut</Text>
                <Text style={styles.statValue}>{won ? `×${BANKROLL_PAYOUT_MULTIPLIER}` : 'Stake lost'}</Text>
              </View>
            )}
            {rerollGold > 0 && (
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Reworking the job</Text>
                <Text style={styles.statValue}>−{rerollGold} gold</Text>
              </View>
            )}
            {caughtDeduction > 0 && (
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Caught: dropped bags ({jinxApplied ? '80%' : '33%'} kept)</Text>
                <Text style={styles.statValue}>−{caughtDeduction} gold</Text>
              </View>
            )}
            {won && tip && (
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>💼 Tip</Text>
                <Text style={styles.statValue}>+{tip.bonus} gold</Text>
              </View>
            )}
            <View style={styles.divider} />
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Taking home</Text>
              <Text style={[styles.netValue, takeHome >= 0 ? styles.statGold : styles.netNegative]}>
                {takeHome >= 0 ? '' : '−'}{Math.abs(takeHome)} gold
              </Text>
            </View>
          </View>
        <TouchableOpacity style={styles.copyButton} onPress={shareResults}>
          <Text style={styles.copyButtonText}>Share Results</Text>
        </TouchableOpacity>

        <CrewBonusesPanel crewIds={crewIds} />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🧩 Act One: {VARIANT_NAMES[act1Record?.variant ?? 'sneak-in']}</Text>
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Time</Text>
            <Text style={styles.statValue}>{act1Record ? formatElapsed(act1Record.elapsedMs) : '—'}</Text>
          </View>
          {act1Record?.variant === 'tripwires' ? (
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Entry score</Text>
              <Text style={styles.statValue}>
                {act1Record.spotted ? `🚨 ${act1Record.score} (spotted)` : `🔴 ${act1Record.score} · ${act1Record.sensors}/3 sensors`}
              </Text>
            </View>
          ) : act1Record?.variant === 'disguise' ? (
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Disguise score</Text>
              <Text style={styles.statValue}>
                {act1Record.timedOut ? '⏰ Out of time' : act1Record.spotted ? `👮 ${act1Record.score} (spotted)` : `🎭 ${act1Record.score}`}
              </Text>
            </View>
          ) : act1Record?.variant === 'showroom' ? (
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Matched every pair</Text>
              <Text style={styles.statValue}>
                {act1Record.tripped ? '🚨 Alarm tripped' : act1Record.timedOut ? '❌ No' : `✅ Yes (${act1Record.mismatches} misses)`}
              </Text>
            </View>
          ) : (
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Solved all 4 areas</Text>
              <Text style={styles.statValue}>{solvedAllAreas ? '✅ Yes (4/4)' : '❌ No'}</Text>
            </View>
          )}
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Gold from Act One</Text>
            <Text style={styles.statGold}>+{act1Gold}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🏦 Act Two: {VARIANT_NAMES[act2Record?.variant ?? 'crack-the-vaults']}</Text>
          {act2Record?.variant === 'jewel-cases' && act2Record.cases.map((c, i) => (
            <View key={i} style={styles.vaultRow}>
              <Text style={[styles.vaultCell, styles.vaultCellId]}>Case {i + 1}</Text>
              <Text style={[styles.vaultCell, styles.vaultCellResult]}>{POKER_HAND_LABELS[c.hand]}</Text>
              <Text style={[styles.vaultCell, styles.vaultCellGold]}>{c.gold}</Text>
            </View>
          ))}
          {act2Record?.variant === 'combination' && act2Record.vaults.map((vault, i) => (
            <View key={i} style={styles.vaultRow}>
              <Text style={[styles.vaultCell, styles.vaultCellId]}>{vault.name}</Text>
              <Text style={[styles.vaultCell, styles.vaultCellResult]}>
                {vault.bishopApplied ? 'Bishop' : vault.cracked ? `${vault.guesses}/${vault.par} guesses` : 'Locked'}
              </Text>
              <Text style={[styles.vaultCell, styles.vaultCellGold]}>{vault.gold}</Text>
            </View>
          ))}
          {act2Record?.variant === 'tumblers' && act2Record.safes.map((safe, i) => (
            <View key={i} style={styles.vaultRow}>
              <Text style={[styles.vaultCell, styles.vaultCellId]}>{safe.name} ({safe.clicks}/{safe.depth})</Text>
              <Text style={[styles.vaultCell, styles.vaultCellResult]}>{safe.bishopApplied ? 'Bishop' : SAFE_STATUS_LABEL[safe.status]}</Text>
              <Text style={[styles.vaultCell, styles.vaultCellGold]}>{safe.gold}</Text>
            </View>
          ))}
          {act2Record?.variant === 'crack-the-vaults' && <View style={styles.vaultHeaderRow}>
            <Text style={[styles.vaultHeaderCell, styles.vaultCellId]}>Vault</Text>
            <Text style={[styles.vaultHeaderCell, styles.vaultCellResult]}>Result</Text>
            <Text style={[styles.vaultHeaderCell, styles.vaultCellGold]}>Gold</Text>
          </View>}
          {act2Record?.variant === 'crack-the-vaults' && act2VaultResults.map(vault => (
            <View key={vault.id} style={styles.vaultRow}>
              <Text style={[styles.vaultCell, styles.vaultCellId]}>
                #{vault.id} ({vault.sum}/{vault.target})
              </Text>
              <Text style={[styles.vaultCell, styles.vaultCellResult]}>{vaultResultLabel(vault.result)}</Text>
              <Text style={[styles.vaultCell, styles.vaultCellGold]}>{vault.gold}</Text>
            </View>
          ))}
          {act2Record?.variant === 'crack-the-vaults' && (
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Exact hits</Text>
              <Text style={styles.statValue}>{act2Record.exactHits}</Text>
            </View>
          )}
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Gold from Act Two</Text>
            <Text style={styles.statGold}>+{act2Gold}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🏃 Act Three: {VARIANT_NAMES[variants.act3]}</Text>
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Escaped successfully</Text>
            <Text style={styles.statValue}>{secondChance.boughtOut ? '🪙 Bought out' : won ? '✅ Yes' : '❌ No'}</Text>
          </View>
          {secondChance.obolsSpent > 0 && (
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Obols spent</Text>
              <Text style={styles.statValue}>
                {secondChance.obolsSpent} ({[secondChance.retried && 'slipped the cuffs', secondChance.boughtOut && 'paid the ferryman'].filter(Boolean).join(', ')})
              </Text>
            </View>
          )}
          {!won && jinxApplied && (
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Jinx</Text>
              <Text style={styles.statValue}>80% kept instead of 33%</Text>
            </View>
          )}
        </View>
          {/* Hiding this because it may not be helpful */}
        {/* <View style={styles.section}>
          <Text style={styles.sectionTitle}>🧰 Perks Used</Text>
          {buffsUsed.length === 0 ? (
            <Text style={styles.noBuffs}>No perks were used this run.</Text>
          ) : (
            <>
              <View style={styles.buffList}>
                {buffsUsed.map(buff => {
                  const item = MARKET_ITEMS.find(m => m.id === buff.itemId);
                  const lineCost = (item?.cost ?? 0) * buff.quantity;
                  return (
                    <View key={buff.itemId} style={styles.buffChip}>
                      <Text style={styles.buffText}>
                        {buff.icon} {buff.title} x{buff.quantity}
                      </Text>
                      <Text style={styles.buffAct}>{buff.act}</Text>
                      <Text style={styles.buffRowCost}>−{lineCost}</Text>
                    </View>
                  );
                })}
              </View> */}
              {/* <View style={styles.divider} />
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Tool and Perk Investment</Text>
                <Text style={styles.investmentValue}>−{totalBuffInvestment} gold</Text>
              </View>
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Take this run</Text>
                <Text style={styles.statGold}>+{totalGoldWon} gold</Text>
              </View>
              <View style={styles.statRow}>
                <Text style={styles.statLabel}>Net this run</Text>
                <Text style={[styles.netValue, netResult >= 0 ? styles.netPositive : styles.netNegative]}>
                  {netResult >= 0 ? '+' : '−'}{Math.abs(netResult)} gold
                </Text>
              </View> */}
            {/* </> */}
          {/* )} */}
        {/* </View> */}
        </View>
      </ScrollView>
      {!revealed && (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => setSkipped(true)}
          accessibilityRole="button"
          accessibilityLabel="Skip the count"
        />
      )}
      </View>

      <View style={styles.buttonSheet}>
        <View style={styles.buttonRow}>
          <TouchableOpacity style={[styles.btn, styles.btnGreen]} onPress={() => leave(onPlayAgain)}>
            <Text style={styles.btnText}>Play Again</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btn, styles.btnSecondary]} onPress={() => leave(onHome)}>
            <Text style={[styles.btnText, styles.btnTextSecondary]}>Home</Text>
          </TouchableOpacity>
        </View>
      </View>
      {levelUpWaiting && levelUpReady && notoriety && (
        <LevelUpModal reward={notoriety.reward} onClose={() => setLevelUpDismissed(true)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tipNote: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
    marginTop: theme.spacing.xs,
  },
  tipNoteLost: {
    color: theme.colors.textMuted,
  },
  dropNote: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
    marginTop: theme.spacing.xs,
    textAlign: 'center',
  },
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bgPrimary,
  },
  summary: {
    flex: 1,
  },
  hidden: {
    opacity: 0,
  },
  scroll: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.xxl,
    paddingBottom: theme.spacing.twentyEight,
  },
  heading: {
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.black,
    letterSpacing: 2,
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  headingGold: {
    color: theme.colors.gold,
  },
  headingRed: {
    color: theme.colors.errorRed,
  },
  subheading: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    textAlign: 'center',
    marginBottom: theme.spacing.lg,
  },
  panelNote: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.sm,
    marginTop: theme.spacing.xs,
  },
  section: {
    backgroundColor: theme.colors.bgPanel,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderFaint,
    borderRadius: theme.radii.r12,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  sectionTitle: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.heavy,
    marginBottom: theme.spacing.xs,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  statLabel: {
    color: theme.colors.text75,
    fontSize: theme.fontSizes.sm,
  },
  statValue: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.bold,
  },
  statValueWrap: {
    flexShrink: 1,
    textAlign: 'right',
    marginLeft: theme.spacing.sm,
  },
  statGold: {
    color: theme.colors.gold,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.black,
  },
  vaultHeaderRow: {
    flexDirection: 'row',
    borderBottomWidth: theme.borderWidths.thin,
    borderBottomColor: theme.colors.borderSubtle,
    paddingBottom: theme.spacing.xs,
    marginBottom: theme.spacing.xs,
  },
  vaultHeaderCell: {
    color: theme.colors.text50,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.heavy,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  vaultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.spacing.five,
  },
  vaultCell: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.sm,
  },
  vaultCellId: {
    flex: 1.3,
  },
  vaultCellResult: {
    flex: 1.2,
  },
  vaultCellGold: {
    flex: 0.6,
    textAlign: 'right',
    fontWeight: theme.fontWeights.bold,
  },
  noBuffs: {
    color: theme.colors.textSoft,
    fontSize: theme.fontSizes.sm,
  },
  buffList: {
    gap: theme.spacing.xs,
  },
  buffChip: {
    backgroundColor: theme.colors.bgOverlaySoft,
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.borderLight,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  buffText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
    flex: 1,
  },
  buffAct: {
    color: theme.colors.text60,
    fontSize: theme.fontSizes.xs,
    marginLeft: theme.spacing.sm,
  },
  buffRowCost: {
    color: theme.colors.dangerMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    marginLeft: theme.spacing.sm,
    minWidth: 36,
    textAlign: 'right',
  },
  divider: {
    height: theme.borderWidths.thin,
    backgroundColor: theme.colors.borderFaint,
    marginVertical: theme.spacing.sm,
  },
  investmentValue: {
    color: theme.colors.dangerMuted,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.black,
  },
  netValue: {
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.black,
  },
  netPositive: {
    color: theme.colors.successTeal,
  },
  netNegative: {
    color: theme.colors.errorRed,
  },
  buttonSheet: {
    paddingTop: theme.spacing.lg,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  copyButton: {
    width: '60%',
    alignSelf: 'center',
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.ten,
    paddingHorizontal: theme.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: theme.spacing.xs,
    borderWidth: theme.borderWidths.thin,
    borderColor: theme.colors.textPrimary,
    backgroundColor: theme.colors.greenPrimary,
    marginBottom: theme.spacing.md,
  },
  crewList: {
    color: theme.colors.text85,
    fontSize: theme.fontSizes.base,
    lineHeight: 22,
  },
  copyButtonText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.heavy,
    letterSpacing: 0.2,
  },
  copyCheckIcon: {
    color: theme.colors.greenPrimary,
    fontSize: theme.fontSizes.base,
    fontWeight: theme.fontWeights.black,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  btn: {
    flex: 1,
    borderRadius: theme.radii.md,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    borderWidth: theme.borderWidths.thin,
  },
  btnGreen: {
    backgroundColor: theme.colors.greenPrimary,
    borderColor: theme.colors.greenPrimary,
  },
  btnSecondary: {
    backgroundColor: theme.colors.borderLight,
    borderColor: theme.colors.borderLight,
  },
  btnText: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
  },
  btnTextSecondary: {
    color: theme.colors.text75,
  },
});
