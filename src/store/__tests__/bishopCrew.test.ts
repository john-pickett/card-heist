/**
 * Tests for the Bishop crew bonus (computeAct2Payout in utils/heistPayout).
 *
 * The Bishop is a passive crew member. When active on a heist, the
 * largest vault that cracks perfectly pays 6× its sum instead of 2×.
 * Multipliers do not stack: with Deadlock (×3) the vault still pays 6×.
 * If no vault hits exactly, Bishop has no effect. Does not consume any
 * inventory item.
 */

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

import { useCrewStore } from '../crewStore';
import { useInventoryStore } from '../inventoryStore';
import { useReckoningStore } from '../vaultStore';
import { Vault } from '../../types/vault';
import { computeAct2Payout } from '../../utils/heistPayout';
import { Rank, Suit } from '../../types/card';

function makeCard(rank: Rank, id: string, suit: Suit = 'spades') {
  return { rank, suit, id: `${rank}-${suit}-${id}` };
}

function makeVault(id: 0 | 1 | 2 | 3, target: 13 | 18 | 21 | 26 | 36 | 42 | 63, sum: number, isExact = false): Vault {
  return {
    id,
    target,
    cards: [],
    sum,
    isStood: isExact,
    isBusted: false,
    targetRevealed: true,
  };
}

function resetStore(overrides: Partial<ReturnType<typeof useReckoningStore.getState>> = {}): void {
  useReckoningStore.setState({
    phase: 'idle',
    deck: [],
    currentCard: null,
    currentInstanceId: null,
    vaults: [makeVault(0, 13, 0), makeVault(1, 18, 0), makeVault(2, 21, 0)],
    pendingAce: null,
    finalScore: null,
    exactHits: 0,
    busts: 0,
    aceOnes: 0,
    aceElevens: 0,
    firstExactVaultId: null,
    preBuffPhase: null,
    switchSource: null,
    fuzzyMathActive: false,
    offshoreAccountActive: false,
    allInActive: false,
    ...overrides,
  });
}

function bishopPayout(vaults: Vault[]) {
  const bishopActive = useCrewStore.getState().activeHeistCrew.includes('bishop');
  const finalScore = vaults.reduce((sum, v) => sum + (v.isStood && v.sum === v.target ? v.sum * 20 : v.sum * 10), 0);
  return computeAct2Payout({ vaults, finalScore, fuzzyMathActive: false, deadlockActive: false, bishopActive });
}

describe('Bishop crew bonus', () => {
  beforeEach(() => {
    useCrewStore.setState({ activeHeistCrew: [], unlockedIds: [], consecutiveHeists: {}, lastHeistCrew: [] });
    useInventoryStore.setState({ items: [] });
    resetStore();
  });

  test('pays 6× the sum on the exact vault when Bishop is in activeHeistCrew', () => {
    useCrewStore.setState({ activeHeistCrew: ['bishop'] });
    const payout = bishopPayout([makeVault(0, 21, 21, true), makeVault(1, 18, 10), makeVault(2, 13, 5)]);
    expect(payout.vaultResults[0].gold).toBe(1260); // 21 * 60
    expect(payout.score).toBe(1260 + 100 + 50);
  });

  test('picks the highest-paying exact vault, not the first one cracked', () => {
    useCrewStore.setState({ activeHeistCrew: ['bishop'] });
    const payout = bishopPayout([makeVault(0, 13, 13, true), makeVault(1, 18, 18, true), makeVault(2, 21, 21, true)]);
    expect(payout.vaultResults.map(v => v.bishopApplied)).toEqual([false, false, true]);
    expect(payout.vaultResults[2].gold).toBe(21 * 60);
  });

  test('does not apply when Bishop is not in activeHeistCrew', () => {
    const payout = bishopPayout([makeVault(0, 21, 21, true)]);
    expect(payout.bishopApplied).toBe(false);
    expect(payout.vaultResults[0].gold).toBe(420);
    expect(payout.score).toBe(420);
  });

  test('does not apply when activeHeistCrew has others but not Bishop', () => {
    useCrewStore.setState({ activeHeistCrew: ['knuckles', 'tico'] });
    const payout = bishopPayout([makeVault(0, 18, 18, true)]);
    expect(payout.bishopApplied).toBe(false);
    expect(payout.score).toBe(360);
  });

  test('does not apply when no vault cracks perfectly', () => {
    useCrewStore.setState({ activeHeistCrew: ['bishop'] });
    const payout = bishopPayout([makeVault(0, 13, 10), makeVault(1, 18, 15)]);
    expect(payout.bishopApplied).toBe(false);
    expect(payout.score).toBe(250);
  });

  test('All In does not multiply the Bishop bonus', () => {
    useCrewStore.setState({ activeHeistCrew: ['bishop'] });
    resetStore({ allInActive: true });
    const payout = bishopPayout([makeVault(0, 42, 42, true)]);
    expect(payout.score).toBe(42 * 60);
  });

  test('does not consume any inventory items when Bishop applies', () => {
    useCrewStore.setState({ activeHeistCrew: ['bishop'] });
    useInventoryStore.setState({ items: [{ itemId: 'inside-switch', quantity: 1 }] });
    bishopPayout([makeVault(0, 21, 21, true)]);
    expect(useInventoryStore.getState().items).toEqual([{ itemId: 'inside-switch', quantity: 1 }]);
  });

  test('applies when Bishop is active alongside other crew members', () => {
    useCrewStore.setState({ activeHeistCrew: ['knuckles', 'bishop', 'tico'] });
    const payout = bishopPayout([makeVault(0, 13, 13, true)]);
    expect(payout.vaultResults[0].gold).toBe(780); // 13 * 60
  });

  test('vaultStore tracks firstExactVaultId — set on first exact hit via assignCard', () => {
    // Vault 0 target=13: pre-load a 5 card, then assign an 8 → 5+8=13 exact
    const vault0WithFive: Vault = {
      id: 0,
      target: 13,
      cards: [{ card: makeCard('5', 'pre'), instanceId: 'pre-1' }],
      sum: 5,
      isStood: false,
      isBusted: false,
      targetRevealed: true,
    };
    resetStore({
      phase: 'assigning',
      currentCard: makeCard('8', 'a'),
      currentInstanceId: 'rec-1',
      vaults: [vault0WithFive, makeVault(1, 18, 0), makeVault(2, 21, 0)],
    });
    useReckoningStore.getState().assignCard(0);
    expect(useReckoningStore.getState().firstExactVaultId).toBe(0);
  });

  test('vaultStore firstExactVaultId is not overwritten by a second exact hit', () => {
    // Vault 0 target=13: 5 + 8 = 13 → exact
    const vault0WithFive: Vault = {
      id: 0,
      target: 13,
      cards: [{ card: makeCard('5', 'pre'), instanceId: 'pre-1' }],
      sum: 5,
      isStood: false,
      isBusted: false,
      targetRevealed: true,
    };
    resetStore({
      phase: 'assigning',
      currentCard: makeCard('8', 'a'),
      currentInstanceId: 'rec-1',
      vaults: [vault0WithFive, makeVault(1, 18, 0), makeVault(2, 21, 0)],
    });
    useReckoningStore.getState().assignCard(0);
    expect(useReckoningStore.getState().firstExactVaultId).toBe(0);

    // Now simulate a second exact hit on vault 1: 9 + 9 = 18 → exact
    const vault1WithNine: Vault = {
      id: 1,
      target: 18,
      cards: [{ card: makeCard('9', 'pre2'), instanceId: 'pre-2' }],
      sum: 9,
      isStood: false,
      isBusted: false,
      targetRevealed: true,
    };
    useReckoningStore.setState({
      phase: 'assigning',
      currentCard: makeCard('9', 'b'),
      currentInstanceId: 'rec-2',
      vaults: [
        useReckoningStore.getState().vaults[0],
        vault1WithNine,
        makeVault(2, 21, 0),
      ],
    });
    useReckoningStore.getState().assignCard(1);
    // firstExactVaultId must still be 0, not overwritten to 1
    expect(useReckoningStore.getState().firstExactVaultId).toBe(0);
  });

  test('vaultStore firstExactVaultId stays null when no exact hit occurs', () => {
    resetStore({
      phase: 'assigning',
      currentCard: makeCard('5', 'a'),
      currentInstanceId: 'rec-1',
      vaults: [makeVault(0, 13, 0), makeVault(1, 18, 0), makeVault(2, 21, 0)],
    });
    useReckoningStore.getState().assignCard(0);
    expect(useReckoningStore.getState().firstExactVaultId).toBeNull();
  });

  test('initGame resets firstExactVaultId to null', () => {
    useReckoningStore.setState({ firstExactVaultId: 2 });
    useReckoningStore.getState().initGame();
    expect(useReckoningStore.getState().firstExactVaultId).toBeNull();
  });
});
