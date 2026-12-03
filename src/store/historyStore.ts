import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { BANK_RUN } from '../data/locations';
import { CrackTheVaultsRecord, EscapeRecord, HeistRecord, SneakInRecord } from '../types/history';

interface HistoryStore {
  records: HeistRecord[];
  lifetimeGold: number;
  spentGold: number;
  unlockedPremiumTiers: string[];
  recordHeist: (record: HeistRecord) => void;
  addBonusGold: (amount: number) => void;
  spendGold: (amount: number) => void;
  refundGold: (amount: number) => void;
  unlockPremiumTier: (tierId: string) => void;
  clearHistory: () => void;
}

export const HISTORY_PERSIST_VERSION = 1;

type LegacyRecord = Omit<HeistRecord, 'locationId' | 'variants' | 'act1' | 'act2' | 'act3'> & {
  locationId?: HeistRecord['locationId'];
  variants?: HeistRecord['variants'];
  act1: Omit<SneakInRecord, 'variant'>;
  act2: Omit<CrackTheVaultsRecord, 'variant'>;
  act3: Omit<EscapeRecord, 'variant'> | null;
};

// v0 records predate locations: every one of them was a Bank heist
export function migrateHistoryState(persisted: unknown, version: number): unknown {
  if (version >= 1 || !persisted || typeof persisted !== 'object') return persisted;
  const state = persisted as { records?: LegacyRecord[] };
  const records: HeistRecord[] = (state.records ?? []).map(r => ({
    ...r,
    locationId: r.locationId ?? BANK_RUN.locationId,
    variants: r.variants ?? { act1: BANK_RUN.act1, act2: BANK_RUN.act2, act3: BANK_RUN.act3 },
    act1: { ...r.act1, variant: 'sneak-in' },
    act2: { ...r.act2, variant: 'crack-the-vaults' },
    act3: r.act3 ? { ...r.act3, variant: 'escape' } : null,
  }));
  return { ...state, records };
}

export const useHistoryStore = create(
  persist<HistoryStore>(
    (set, get) => ({
      records: [],
      lifetimeGold: 0,
      spentGold: 0,
      unlockedPremiumTiers: [],
      recordHeist: (record) => set({
        records: [...get().records, record],
        lifetimeGold: get().lifetimeGold + record.totalGold,
      }),
      addBonusGold: (amount) => set({ lifetimeGold: get().lifetimeGold + amount }),
      spendGold: (amount) => set({ spentGold: get().spentGold + amount }),
      refundGold: (amount) => set({ spentGold: Math.max(0, get().spentGold - Math.max(0, amount)) }),
      unlockPremiumTier: (tierId) => {
        if (!get().unlockedPremiumTiers.includes(tierId)) {
          set({ unlockedPremiumTiers: [...get().unlockedPremiumTiers, tierId] });
        }
      },
      clearHistory: () => set({ records: [], lifetimeGold: 0, spentGold: 0, unlockedPremiumTiers: [] }),
    }),
    {
      name: 'solitaire:history-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: HISTORY_PERSIST_VERSION,
      migrate: (persisted, version) => migrateHistoryState(persisted, version) as HistoryStore,
    }
  )
);

export interface OverallStats {
  totalHeists: number;
  wins: number;
  losses: number;
  winRate: number;
  highestGold: number;
  lowestWinGold: number | null;
  totalGold: number;
  currentStreak: number;
  bestStreak: number;
  firstDate: string | null;
  lastDate: string | null;
  totalPlayMs: number;
}

export interface Act1Stats {
  bestMs: number | null;
  worstMs: number | null;
  avgMs: number | null;
  totalTimeouts: number;
  tierExcellent: number;
  tierSuperb: number;
  tierGreat: number;
  tierSolid: number;
  tierNotBad: number;
  tierTimeout: number;
  totalMoves: number;
}

export interface Act2Stats {
  highestScore: number | null;
  lowestScore: number | null;
  avgScore: number | null;
  totalExactHits: number;
  totalBusts: number;
  totalAceOnes: number;
  totalAceElevens: number;
}

export interface Act3Stats {
  plays: number;
  wins: number;
  winRate: number;
  totalPlayerMelds: number;
  totalPlayerSets: number;
  totalPlayerRuns: number;
  totalPlayerCardsDrawn: number;
  totalPoliceMelds: number;
  totalPoliceCardsDrawn: number;
  totalTurns: number;
  avgTurns: number | null;
  mostMelds: number;
  mostCardsDrawn: number;
}

export interface HeistStats {
  overall: OverallStats;
  act1: Act1Stats;
  act2: Act2Stats;
  act3: Act3Stats;
}

export function computeStats(records: HeistRecord[]): HeistStats {
  const n = records.length;

  // Overall
  const wins = records.filter(r => r.won).length;
  const losses = n - wins;
  const winGolds = records.filter(r => r.won).map(r => r.totalGold);
  const highestGold = n > 0 ? Math.max(...records.map(r => r.totalGold)) : 0;
  const lowestWinGold = winGolds.length > 0 ? Math.min(...winGolds) : null;
  const totalGold = winGolds.reduce((s, g) => s + g, 0);

  let currentStreak = 0;
  for (let i = n - 1; i >= 0; i--) {
    if (records[i].won) currentStreak++;
    else break;
  }
  let bestStreak = 0, temp = 0;
  for (const r of records) {
    if (r.won) { temp++; bestStreak = Math.max(bestStreak, temp); }
    else temp = 0;
  }

  const overall: OverallStats = {
    totalHeists: n,
    wins,
    losses,
    winRate: n > 0 ? wins / n : 0,
    highestGold,
    lowestWinGold,
    totalGold,
    currentStreak,
    bestStreak,
    firstDate: n > 0 ? records[0].date : null,
    lastDate: n > 0 ? records[n - 1].date : null,
    totalPlayMs: records.reduce((s, r) => s + r.durationMs, 0),
  };

  const sneakIns = records.map(r => r.act1).filter((a): a is SneakInRecord => a.variant === 'sneak-in');
  const vaultRuns = records.map(r => r.act2).filter((a): a is CrackTheVaultsRecord => a.variant === 'crack-the-vaults');
  const escapes = records.map(r => r.act3).filter((a): a is EscapeRecord => a !== null && a.variant === 'escape');

  // Act 1
  const timedMsArr = sneakIns.map(a => a.elapsedMs).filter((v): v is number => v !== null);
  const act1: Act1Stats = {
    bestMs: timedMsArr.length > 0 ? Math.min(...timedMsArr) : null,
    worstMs: timedMsArr.length > 0 ? Math.max(...timedMsArr) : null,
    avgMs: timedMsArr.length > 0 ? timedMsArr.reduce((s, v) => s + v, 0) / timedMsArr.length : null,
    totalTimeouts: sneakIns.filter(a => a.timedOut).length,
    tierExcellent: sneakIns.filter(a => a.elapsedMs !== null && a.elapsedMs <= 15000).length,
    tierSuperb:    sneakIns.filter(a => a.elapsedMs !== null && a.elapsedMs > 15000 && a.elapsedMs <= 30000).length,
    tierGreat:     sneakIns.filter(a => a.elapsedMs !== null && a.elapsedMs > 30000 && a.elapsedMs <= 60000).length,
    tierSolid:     sneakIns.filter(a => a.elapsedMs !== null && a.elapsedMs > 60000 && a.elapsedMs <= 90000).length,
    tierNotBad:    sneakIns.filter(a => a.elapsedMs !== null && a.elapsedMs > 90000).length,
    tierTimeout:   sneakIns.filter(a => a.timedOut === true).length,
    totalMoves: sneakIns.reduce((s, a) => s + a.totalMoves, 0),
  };

  // Act 2
  const act2Scores = vaultRuns.map(a => a.score);
  const act2: Act2Stats = {
    highestScore: act2Scores.length > 0 ? Math.max(...act2Scores) : null,
    lowestScore: act2Scores.length > 0 ? Math.min(...act2Scores) : null,
    avgScore: act2Scores.length > 0 ? act2Scores.reduce((s, v) => s + v, 0) / act2Scores.length : null,
    totalExactHits: vaultRuns.reduce((s, a) => s + a.exactHits, 0),
    totalBusts: vaultRuns.reduce((s, a) => s + a.busts, 0),
    totalAceOnes: vaultRuns.reduce((s, a) => s + a.aceOnes, 0),
    totalAceElevens: vaultRuns.reduce((s, a) => s + a.aceElevens, 0),
  };

  // Act 3
  const act3Records = escapes;
  const act3Plays = act3Records.length;
  const act3Wins = act3Records.filter(r => r.won).length;
  const turnsArr = act3Records.map(r => r.turnsPlayed);
  const act3: Act3Stats = {
    plays: act3Plays,
    wins: act3Wins,
    winRate: act3Plays > 0 ? act3Wins / act3Plays : 0,
    totalPlayerMelds: act3Records.reduce((s, r) => s + r.playerMelds, 0),
    totalPlayerSets: act3Records.reduce((s, r) => s + r.playerSets, 0),
    totalPlayerRuns: act3Records.reduce((s, r) => s + r.playerRuns, 0),
    totalPlayerCardsDrawn: act3Records.reduce((s, r) => s + r.playerCardsDrawn, 0),
    totalPoliceMelds: act3Records.reduce((s, r) => s + r.policeMelds, 0),
    totalPoliceCardsDrawn: act3Records.reduce((s, r) => s + r.policeCardsDrawn, 0),
    totalTurns: turnsArr.reduce((s, v) => s + v, 0),
    avgTurns: act3Plays > 0 ? turnsArr.reduce((s, v) => s + v, 0) / act3Plays : null,
    mostMelds: act3Plays > 0 ? Math.max(...act3Records.map(r => r.playerMelds)) : 0,
    mostCardsDrawn: act3Plays > 0 ? Math.max(...act3Records.map(r => r.playerCardsDrawn)) : 0,
  };

  return { overall, act1, act2, act3 };
}
