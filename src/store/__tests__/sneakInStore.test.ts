import { Rank, Suit } from '../../types/card';
import { AreaId, SneakInArea, SneakInCard } from '../../types/sneakin';
import { useSneakInStore } from '../sneakInStore';
import { useInventoryStore } from '../inventoryStore';

function makeCard(rank: Rank, id: string, suit: Suit = 'spades'): SneakInCard {
  return {
    instanceId: id,
    card: {
      rank,
      suit,
      id: `${rank}-${suit}-${id}`,
    },
  };
}

function makeArea(id: AreaId, target: number, isUnlocked: boolean): SneakInArea {
  return {
    id,
    target,
    cards: [],
    isSolved: false,
    isUnlocked,
    failedCombos: [],
  };
}

function resetSneakInStore(hand: SneakInCard[], areas: SneakInArea[]): void {
  useSneakInStore.setState({
    phase: 'idle',
    hand,
    areas,
    selectedCard: null,
    selectedSource: null,
    startTime: null,
    endTime: null,
    totalMoves: 0,
    solution: null,
    timeBonusMs: 0,
    knucklesHints: null,
    bonusCutActive: false,
    quickFingersActive: false,
  });
}

const defaultAreas = (): SneakInArea[] => [
  makeArea(0, 8, true),
  makeArea(1, 10, false),
  makeArea(2, 12, false),
  makeArea(3, 14, false),
];

describe('sneakInStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    resetSneakInStore([], [
      makeArea(0, 8, true),
      makeArea(1, 10, false),
      makeArea(2, 12, false),
      makeArea(3, 14, false),
    ]);
  });

  test('moveCard starts timer, transitions to playing, and unlocks next area when solved', () => {
    const c4 = makeCard('4', 'c4');
    const c6 = makeCard('6', 'c6');
    resetSneakInStore(
      [c4, c6],
      [
        makeArea(0, 10, true),
        makeArea(1, 12, false),
        makeArea(2, 14, false),
        makeArea(3, 16, false),
      ]
    );

    jest.spyOn(Date, 'now').mockReturnValue(1000);
    useSneakInStore.getState().moveCard(c4, 'hand', 0);
    useSneakInStore.getState().moveCard(c6, 'hand', 0);

    const state = useSneakInStore.getState();
    expect(state.phase).toBe('playing');
    expect(state.startTime).toBe(1000);
    expect(state.totalMoves).toBe(2);
    expect(state.areas[0].isSolved).toBe(true);
    expect(state.areas[1].isUnlocked).toBe(true);
  });

  test('moveCard to locked area is rejected without state mutation', () => {
    const c5 = makeCard('5', 'c5');
    resetSneakInStore(
      [c5],
      [
        makeArea(0, 10, true),
        makeArea(1, 12, false),
        makeArea(2, 14, false),
        makeArea(3, 16, false),
      ]
    );

    useSneakInStore.getState().moveCard(c5, 'hand', 1);
    const state = useSneakInStore.getState();

    expect(state.hand.map(c => c.instanceId)).toEqual(['c5']);
    expect(state.areas[1].cards).toHaveLength(0);
    expect(state.totalMoves).toBe(0);
    expect(state.phase).toBe('idle');
    expect(state.startTime).toBeNull();
  });

  test('placeOnArea can complete the game and sets endTime', () => {
    const winning = makeCard('5', 'win');
    const areas = [
      makeArea(0, 6, true),
      makeArea(1, 7, true),
      makeArea(2, 9, true),
      makeArea(3, 8, true),
    ];
    areas[0].cards = [makeCard('2', 'a0a'), makeCard('4', 'a0b')];
    areas[0].isSolved = true;
    areas[1].cards = [makeCard('3', 'a1a'), makeCard('4', 'a1b')];
    areas[1].isSolved = true;
    areas[2].cards = [makeCard('4', 'a2a'), makeCard('5', 'a2b')];
    areas[2].isSolved = true;
    areas[3].cards = [makeCard('3', 'a3a')];

    resetSneakInStore([], areas);
    useSneakInStore.setState({
      selectedCard: winning,
      selectedSource: 'hand',
      phase: 'playing',
      startTime: 111,
      totalMoves: 5,
    });

    jest.spyOn(Date, 'now').mockReturnValue(222);
    useSneakInStore.getState().placeOnArea(3);

    const state = useSneakInStore.getState();
    expect(state.phase).toBe('done');
    expect(state.endTime).toBe(222);
    expect(state.totalMoves).toBe(6);
    expect(state.areas[3].isSolved).toBe(true);
    expect(state.selectedCard).toBeNull();
  });

  test('returnAreaToHand clears area and records failed combos of size >= 2', () => {
    const c3 = makeCard('3', 'c3');
    const c5 = makeCard('5', 'c5');
    const c8 = makeCard('8', 'c8');
    const areas = [
      makeArea(0, 8, true),
      makeArea(1, 12, true),
      makeArea(2, 14, false),
      makeArea(3, 16, false),
    ];
    areas[0].cards = [c3, c5];
    areas[0].isSolved = true;
    areas[1].cards = [c8];

    resetSneakInStore([], areas);
    useSneakInStore.setState({ phase: 'playing' });

    useSneakInStore.getState().returnAreaToHand(0);
    useSneakInStore.getState().returnAreaToHand(1);
    const state = useSneakInStore.getState();

    expect(state.hand.map(c => c.instanceId).sort()).toEqual(['c3', 'c5', 'c8']);
    expect(state.areas[0].cards).toHaveLength(0);
    expect(state.areas[0].failedCombos).toHaveLength(1);
    expect(state.areas[1].failedCombos).toHaveLength(0);
  });

  test('returnAreaToHand keeps only the most recent failed combo for an area', () => {
    const c2 = makeCard('2', 'c2');
    const c4 = makeCard('4', 'c4');
    const c6 = makeCard('6', 'c6');
    const c7 = makeCard('7', 'c7');
    const areas = [
      makeArea(0, 8, true),
      makeArea(1, 12, false),
      makeArea(2, 14, false),
      makeArea(3, 16, false),
    ];
    areas[0].cards = [c2, c6];

    resetSneakInStore([], areas);
    useSneakInStore.setState({ phase: 'playing' });

    useSneakInStore.getState().returnAreaToHand(0);
    useSneakInStore.setState((state) => ({
      hand: state.hand.filter(c => c.instanceId !== 'c4' && c.instanceId !== 'c7'),
      areas: state.areas.map(a => (a.id === 0 ? { ...a, cards: [c4, c7] } : a)),
    }));
    useSneakInStore.getState().returnAreaToHand(0);

    const latest = useSneakInStore.getState().areas[0].failedCombos;
    expect(latest).toHaveLength(1);
    expect(latest[0].map(c => c.instanceId)).toEqual(['c4', 'c7']);
  });

  test('timeoutGame endTime accounts for timeBonusMs', () => {
    useSneakInStore.setState({ phase: 'playing', startTime: 1000, timeBonusMs: 60_000 });
    useSneakInStore.getState().timeoutGame();
    expect(useSneakInStore.getState().phase).toBe('timeout');
    expect(useSneakInStore.getState().endTime).toBe(181_000); // 1000 + 120000 + 60000
  });

  test('initGame resets timeBonusMs to 0', () => {
    useSneakInStore.setState({ timeBonusMs: 60_000 });
    useSneakInStore.getState().initGame();
    expect(useSneakInStore.getState().timeBonusMs).toBe(0);
  });

  // ---------------------------------------------------------------------------
  // Quick Fingers perk
  // ---------------------------------------------------------------------------

  test('Quick Fingers starts the first area solved, opens the second and is used up', () => {
    useInventoryStore.setState({ items: [{ itemId: 'quick-fingers', quantity: 1 }] });
    useSneakInStore.getState().initGame([], ['quick-fingers']);
    const state = useSneakInStore.getState();
    expect(state.quickFingersActive).toBe(true);
    expect(state.areas[0].isSolved).toBe(true);
    expect(state.areas[1].isUnlocked).toBe(true);
    expect(state.hand.length + state.areas[0].cards.length).toBe(10);
    expect(state.phase).toBe('idle');
    expect(state.totalMoves).toBe(0);
    expect(useInventoryStore.getState().items.find(e => e.itemId === 'quick-fingers')).toBeUndefined();
  });

  test('Quick Fingers does nothing unless it is packed', () => {
    useInventoryStore.setState({ items: [] });
    useSneakInStore.getState().initGame([], ['quick-fingers']);
    const state = useSneakInStore.getState();
    expect(state.quickFingersActive).toBe(false);
    expect(state.areas[0].isSolved).toBe(false);
    expect(state.areas[0].cards).toHaveLength(0);
  });

  test('a redeal keeps Quick Fingers working on the new deal', () => {
    useInventoryStore.setState({ items: [{ itemId: 'quick-fingers', quantity: 1 }] });
    useSneakInStore.getState().initGame([], ['quick-fingers']);
    expect(useSneakInStore.getState().redeal()).toBe(true);
    expect(useSneakInStore.getState().areas[0].isSolved).toBe(true);
  });

  test('selectCard swaps lifted cards and deselect returns lifted card', () => {
    const h1 = makeCard('2', 'h1');
    const h2 = makeCard('9', 'h2');
    resetSneakInStore(
      [h1, h2],
      [
        makeArea(0, 10, true),
        makeArea(1, 12, false),
        makeArea(2, 14, false),
        makeArea(3, 16, false),
      ]
    );

    useSneakInStore.getState().selectCard(h1, 'hand');
    let state = useSneakInStore.getState();
    expect(state.selectedCard?.instanceId).toBe('h1');
    expect(state.hand.map(c => c.instanceId)).toEqual(['h2']);

    useSneakInStore.getState().selectCard(h2, 'hand');
    state = useSneakInStore.getState();
    expect(state.selectedCard?.instanceId).toBe('h2');
    expect(state.hand.map(c => c.instanceId).sort()).toEqual(['h1']);

    useSneakInStore.getState().deselect();
    state = useSneakInStore.getState();
    expect(state.selectedCard).toBeNull();
    expect(state.hand.map(c => c.instanceId).sort()).toEqual(['h1', 'h2']);
  });
});

// ---------------------------------------------------------------------------
// Knuckles crew member — knucklesHints
// ---------------------------------------------------------------------------

describe('Knuckles crew — knucklesHints', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    resetSneakInStore([], [
      makeArea(0, 8, true),
      makeArea(1, 10, false),
      makeArea(2, 12, false),
      makeArea(3, 14, false),
    ]);
  });

  test('initGame without crew sets knucklesHints to null', () => {
    useSneakInStore.getState().initGame();
    expect(useSneakInStore.getState().knucklesHints).toBeNull();
  });

  test('initGame with empty crew array sets knucklesHints to null', () => {
    useSneakInStore.getState().initGame([]);
    expect(useSneakInStore.getState().knucklesHints).toBeNull();
  });

  test('initGame with knuckles sets knucklesHints to a non-null object', () => {
    useSneakInStore.getState().initGame(['knuckles']);
    expect(useSneakInStore.getState().knucklesHints).not.toBeNull();
  });

  test('initGame with knuckles produces hints for exactly 2 areas', () => {
    useSneakInStore.getState().initGame(['knuckles']);
    const { knucklesHints } = useSneakInStore.getState();
    expect(knucklesHints).not.toBeNull();
    expect(Object.keys(knucklesHints!).length).toBe(2);
  });

  test('each hint card rank matches a card in the solution for that area', () => {
    useSneakInStore.getState().initGame(['knuckles']);
    const { knucklesHints, solution } = useSneakInStore.getState();
    expect(knucklesHints).not.toBeNull();
    expect(solution).not.toBeNull();
    for (const [areaKey, hint] of Object.entries(knucklesHints!)) {
      const areaIdx = parseInt(areaKey, 10);
      expect(hint).toBeDefined();
      const hintRank = parseInt(hint!.card.rank, 10);
      expect(solution![areaIdx].cards).toContain(hintRank);
    }
  });

  test('each hint card instanceId is present in the hand', () => {
    useSneakInStore.getState().initGame(['knuckles']);
    const { knucklesHints, hand } = useSneakInStore.getState();
    expect(knucklesHints).not.toBeNull();
    const handIds = hand.map(c => c.instanceId);
    for (const hint of Object.values(knucklesHints!)) {
      expect(hint).toBeDefined();
      expect(handIds).toContain(hint!.instanceId);
    }
  });

  test('knuckles active with other crew IDs still sets hints correctly', () => {
    useSneakInStore.getState().initGame(['jinx', 'knuckles', 'tico']);
    const { knucklesHints } = useSneakInStore.getState();
    expect(knucklesHints).not.toBeNull();
    expect(Object.keys(knucklesHints!).length).toBe(2);
  });

  test('initGame with knuckles then initGame without resets knucklesHints to null', () => {
    useSneakInStore.getState().initGame(['knuckles']);
    expect(useSneakInStore.getState().knucklesHints).not.toBeNull();
    useSneakInStore.getState().initGame();
    expect(useSneakInStore.getState().knucklesHints).toBeNull();
  });

  test('knucklesHints are computed from the same hand returned in state', () => {
    // Verifies no cross-game contamination: hints reference cards from the current hand
    useSneakInStore.getState().initGame(['knuckles']);
    const state1 = useSneakInStore.getState();
    const ids1 = Object.values(state1.knucklesHints!).map(c => c!.instanceId);

    useSneakInStore.getState().initGame(['knuckles']);
    const state2 = useSneakInStore.getState();
    const ids2 = Object.values(state2.knucklesHints!).map(c => c!.instanceId);

    // Each hint's instanceId must be in its own heist's hand
    for (const id of ids1) {
      expect(state1.hand.map(c => c.instanceId)).toContain(id);
    }
    for (const id of ids2) {
      expect(state2.hand.map(c => c.instanceId)).toContain(id);
    }
  });

  test('hinted areas vary across multiple games (randomness check)', () => {
    // Run 30 games and collect the sets of hinted area indices.
    // If the selection were fixed, every run would produce the same pair.
    // The probability of 30 consecutive identical pairs is astronomically small.
    const seenPairs = new Set<string>();
    for (let run = 0; run < 30; run++) {
      useSneakInStore.getState().initGame(['knuckles']);
      const { knucklesHints } = useSneakInStore.getState();
      const key = Object.keys(knucklesHints!).sort().join(',');
      seenPairs.add(key);
    }
    // Expect at least 2 distinct pairs across 30 runs
    expect(seenPairs.size).toBeGreaterThan(1);
  });

  // ── bonus-cut perk selection ──────────────────────────────────────────────

  test('initGame with bonus-cut in inventory and selected → bonusCutActive true', () => {
    useInventoryStore.setState({ items: [{ itemId: 'bonus-cut', quantity: 1 }] });
    useSneakInStore.getState().initGame([], ['bonus-cut']);
    expect(useSneakInStore.getState().bonusCutActive).toBe(true);
  });

  test('initGame with bonus-cut in inventory but not selected → bonusCutActive false, item not consumed', () => {
    useInventoryStore.setState({ items: [{ itemId: 'bonus-cut', quantity: 1 }] });
    useSneakInStore.getState().initGame([], []);
    expect(useSneakInStore.getState().bonusCutActive).toBe(false);
    expect(useInventoryStore.getState().items.find(e => e.itemId === 'bonus-cut')?.quantity).toBe(1);
  });

  test('initGame without bonus-cut in inventory → bonusCutActive false', () => {
    useInventoryStore.setState({ items: [] });
    useSneakInStore.getState().initGame([], ['bonus-cut']);
    expect(useSneakInStore.getState().bonusCutActive).toBe(false);
  });

  test('initGame resets bonusCutActive to false when starting a new game without selection', () => {
    useInventoryStore.setState({ items: [{ itemId: 'bonus-cut', quantity: 1 }] });
    useSneakInStore.getState().initGame([], ['bonus-cut']);
    expect(useSneakInStore.getState().bonusCutActive).toBe(true);
    // Simulate item being consumed externally, then new game without selection
    useInventoryStore.setState({ items: [] });
    useSneakInStore.getState().initGame([], []);
    expect(useSneakInStore.getState().bonusCutActive).toBe(false);
  });
});
