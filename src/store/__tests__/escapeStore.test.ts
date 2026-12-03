import { Rank, Suit } from '../../types/card';
import { EscapeCard } from '../../types/escape';
import { useEscapeStore } from '../escapeStore';

function makeEscapeCard(rank: Rank, instanceId: string, suit: Suit = 'spades'): EscapeCard {
  return {
    instanceId,
    card: {
      rank,
      suit,
      id: `${rank}-${suit}-${instanceId}`,
    },
  };
}

function resetEscapeStore(overrides: Partial<ReturnType<typeof useEscapeStore.getState>> = {}): void {
  useEscapeStore.setState({
    phase: 'player_turn',
    deck: [],
    playerHand: [],
    policeHand: [],
    playerPosition: 4,
    policePosition: 6,
    selectedIds: [],
    errorMessage: null,
    policeMessage: null,
    outOfPlay: [],
    infoMessage: null,
    lastMeldType: null,
    playerMelds: 0,
    playerSets: 0,
    playerRuns: 0,
    playerCardsDrawn: 0,
    playerDiscardCount: 0,
    policeAlertLevel: 0,
    alertMoves: 0,
    policeMelds: 0,
    policeCardsDrawn: 0,
    turnsPlayed: 0,
    turnLog: [],
    lastPlayerAction: null,
    pendingPoliceAlertAction: null,
    smokeBombActive: false,
    ...overrides,
  });
}

function openingHandHasMeld(hand: EscapeCard[]): boolean {
  const rankOrder: Rank[] = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  for (let a = 0; a < hand.length; a++) {
    for (let b = a + 1; b < hand.length; b++) {
      for (let c = b + 1; c < hand.length; c++) {
        const triples = [hand[a], hand[b], hand[c]];
        const tripleRanks = triples.map(card => card.card.rank);
        const isSet3 = tripleRanks.every(rank => rank === tripleRanks[0]);
        const isRun3 = tripleRanks
          .map(rank => rankOrder.indexOf(rank))
          .sort((x, y) => x - y)
          .every((idx, i, arr) => i === 0 || idx === arr[i - 1] + 1);
        if (isSet3 || isRun3) return true;

        for (let d = c + 1; d < hand.length; d++) {
          const quads = [hand[a], hand[b], hand[c], hand[d]];
          const quadRanks = quads.map(card => card.card.rank);
          const isSet4 = quadRanks.every(rank => rank === quadRanks[0]);
          const isRun4 = quadRanks
            .map(rank => rankOrder.indexOf(rank))
            .sort((x, y) => x - y)
            .every((idx, i, arr) => i === 0 || idx === arr[i - 1] + 1);
          if (isSet4 || isRun4) return true;
        }
      }
    }
  }
  return false;
}

describe('escapeStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    resetEscapeStore();
  });

  test('layMeld rejects invalid selection size', () => {
    const c3 = makeEscapeCard('3', 'p3');
    const c4 = makeEscapeCard('4', 'p4');
    resetEscapeStore({
      playerHand: [c3, c4],
      selectedIds: ['p3', 'p4'],
    });

    useEscapeStore.getState().layMeld();
    const state = useEscapeStore.getState();

    expect(state.errorMessage).toBe('Select 3 or 4 cards to meld');
    expect(state.phase).toBe('player_turn');
  });

  test('initGame deals an opening hand with at least one valid meld', () => {
    useEscapeStore.getState().initGame();
    const state = useEscapeStore.getState();

    expect(state.playerHand).toHaveLength(8);
    expect(openingHandHasMeld(state.playerHand)).toBe(true);
  });

  test('layMeld with 4-card set advances two spaces and can win', () => {
    const selected = [
      makeEscapeCard('8', 's1', 'spades'),
      makeEscapeCard('8', 's2', 'hearts'),
      makeEscapeCard('8', 's3', 'clubs'),
      makeEscapeCard('8', 's4', 'diamonds'),
    ];
    const others = [
      makeEscapeCard('2', 'o1'),
      makeEscapeCard('3', 'o2'),
      makeEscapeCard('4', 'o3'),
      makeEscapeCard('5', 'o4'),
    ];
    const draw = [
      makeEscapeCard('6', 'd1'),
      makeEscapeCard('7', 'd2'),
      makeEscapeCard('9', 'd3'),
      makeEscapeCard('10', 'd4'),
    ];

    resetEscapeStore({
      playerPosition: 3,
      playerHand: [...selected, ...others],
      deck: draw,
      selectedIds: selected.map(c => c.instanceId),
    });

    useEscapeStore.getState().layMeld();
    const state = useEscapeStore.getState();

    expect(state.phase).toBe('won');
    expect(state.playerPosition).toBe(1);
    expect(state.playerSets).toBe(1);
    expect(state.playerMelds).toBe(1);
    expect(state.playerCardsDrawn).toBe(4);
    expect(state.turnsPlayed).toBe(1);
    expect(state.lastMeldType).toBe('set');
    expect(state.playerHand).toHaveLength(8);
  });

  test('layMeld with 4-card run advances two spaces', () => {
    const selected = [
      makeEscapeCard('5', 'r1', 'spades'),
      makeEscapeCard('6', 'r2', 'hearts'),
      makeEscapeCard('7', 'r3', 'clubs'),
      makeEscapeCard('8', 'r4', 'diamonds'),
    ];
    const others = [
      makeEscapeCard('2', 'o1'),
      makeEscapeCard('3', 'o2'),
      makeEscapeCard('9', 'o3'),
      makeEscapeCard('K', 'o4'),
    ];
    const draw = [
      makeEscapeCard('A', 'd1'),
      makeEscapeCard('4', 'd2'),
      makeEscapeCard('10', 'd3'),
      makeEscapeCard('J', 'd4'),
    ];

    resetEscapeStore({
      playerPosition: 4,
      playerHand: [...selected, ...others],
      deck: draw,
      selectedIds: selected.map(c => c.instanceId),
    });

    useEscapeStore.getState().layMeld();
    const state = useEscapeStore.getState();

    expect(state.phase).toBe('police_thinking');
    expect(state.playerPosition).toBe(2);
    expect(state.playerRuns).toBe(1);
    expect(state.playerMelds).toBe(1);
    expect(state.lastMeldType).toBe('run');
  });

  test('discard raises police alert and transitions to police_thinking', () => {
    const p1 = makeEscapeCard('2', 'p1');
    const p2 = makeEscapeCard('9', 'p2');
    const draw1 = makeEscapeCard('5', 'd1');

    resetEscapeStore({
      playerPosition: 3,
      policePosition: 4,
      playerDiscardCount: 1,
      policeAlertLevel: 1,
      playerHand: [p1, p2],
      selectedIds: ['p1'],
      deck: [draw1],
    });

    useEscapeStore.getState().discard();
    const state = useEscapeStore.getState();

    expect(state.phase).toBe('police_thinking');
    expect(state.policePosition).toBe(4);
    expect(state.policeAlertLevel).toBe(2);
    expect(state.playerDiscardCount).toBe(2);
    expect(state.playerCardsDrawn).toBe(1);
    expect(state.turnsPlayed).toBe(1);
  });

  test('discard that maxes the alert counts an alert move', () => {
    resetEscapeStore({
      playerPosition: 3,
      policePosition: 6,
      policeAlertLevel: 2,
      playerHand: [makeEscapeCard('2', 'p1'), makeEscapeCard('9', 'p2')],
      selectedIds: ['p1'],
      deck: [makeEscapeCard('5', 'd1')],
    });

    useEscapeStore.getState().discard();
    const state = useEscapeStore.getState();

    expect(state.policePosition).toBe(5);
    expect(state.alertMoves).toBe(1);
  });

  test('discard below the alert threshold does not count an alert move', () => {
    resetEscapeStore({
      playerPosition: 3,
      policePosition: 6,
      policeAlertLevel: 0,
      playerHand: [makeEscapeCard('2', 'p1'), makeEscapeCard('9', 'p2')],
      selectedIds: ['p1'],
      deck: [makeEscapeCard('5', 'd1')],
    });

    useEscapeStore.getState().discard();
    expect(useEscapeStore.getState().alertMoves).toBe(0);
  });

  test('meld that maxes the alert counts an alert move', () => {
    resetEscapeStore({
      playerPosition: 5,
      policePosition: 7,
      policeAlertLevel: 2,
      playerHand: [makeEscapeCard('7', 'a', 'hearts'), makeEscapeCard('7', 'b', 'spades'), makeEscapeCard('7', 'c', 'clubs')],
      selectedIds: ['a', 'b', 'c'],
      deck: [makeEscapeCard('2', 'd1'), makeEscapeCard('3', 'd2'), makeEscapeCard('4', 'd3')],
    });

    useEscapeStore.getState().layMeld();
    const state = useEscapeStore.getState();

    expect(state.phase).toBe('police_thinking');
    expect(state.alertMoves).toBe(1);
  });

  test('initGame resets alert moves', () => {
    resetEscapeStore({ alertMoves: 3 });
    useEscapeStore.getState().initGame();
    expect(useEscapeStore.getState().alertMoves).toBe(0);
  });

  test('discard re-sorts player hand A through K after drawing replacement cards', () => {
    const handA = makeEscapeCard('K', 'k1', 'hearts');
    const handB = makeEscapeCard('3', 'c3', 'clubs');
    const draw1 = makeEscapeCard('A', 'a1', 'spades');
    const draw2 = makeEscapeCard('10', 't1', 'diamonds');

    resetEscapeStore({
      playerHand: [handA, handB],
      selectedIds: ['k1'],
      deck: [draw1],
      outOfPlay: [draw2],
    });

    useEscapeStore.getState().discard();
    const state = useEscapeStore.getState();

    expect(state.playerHand.map(c => c.card.rank)).toEqual(['A', '3']);
  });

  test('runPoliceTurn advances police 1 step and returns control to player when not caught', () => {
    resetEscapeStore({
      policePosition: 5,
      playerPosition: 2,
      turnsPlayed: 6,
      lastPlayerAction: 'Laid a match (set, 1 step)',
      lastMeldType: 'set',
    });

    useEscapeStore.getState().runPoliceTurn();
    const state = useEscapeStore.getState();

    expect(state.phase).toBe('player_turn');
    expect(state.policePosition).toBe(4);
    expect(state.policeMessage).toBeNull();
    expect(state.lastPlayerAction).toBeNull();
    expect(state.lastMeldType).toBeNull();
  });

  test('runPoliceTurn clamps police position to player position on catch and loses immediately', () => {
    resetEscapeStore({
      policePosition: 4,
      playerPosition: 3,
      turnsPlayed: 6,
      lastPlayerAction: 'Discarded 1 card',
    });

    useEscapeStore.getState().runPoliceTurn();
    const state = useEscapeStore.getState();

    expect(state.phase).toBe('lost');
    expect(state.policePosition).toBe(3);
    expect(state.policeMessage).toBe("The police patrol is getting closer. They've caught you!");
    expect(state.turnLog.at(-1)?.policePos).toBe(3);
  });

  test('runPoliceTurn can log an investigation without movement', () => {
    resetEscapeStore({
      policePosition: 5,
      playerPosition: 2,
      turnsPlayed: 1, // 0% move chance
      lastPlayerAction: 'Laid a match (run, 1 step)',
    });

    useEscapeStore.getState().runPoliceTurn();
    const state = useEscapeStore.getState();

    expect(state.phase).toBe('player_turn');
    expect(state.policePosition).toBe(5);
    expect(state.turnLog.at(-1)?.policeAction).toBe('The police are on the scene and patrolling.');
  });

  test('runPoliceTurn records turn log entry', () => {
    resetEscapeStore({
      policePosition: 5,
      playerPosition: 2,
      turnsPlayed: 6,
      lastPlayerAction: 'Discarded 2 cards',
      turnLog: [],
    });

    useEscapeStore.getState().runPoliceTurn();
    const state = useEscapeStore.getState();

    expect(state.turnLog).toHaveLength(1);
    expect(state.turnLog[0].turn).toBe(6);
    expect(state.turnLog[0].playerAction).toBe('Discarded 2 cards');
    expect(state.turnLog[0].policePos).toBe(4);
  });

  test('runPoliceTurn keeps only last 3 log entries', () => {
    const existingLog = [
      { turn: 1, playerAction: 'A', policeAction: 'B', playerPos: 4, policePos: 6 },
      { turn: 2, playerAction: 'C', policeAction: 'D', playerPos: 3, policePos: 5 },
      { turn: 3, playerAction: 'E', policeAction: 'F', playerPos: 3, policePos: 4 },
    ];
    resetEscapeStore({
      policePosition: 4,
      playerPosition: 2,
      turnsPlayed: 6,
      lastPlayerAction: 'Discarded 1 card',
      turnLog: existingLog,
    });

    useEscapeStore.getState().runPoliceTurn();
    const state = useEscapeStore.getState();

    expect(state.turnLog).toHaveLength(3);
    expect(state.turnLog[0].turn).toBe(2);
    expect(state.turnLog[2].turn).toBe(6);
  });

  test('endPoliceTurn sets lost when police catch player', () => {
    resetEscapeStore({
      phase: 'awaiting_continue',
      policePosition: 2,
      playerPosition: 3,
    });

    useEscapeStore.getState().endPoliceTurn();
    const state = useEscapeStore.getState();

    expect(state.phase).toBe('lost');
  });

  test('endPoliceTurn returns control to player when not caught', () => {
    resetEscapeStore({
      phase: 'awaiting_continue',
      policePosition: 5,
      playerPosition: 3,
      policeMessage: 'Police closed in — now at step 5',
      lastMeldType: 'run',
    });

    useEscapeStore.getState().endPoliceTurn();
    const state = useEscapeStore.getState();

    expect(state.phase).toBe('player_turn');
    expect(state.policeMessage).toBeNull();
    expect(state.lastMeldType).toBeNull();
  });

  describe('smoke-bomb buff', () => {
    test('activateSmokeBomb sets smokeBombActive true', () => {
      resetEscapeStore({ phase: 'player_turn' });

      useEscapeStore.getState().activateSmokeBomb();
      const state = useEscapeStore.getState();

      expect(state.smokeBombActive).toBe(true);
    });

    test('activateSmokeBomb is no-op outside player_turn', () => {
      resetEscapeStore({ phase: 'police_thinking' });

      useEscapeStore.getState().activateSmokeBomb();
      const state = useEscapeStore.getState();

      expect(state.smokeBombActive).toBe(false);
    });

    test('activateSmokeBomb does not move police position', () => {
      resetEscapeStore({ phase: 'player_turn', policePosition: 5 });

      useEscapeStore.getState().activateSmokeBomb();
      const state = useEscapeStore.getState();

      expect(state.policePosition).toBe(5);
    });

    test('runPoliceTurn with smokeBombActive: police do not move', () => {
      jest.spyOn(Math, 'random').mockReturnValue(0.99); // 100% move chance
      resetEscapeStore({
        smokeBombActive: true,
        policePosition: 5,
        playerPosition: 2,
        turnsPlayed: 2,
      });

      useEscapeStore.getState().runPoliceTurn();
      const state = useEscapeStore.getState();

      expect(state.policePosition).toBe(5);
    });

    test('runPoliceTurn with smokeBombActive: clears the flag', () => {
      resetEscapeStore({
        smokeBombActive: true,
        policePosition: 5,
        playerPosition: 2,
        turnsPlayed: 1,
      });

      useEscapeStore.getState().runPoliceTurn();
      const state = useEscapeStore.getState();

      expect(state.smokeBombActive).toBe(false);
    });

    test('runPoliceTurn with smokeBombActive: smoke message appears in policeEvents', () => {
      resetEscapeStore({
        smokeBombActive: true,
        policePosition: 5,
        playerPosition: 2,
        turnsPlayed: 1,
      });

      useEscapeStore.getState().runPoliceTurn();
      const state = useEscapeStore.getState();

      const lastEntry = state.turnLog.at(-1);
      expect(lastEntry?.policeEvents?.some(e => e.includes('smoke bomb'))).toBe(true);
    });

    test('runPoliceTurn with smokeBombActive: does not prevent catch from alreadyCaught state', () => {
      resetEscapeStore({
        smokeBombActive: true,
        policePosition: 2,
        playerPosition: 3,
        turnsPlayed: 1,
      });

      useEscapeStore.getState().runPoliceTurn();
      const state = useEscapeStore.getState();

      expect(state.phase).toBe('lost');
    });
  });

  describe('ex-machina buff', () => {
    test('activateExMachina moves player one step forward', () => {
      resetEscapeStore({ playerPosition: 4 });

      useEscapeStore.getState().activateExMachina();
      const state = useEscapeStore.getState();

      expect(state.playerPosition).toBe(3);
    });

    test('activateExMachina is no-op outside player_turn', () => {
      resetEscapeStore({ phase: 'police_thinking', playerPosition: 4 });

      useEscapeStore.getState().activateExMachina();
      const state = useEscapeStore.getState();

      expect(state.playerPosition).toBe(4);
    });

    test('activateExMachina keeps phase as player_turn when not at exit', () => {
      resetEscapeStore({ playerPosition: 3 });

      useEscapeStore.getState().activateExMachina();
      const state = useEscapeStore.getState();

      expect(state.phase).toBe('player_turn');
    });

    test('activateExMachina does not increment turnsPlayed', () => {
      resetEscapeStore({ turnsPlayed: 2, playerPosition: 4 });

      useEscapeStore.getState().activateExMachina();
      const state = useEscapeStore.getState();

      expect(state.turnsPlayed).toBe(2);
    });

    test('activateExMachina does not change policeAlertLevel', () => {
      resetEscapeStore({ policeAlertLevel: 1, playerPosition: 4 });

      useEscapeStore.getState().activateExMachina();
      const state = useEscapeStore.getState();

      expect(state.policeAlertLevel).toBe(1);
    });

    test('activateExMachina does not change policePosition', () => {
      resetEscapeStore({ policePosition: 5, playerPosition: 4 });

      useEscapeStore.getState().activateExMachina();
      const state = useEscapeStore.getState();

      expect(state.policePosition).toBe(5);
    });

    test('activateExMachina wins the game when player reaches exit', () => {
      resetEscapeStore({ playerPosition: 2 });

      useEscapeStore.getState().activateExMachina();
      const state = useEscapeStore.getState();

      expect(state.playerPosition).toBe(1);
      expect(state.phase).toBe('won');
    });
  });

  describe('activateFalseTrail', () => {
    test('moves police back one step', () => {
      resetEscapeStore({ policePosition: 4, playerPosition: 2, phase: 'player_turn' });

      useEscapeStore.getState().activateFalseTrail();
      const state = useEscapeStore.getState();

      expect(state.policePosition).toBe(5);
      expect(state.phase).toBe('player_turn');
    });

    test('caps at path length', () => {
      resetEscapeStore({ policePosition: 6, phase: 'player_turn' });

      useEscapeStore.getState().activateFalseTrail();
      const state = useEscapeStore.getState();

      expect(state.policePosition).toBe(7);
    });

    test('does nothing outside player_turn', () => {
      resetEscapeStore({ policePosition: 4, phase: 'police_thinking' });

      useEscapeStore.getState().activateFalseTrail();
      const state = useEscapeStore.getState();

      expect(state.policePosition).toBe(4);
    });

    test('does not trigger win or loss', () => {
      resetEscapeStore({ policePosition: 3, playerPosition: 2, phase: 'player_turn' });

      useEscapeStore.getState().activateFalseTrail();
      const state = useEscapeStore.getState();

      expect(state.policePosition).toBe(4);
      expect(state.phase).toBe('player_turn');
    });
  });
});
