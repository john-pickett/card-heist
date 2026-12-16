import { Card, Rank, Suit } from '../../types/card';
import { VAULT_LUCK_STARTS_AFTER } from '../../constants/vaultBalance';
import { Vault } from '../../types/vault';
import { useReckoningStore } from '../vaultStore';
import { useInventoryStore } from '../inventoryStore';

function makeCard(rank: Rank, id: string, suit: Suit = 'spades'): Card {
  return {
    rank,
    suit,
    id: `${rank}-${suit}-${id}`,
  };
}

function makeVault(id: 0 | 1 | 2 | 3, target: 13 | 18 | 21 | 26 | 36 | 42): Vault {
  return {
    id,
    target,
    cards: [],
    sum: 0,
    isStood: false,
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
    vaults: [makeVault(0, 13), makeVault(1, 18), makeVault(2, 21)],
    pendingAce: null,
    finalScore: null,
    exactHits: 0,
    busts: 0,
    aceOnes: 0,
    aceElevens: 0,
    firstExactVaultId: null,
    fuzzyMathActive: false,
    deadlockActive: false,
    wrenchReady: false,
    allInActive: false,
    luckyFlips: [],
    flips: 0,
    ...overrides,
  });
}

describe('vaultStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    resetStore();
  });

  test('a lucky flip brings up a card that finishes an open vault', () => {
    const deck = [makeCard('2', 'a'), makeCard('3', 'b'), makeCard('9', 'c'), makeCard('4', 'd')];
    resetStore({ phase: 'dealing', deck, luckyFlips: [true], vaults: [{ ...makeVault(0, 13), sum: 4 }, { ...makeVault(1, 18), isStood: true }, { ...makeVault(2, 21), isStood: true }] });
    useReckoningStore.getState().flipCard();
    expect(useReckoningStore.getState().currentCard?.rank).toBe('9');
    expect(useReckoningStore.getState().deck.map(c => c.rank)).toEqual(['3', '2', '4']);
    expect(useReckoningStore.getState().flips).toBe(1);
  });

  test('an ordinary flip, or one nothing can finish, takes the top card', () => {
    const deck = [makeCard('2', 'a'), makeCard('9', 'b')];
    const vaults = [{ ...makeVault(0, 13), sum: 4 }, { ...makeVault(1, 18), isStood: true }, { ...makeVault(2, 21), isStood: true }];
    resetStore({ phase: 'dealing', deck, luckyFlips: [false], vaults });
    useReckoningStore.getState().flipCard();
    expect(useReckoningStore.getState().currentCard?.rank).toBe('2');
    resetStore({ phase: 'dealing', deck, luckyFlips: [true], vaults: [{ ...makeVault(0, 13), sum: 1 }, vaults[1], vaults[2]] });
    useReckoningStore.getState().flipCard();
    expect(useReckoningStore.getState().currentCard?.rank).toBe('2');
  });

  test('luck never touches the cards Blueprints show', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    useReckoningStore.getState().initGame();
    const { luckyFlips } = useReckoningStore.getState();
    expect(luckyFlips.slice(0, VAULT_LUCK_STARTS_AFTER)).toEqual([false, false, false]);
    expect(luckyFlips.slice(VAULT_LUCK_STARTS_AFTER).every(Boolean)).toBe(true);
  });

  test('initGame resets counters and creates a fresh dealing state', () => {
    useReckoningStore.setState({
      phase: 'done',
      deck: [makeCard('9', 'seed')],
      currentCard: makeCard('K', 'current'),
      currentInstanceId: 'rec-999',
      pendingAce: { card: makeCard('A', 'pending'), instanceId: 'rec-998', targetVaultId: 1 },
      finalScore: 123,
      exactHits: 2,
      busts: 1,
      aceOnes: 3,
      aceElevens: 4,
    });

    useReckoningStore.getState().initGame();
    const state = useReckoningStore.getState();

    expect(state.phase).toBe('dealing');
    expect(state.deck).toHaveLength(52);
    expect(state.currentCard).toBeNull();
    expect(state.currentInstanceId).toBeNull();
    expect(state.pendingAce).toBeNull();
    expect(state.finalScore).toBeNull();
    expect(state.exactHits).toBe(0);
    expect(state.busts).toBe(0);
    expect(state.aceOnes).toBe(0);
    expect(state.aceElevens).toBe(0);
    expect(state.vaults.map(v => v.target)).toEqual([13, 18, 21]);
    expect(state.vaults.every(v => v.cards.length === 0 && !v.isBusted && !v.isStood)).toBe(true);
  });

  test('flipCard only works while dealing and deck has cards', () => {
    const c1 = makeCard('6', 'd1');
    resetStore({ phase: 'dealing', deck: [c1] });

    useReckoningStore.getState().flipCard();
    let state = useReckoningStore.getState();
    expect(state.phase).toBe('assigning');
    expect(state.currentCard).toEqual(c1);
    expect(state.currentInstanceId).not.toBeNull();
    expect(state.deck).toHaveLength(0);

    const firstId = state.currentInstanceId;
    useReckoningStore.getState().flipCard();
    state = useReckoningStore.getState();
    expect(state.currentInstanceId).toBe(firstId);
    expect(state.currentCard).toEqual(c1);
  });

  test('assignCard with non-ace updates sum and returns to dealing', () => {
    resetStore({
      phase: 'assigning',
      currentCard: makeCard('7', 'c7'),
      currentInstanceId: 'rec-a',
      deck: [makeCard('2', 'deck')],
    });

    useReckoningStore.getState().assignCard(0);
    const state = useReckoningStore.getState();
    const v0 = state.vaults[0];

    expect(state.phase).toBe('dealing');
    expect(state.currentCard).toBeNull();
    expect(state.currentInstanceId).toBeNull();
    expect(v0.sum).toBe(7);
    expect(v0.cards.map(c => c.instanceId)).toEqual(['rec-a']);
    expect(v0.isBusted).toBe(false);
    expect(v0.isStood).toBe(false);
    expect(state.exactHits).toBe(0);
    expect(state.busts).toBe(0);
  });

  test('assignCard transitions to ace phase for aces and chooseAceValue resolves with counters', () => {
    resetStore({
      phase: 'assigning',
      currentCard: makeCard('A', 'ace'),
      currentInstanceId: 'rec-ace',
      deck: [makeCard('9', 'remaining')],
    });

    useReckoningStore.getState().assignCard(1);
    let state = useReckoningStore.getState();
    expect(state.phase).toBe('ace');
    expect(state.pendingAce?.targetVaultId).toBe(1);
    expect(state.currentCard?.rank).toBe('A');

    useReckoningStore.getState().chooseAceValue(11);
    state = useReckoningStore.getState();
    expect(state.phase).toBe('dealing');
    expect(state.pendingAce).toBeNull();
    expect(state.currentCard).toBeNull();
    expect(state.currentInstanceId).toBeNull();
    expect(state.vaults[1].sum).toBe(11);
    expect(state.vaults[1].cards[0].aceValue).toBe(11);
    expect(state.aceElevens).toBe(1);
    expect(state.aceOnes).toBe(0);
  });

  test('assignCard exact-hit auto-stands vault and tracks exactHits', () => {
    const v0 = makeVault(0, 13);
    v0.cards = [{ card: makeCard('8', 'seed'), instanceId: 'seed' }];
    v0.sum = 8;
    resetStore({
      phase: 'assigning',
      currentCard: makeCard('5', 'finisher'),
      currentInstanceId: 'rec-hit',
      vaults: [v0, makeVault(1, 18), makeVault(2, 21)],
    });

    useReckoningStore.getState().assignCard(0);
    const state = useReckoningStore.getState();
    expect(state.vaults[0].sum).toBe(13);
    expect(state.vaults[0].isStood).toBe(true);
    expect(state.vaults[0].isBusted).toBe(false);
    expect(state.exactHits).toBe(1);
  });

  test('assignCard busts vault and increments bust counter', () => {
    const v0 = makeVault(0, 13);
    v0.cards = [{ card: makeCard('10', 'seed'), instanceId: 'seed' }];
    v0.sum = 10;
    resetStore({
      phase: 'assigning',
      currentCard: makeCard('5', 'bust'),
      currentInstanceId: 'rec-bust',
      vaults: [v0, makeVault(1, 18), makeVault(2, 21)],
    });

    useReckoningStore.getState().assignCard(0);
    const state = useReckoningStore.getState();
    expect(state.vaults[0].sum).toBe(15);
    expect(state.vaults[0].isBusted).toBe(true);
    expect(state.vaults[0].isStood).toBe(false);
    expect(state.busts).toBe(1);
  });

  test('assignCard does nothing when target vault is terminal', () => {
    const busted = makeVault(0, 13);
    busted.isBusted = true;
    busted.sum = 20;
    resetStore({
      phase: 'assigning',
      currentCard: makeCard('4', 'ignored'),
      currentInstanceId: 'rec-ignore',
      vaults: [busted, makeVault(1, 18), makeVault(2, 21)],
    });

    useReckoningStore.getState().assignCard(0);
    const state = useReckoningStore.getState();
    expect(state.phase).toBe('assigning');
    expect(state.currentCard?.rank).toBe('4');
    expect(state.vaults[0].sum).toBe(20);
    expect(state.exactHits).toBe(0);
    expect(state.busts).toBe(0);
  });

  test('standVault can end the game and compute finalScore with exact-hit bonus and bust zeroing', () => {
    const v0 = makeVault(0, 13);
    v0.sum = 13;
    v0.isStood = true;
    const v1 = makeVault(1, 18);
    v1.sum = 19;
    v1.isBusted = true;
    const v2 = makeVault(2, 21);
    v2.sum = 7;

    resetStore({
      phase: 'dealing',
      deck: [makeCard('9', 'left')], // game should end from all-terminal, not deck-empty
      vaults: [v0, v1, v2],
    });

    useReckoningStore.getState().standVault(2);
    const state = useReckoningStore.getState();

    expect(state.vaults[2].isStood).toBe(true);
    expect(state.phase).toBe('done');
    expect(state.finalScore).toBe(330); // (13*2 + 0 + 7) * 10
  });

  test('deck-empty condition ends game after chooseAceValue', () => {
    const v0 = makeVault(0, 13);
    v0.sum = 2;
    v0.cards = [{ card: makeCard('2', 'seed'), instanceId: 'seed' }];
    resetStore({
      phase: 'ace',
      deck: [],
      vaults: [v0, makeVault(1, 18), makeVault(2, 21)],
      pendingAce: { card: makeCard('A', 'pending'), instanceId: 'rec-pending', targetVaultId: 0 },
    });

    useReckoningStore.getState().chooseAceValue(1);
    const state = useReckoningStore.getState();

    expect(state.vaults[0].sum).toBe(3);
    expect(state.phase).toBe('done');
    expect(state.finalScore).toBe(30);
    expect(state.aceOnes).toBe(1);
  });

  describe('fuzzy-math passive buff', () => {
    beforeEach(() => {
      useInventoryStore.setState({ items: [] });
    });

    // ── initGame + inventory consumption ─────────────────────────────────

    test('initGame with fuzzy-math in inventory sets fuzzyMathActive and removes item', () => {
      useInventoryStore.setState({ items: [{ itemId: 'fuzzy-math', quantity: 1 }] });
      useReckoningStore.getState().initGame(['fuzzy-math']);
      const state = useReckoningStore.getState();
      expect(state.fuzzyMathActive).toBe(true);
      expect(useInventoryStore.getState().items.find(e => e.itemId === 'fuzzy-math')).toBeUndefined();
    });

    test('initGame without fuzzy-math leaves fuzzyMathActive false and inventory unchanged', () => {
      useInventoryStore.setState({ items: [{ itemId: 'other-item', quantity: 2 }] });
      useReckoningStore.getState().initGame();
      const state = useReckoningStore.getState();
      expect(state.fuzzyMathActive).toBe(false);
      expect(useInventoryStore.getState().items).toHaveLength(1);
    });

    test('initGame with fuzzy-math qty=2 sets fuzzyMathActive and decrements quantity to 1', () => {
      useInventoryStore.setState({ items: [{ itemId: 'fuzzy-math', quantity: 2 }] });
      useReckoningStore.getState().initGame(['fuzzy-math']);
      const state = useReckoningStore.getState();
      expect(state.fuzzyMathActive).toBe(true);
      const entry = useInventoryStore.getState().items.find(e => e.itemId === 'fuzzy-math');
      expect(entry?.quantity).toBe(1);
    });

    // ── assignCard with fuzzyMathActive ───────────────────────────────────

    test('assignCard: sum at target+1 counts as exact and auto-stands', () => {
      // vault target=13, sum=9, assign 5 → sum=14 (target+1)
      const v0 = makeVault(0, 13);
      v0.cards = [{ card: makeCard('9', 'c9'), instanceId: 'iid-9' }];
      v0.sum = 9;
      resetStore({
        phase: 'assigning',
        currentCard: makeCard('5', 'c5'),
        currentInstanceId: 'rec-5',
        vaults: [v0, makeVault(1, 18), makeVault(2, 21)],
        fuzzyMathActive: true,
        deck: [makeCard('2', 'remain')],
      });

      useReckoningStore.getState().assignCard(0);
      const state = useReckoningStore.getState();
      expect(state.vaults[0].sum).toBe(14);
      expect(state.vaults[0].isBusted).toBe(false);
      expect(state.vaults[0].isStood).toBe(true);
      expect(state.exactHits).toBe(1);
    });

    test('assignCard: sum at target+3 is not busted (grace zone upper bound)', () => {
      // vault target=13, sum=9, assign 7 → sum=16 (target+3)
      const v0 = makeVault(0, 13);
      v0.cards = [{ card: makeCard('9', 'c9b'), instanceId: 'iid-9b' }];
      v0.sum = 9;
      resetStore({
        phase: 'assigning',
        currentCard: makeCard('7', 'c7'),
        currentInstanceId: 'rec-7',
        vaults: [v0, makeVault(1, 18), makeVault(2, 21)],
        fuzzyMathActive: true,
        deck: [makeCard('2', 'remain')],
      });

      useReckoningStore.getState().assignCard(0);
      const state = useReckoningStore.getState();
      expect(state.vaults[0].sum).toBe(16);
      expect(state.vaults[0].isBusted).toBe(false);
    });

    test('assignCard: sum at target+4 busts (over grace zone)', () => {
      // vault target=13, sum=10, assign 7 → sum=17 (target+4)
      const v0 = makeVault(0, 13);
      v0.cards = [{ card: makeCard('10', 'c10'), instanceId: 'iid-10' }];
      v0.sum = 10;
      resetStore({
        phase: 'assigning',
        currentCard: makeCard('7', 'c7b'),
        currentInstanceId: 'rec-7b',
        vaults: [v0, makeVault(1, 18), makeVault(2, 21)],
        fuzzyMathActive: true,
        deck: [makeCard('2', 'remain')],
      });

      useReckoningStore.getState().assignCard(0);
      const state = useReckoningStore.getState();
      expect(state.vaults[0].sum).toBe(17);
      expect(state.vaults[0].isBusted).toBe(true);
    });

    test('assignCard: exact hit on target still auto-stands', () => {
      // vault target=13, sum=8, assign 5 → sum=13 (exact hit)
      const v0 = makeVault(0, 13);
      v0.cards = [{ card: makeCard('8', 'c8'), instanceId: 'iid-8' }];
      v0.sum = 8;
      resetStore({
        phase: 'assigning',
        currentCard: makeCard('5', 'c5b'),
        currentInstanceId: 'rec-5b',
        vaults: [v0, makeVault(1, 18), makeVault(2, 21)],
        fuzzyMathActive: true,
        deck: [makeCard('2', 'remain')],
      });

      useReckoningStore.getState().assignCard(0);
      const state = useReckoningStore.getState();
      expect(state.vaults[0].sum).toBe(13);
      expect(state.vaults[0].isStood).toBe(true);
      expect(state.vaults[0].isBusted).toBe(false);
    });

    test('assignCard: without fuzzyMathActive, sum at target+1 busts normally', () => {
      // vault target=13, sum=9, assign 5 → sum=14 (target+1), no grace
      const v0 = makeVault(0, 13);
      v0.cards = [{ card: makeCard('9', 'c9c'), instanceId: 'iid-9c' }];
      v0.sum = 9;
      resetStore({
        phase: 'assigning',
        currentCard: makeCard('5', 'c5c'),
        currentInstanceId: 'rec-5c',
        vaults: [v0, makeVault(1, 18), makeVault(2, 21)],
        fuzzyMathActive: false,
        deck: [makeCard('2', 'remain')],
      });

      useReckoningStore.getState().assignCard(0);
      const state = useReckoningStore.getState();
      expect(state.vaults[0].sum).toBe(14);
      expect(state.vaults[0].isBusted).toBe(true);
    });

    // ── chooseAceValue with fuzzyMathActive ───────────────────────────────

    test('chooseAceValue: ace value results in grace zone sum → not busted', () => {
      // vault target=13, sum=5, choose A=11 → sum=16 (target+3, grace)
      const v0 = makeVault(0, 13);
      v0.cards = [{ card: makeCard('5', 'c5ace'), instanceId: 'iid-5ace' }];
      v0.sum = 5;
      resetStore({
        phase: 'ace',
        vaults: [v0, makeVault(1, 18), makeVault(2, 21)],
        pendingAce: { card: makeCard('A', 'cAace'), instanceId: 'rec-Aace', targetVaultId: 0 },
        fuzzyMathActive: true,
        deck: [makeCard('2', 'remain')],
      });

      useReckoningStore.getState().chooseAceValue(11);
      const state = useReckoningStore.getState();
      expect(state.vaults[0].sum).toBe(16);
      expect(state.vaults[0].isBusted).toBe(false);
    });

    // ── standVault from grace zone ────────────────────────────────────────

    test('standVault on grace zone vault sets isStood without busting', () => {
      const v0 = makeVault(0, 13);
      v0.sum = 15; // target+2, in grace zone
      v0.cards = [
        { card: makeCard('9', 'c9g'), instanceId: 'iid-9g' },
        { card: makeCard('6', 'c6g'), instanceId: 'iid-6g' },
      ];
      resetStore({
        phase: 'dealing',
        vaults: [v0, makeVault(1, 18), makeVault(2, 21)],
        fuzzyMathActive: true,
        deck: [makeCard('2', 'remain')],
      });

      useReckoningStore.getState().standVault(0);
      const state = useReckoningStore.getState();
      expect(state.vaults[0].isStood).toBe(true);
      expect(state.vaults[0].isBusted).toBe(false);
    });

    // ── cross-action consistency ──────────────────────────────────────────

    // ── checkGameEnd interaction ───────────────────────────────────────────

    test('standing the last open vault ends the game', () => {
      const v0 = makeVault(0, 13);
      v0.sum = 11;
      v0.cards = [
        { card: makeCard('9', 'c9ge'), instanceId: 'iid-9ge' },
        { card: makeCard('2', 'c2ge'), instanceId: 'iid-2ge' },
      ];
      const v1 = makeVault(1, 18);
      v1.isStood = true;
      v1.sum = 15;
      const v2 = makeVault(2, 21);
      v2.isStood = true;
      v2.sum = 19;
      resetStore({
        phase: 'dealing',
        deck: [makeCard('2', 'remain')],
        vaults: [v0, v1, v2],
        fuzzyMathActive: true,
      });

      useReckoningStore.getState().standVault(0);
      const state = useReckoningStore.getState();
      expect(state.vaults[0].isStood).toBe(true);
      expect(state.phase).toBe('done');
    });

    test('landing in the overshoot zone scores as exact', () => {
      const v0 = makeVault(0, 13);
      v0.cards = [{ card: makeCard('9', 'c9gr'), instanceId: 'iid-9gr' }];
      v0.sum = 9;
      const v1 = makeVault(1, 18);
      v1.isStood = true;
      v1.sum = 15;
      const v2 = makeVault(2, 21);
      v2.isStood = true;
      v2.sum = 19;
      resetStore({
        phase: 'assigning',
        currentCard: makeCard('5', 'c5gr'),
        currentInstanceId: 'rec-5gr',
        deck: [],
        vaults: [v0, v1, v2],
        fuzzyMathActive: true,
      });

      useReckoningStore.getState().assignCard(0);
      const state = useReckoningStore.getState();
      expect(state.vaults[0].sum).toBe(14);
      expect(state.vaults[0].isStood).toBe(true);
      // v0 exact: 14*20=280, v1: 15*10=150, v2: 19*10=190
      expect(state.phase).toBe('done');
      expect(state.finalScore).toBe(620);
    });

    test('initGame with fuzzy-math in inventory but not selected → fuzzyMathActive false, item not consumed', () => {
      useInventoryStore.setState({ items: [{ itemId: 'fuzzy-math', quantity: 1 }] });
      useReckoningStore.getState().initGame([]);
      const state = useReckoningStore.getState();
      expect(state.fuzzyMathActive).toBe(false);
      expect(useInventoryStore.getState().items.find(e => e.itemId === 'fuzzy-math')).toBeDefined();
    });

    // ── second game reset ──────────────────────────────────────────────────

    test('initGame called second time after fuzzyMathActive game: item already consumed → fuzzyMathActive false', () => {
      // First game consumed the item
      useInventoryStore.setState({ items: [{ itemId: 'fuzzy-math', quantity: 1 }] });
      useReckoningStore.getState().initGame(['fuzzy-math']);
      expect(useReckoningStore.getState().fuzzyMathActive).toBe(true);
      expect(useInventoryStore.getState().items.find(e => e.itemId === 'fuzzy-math')).toBeUndefined();

      // Second game — no more fuzzy-math
      useReckoningStore.getState().initGame(['fuzzy-math']);
      expect(useReckoningStore.getState().fuzzyMathActive).toBe(false);
    });
  });

  describe('all-in passive buff', () => {
    beforeEach(() => {
      useInventoryStore.setState({ items: [] });
    });

    test('initGame with all-in → allInActive true, item consumed', () => {
      useInventoryStore.setState({ items: [{ itemId: 'all-in', quantity: 1 }] });
      useReckoningStore.getState().initGame(['all-in']);
      const state = useReckoningStore.getState();
      expect(state.allInActive).toBe(true);
      expect(useInventoryStore.getState().items.find(e => e.itemId === 'all-in')).toBeUndefined();
    });

    test('initGame without all-in → allInActive false, inventory unchanged', () => {
      useInventoryStore.setState({ items: [{ itemId: 'other-item', quantity: 2 }] });
      useReckoningStore.getState().initGame();
      const state = useReckoningStore.getState();
      expect(state.allInActive).toBe(false);
      expect(useInventoryStore.getState().items).toHaveLength(1);
    });

    test('initGame with all-in in inventory but not selected → allInActive false, item not consumed', () => {
      useInventoryStore.setState({ items: [{ itemId: 'all-in', quantity: 1 }] });
      useReckoningStore.getState().initGame([]);
      const state = useReckoningStore.getState();
      expect(state.allInActive).toBe(false);
      expect(useInventoryStore.getState().items.find(e => e.itemId === 'all-in')).toBeDefined();
    });

    test('initGame with all-in → 3 vaults, targets [26, 36, 42]', () => {
      useInventoryStore.setState({ items: [{ itemId: 'all-in', quantity: 1 }] });
      useReckoningStore.getState().initGame(['all-in']);
      const state = useReckoningStore.getState();
      expect(state.vaults).toHaveLength(3);
      expect(state.vaults.map(v => v.target)).toEqual([26, 36, 42]);
    });

    test('standVault with allInActive: score is not multiplied (only targets double)', () => {
      const v0 = makeVault(0, 26);
      v0.sum = 20; v0.isStood = true;
      const v1 = makeVault(1, 36);
      v1.sum = 30; v1.isStood = true;
      const v2 = makeVault(2, 42);
      v2.sum = 25;
      resetStore({
        phase: 'dealing',
        deck: [],
        vaults: [v0, v1, v2],
        allInActive: true,
      });

      useReckoningStore.getState().standVault(2);
      const state = useReckoningStore.getState();
      expect(state.phase).toBe('done');
      // non-exact: (20 + 30 + 25) * 10 = 750
      expect(state.finalScore).toBe(750);
    });

    test('assignCard with allInActive: non-exact vaults score sum × 10', () => {
      const v0 = makeVault(0, 26);
      v0.cards = [{ card: makeCard('K', 'cK'), instanceId: 'iid-K' }];
      v0.sum = 10;
      const v1 = makeVault(1, 36);
      v1.isStood = true; v1.sum = 30;
      const v2 = makeVault(2, 42);
      v2.isStood = true; v2.sum = 35;
      resetStore({
        phase: 'assigning',
        currentCard: makeCard('K', 'cK2'),
        currentInstanceId: 'rec-K2',
        deck: [],
        vaults: [v0, v1, v2],
        allInActive: true,
      });

      // assign K (10) to v0 → sum=20, not exact (target=26); deck empty → game ends
      useReckoningStore.getState().assignCard(0);
      const state = useReckoningStore.getState();
      expect(state.phase).toBe('done');
      // v0: 20*10=200, v1: 30*10=300, v2: 35*10=350 → 850
      expect(state.finalScore).toBe(850);
    });

    test('allInActive: exact hit vault scores sum × 2 × 10', () => {
      const v0 = makeVault(0, 26);
      // [6, K] → computeSum = 16; assign K → 26 exact hit
      v0.cards = [
        { card: makeCard('6', 'c6ex'), instanceId: 'iid-6ex' },
        { card: makeCard('K', 'cKex'), instanceId: 'iid-Kex' },
      ];
      v0.sum = 16;
      const v1 = makeVault(1, 36);
      v1.isStood = true; v1.sum = 30;
      const v2 = makeVault(2, 42);
      v2.isStood = true; v2.sum = 35;
      resetStore({
        phase: 'assigning',
        currentCard: makeCard('K', 'cK2ex'),
        currentInstanceId: 'rec-K2ex',
        deck: [],
        vaults: [v0, v1, v2],
        allInActive: true,
      });

      // assign K (10) to v0 → computeSum([6,K,K]) = 26 exact; deck empty → game ends
      useReckoningStore.getState().assignCard(0);
      const state = useReckoningStore.getState();
      expect(state.vaults[0].sum).toBe(26);
      expect(state.vaults[0].isStood).toBe(true);
      // v0 exact: 26*2*10=520, v1: 30*10=300, v2: 35*10=350 → 1170
      expect(state.finalScore).toBe(1170);
    });

    test('allInActive: busted vault still scores 0', () => {
      // v0 busted, v1 stood, v2 not stood → stand v2 → all terminal → game ends
      const v0 = makeVault(0, 26);
      v0.isBusted = true; v0.sum = 30;
      const v1 = makeVault(1, 36);
      v1.isStood = true; v1.sum = 30;
      const v2 = makeVault(2, 42);
      v2.sum = 35;
      resetStore({
        phase: 'dealing',
        deck: [makeCard('2', 'remain')],
        vaults: [v0, v1, v2],
        allInActive: true,
      });

      useReckoningStore.getState().standVault(2);
      const state = useReckoningStore.getState();
      expect(state.phase).toBe('done');
      // v0 busted: 0, v1: 30*10=300, v2: 35*10=350 → 650
      expect(state.finalScore).toBe(650);
    });

    test('allInActive + fuzzyMathActive: bust threshold = doubled target + 3', () => {
      // vault target=26, fuzzy adds 3 → threshold=29; [K,9]=19, assign K → 29 → not busted
      const v0 = makeVault(0, 26);
      v0.cards = [
        { card: makeCard('K', 'cKfz'), instanceId: 'iid-Kfz' },
        { card: makeCard('9', 'c9fz'), instanceId: 'iid-9fz' },
      ];
      v0.sum = 19;
      resetStore({
        phase: 'assigning',
        currentCard: makeCard('K', 'cKfz2'),
        currentInstanceId: 'rec-Kfz2',
        deck: [makeCard('2', 'remain')],
        vaults: [v0, makeVault(1, 36), makeVault(2, 42)],
        allInActive: true,
        fuzzyMathActive: true,
      });

      useReckoningStore.getState().assignCard(0); // computeSum([K,9,K])=29, threshold=29 → not busted
      const state = useReckoningStore.getState();
      expect(state.vaults[0].sum).toBe(29);
      expect(state.vaults[0].isBusted).toBe(false);
    });

    test('allInActive + fuzzyMathActive: sum at doubled target + 4 busts', () => {
      // vault target=26, threshold=29, sum=30 → busted
      const v0 = makeVault(0, 26);
      v0.cards = [{ card: makeCard('9', 'c9fz2'), instanceId: 'iid-9fz2' }, { card: makeCard('K', 'cKfz2'), instanceId: 'iid-Kfz2' }];
      v0.sum = 19;
      resetStore({
        phase: 'assigning',
        currentCard: makeCard('J', 'cJfz2'),
        currentInstanceId: 'rec-Jfz2',
        deck: [makeCard('2', 'remain')],
        vaults: [v0, makeVault(1, 36), makeVault(2, 42)],
        allInActive: true,
        fuzzyMathActive: true,
      });

      // 19 + 10(J) = 29, still under threshold... let me recalculate:
      // v0.sum=19 is wrong for 9+K=19. Let's use a different setup:
      // v0 has [9,K] → sum=19, assign J(10) → 29, threshold=29 → not busted
      // We need to bust: start at sum=20, assign J → 30 > 29 → busted
      const v0b = makeVault(0, 26);
      v0b.cards = [{ card: makeCard('K', 'cKb2'), instanceId: 'iid-Kb2' }, { card: makeCard('K', 'cKb3'), instanceId: 'iid-Kb3' }];
      v0b.sum = 20;
      resetStore({
        phase: 'assigning',
        currentCard: makeCard('J', 'cJb2'),
        currentInstanceId: 'rec-Jb2',
        deck: [makeCard('2', 'remain')],
        vaults: [v0b, makeVault(1, 36), makeVault(2, 42)],
        allInActive: true,
        fuzzyMathActive: true,
      });

      useReckoningStore.getState().assignCard(0); // 20+10=30 > 29 → busted
      const state = useReckoningStore.getState();
      expect(state.vaults[0].sum).toBe(30);
      expect(state.vaults[0].isBusted).toBe(true);
    });

    test('second initGame after all-in consumed: allInActive resets to false, targets back to [13, 18, 21]', () => {
      useInventoryStore.setState({ items: [{ itemId: 'all-in', quantity: 1 }] });
      useReckoningStore.getState().initGame(['all-in']);
      expect(useReckoningStore.getState().allInActive).toBe(true);
      expect(useReckoningStore.getState().vaults.map(v => v.target)).toEqual([26, 36, 42]);

      // Second game — item already consumed
      useReckoningStore.getState().initGame(['all-in']);
      const state = useReckoningStore.getState();
      expect(state.allInActive).toBe(false);
      expect(state.vaults).toHaveLength(3);
      expect(state.vaults.map(v => v.target)).toEqual([13, 18, 21]);
    });
  });
});
