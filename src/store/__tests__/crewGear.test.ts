import { DISGUISE_KNUCKLES_PREVIEW } from '../../constants/casinoBalance';
import { NOTEBOOK_EXTRA_CARDS, POCKET_MIRROR_MS } from '../../constants/gearBalance';
import { SHOWROOM_KNUCKLES_KNOWN } from '../../constants/jewelryBalance';
import { AreaId, SneakInArea, SneakInCard } from '../../types/sneakin';
import { Rank, Suit } from '../../types/card';
import { currentTrump, useChaseStore } from '../chaseStore';
import { useCrewStore } from '../crewStore';
import { useDisguiseStore } from '../disguiseStore';
import { useEscapeStore } from '../escapeStore';
import { useJewelCasesStore } from '../jewelCasesStore';
import { useRooftopStore } from '../rooftopStore';
import { useHideoutStore } from '../hideoutStore';
import { useInventoryStore } from '../inventoryStore';
import { useReckoningStore } from '../vaultStore';
import { useShowroomStore } from '../showroomStore';
import { useTumblersStore } from '../tumblersStore';
import { useSneakInStore } from '../sneakInStore';

function sneakCard(rank: Rank, id: string): SneakInCard {
  return { instanceId: id, card: { rank, suit: 'spades', id: `${rank}-spades-${id}` } };
}

function area(id: AreaId, target: number, cards: SneakInCard[] = []): SneakInArea {
  return { id, target, cards, isSolved: false, isUnlocked: true, failedCombos: [] };
}

describe('crew gear in the act stores', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useInventoryStore.setState({ items: [] });
    useHideoutStore.setState({ roomTiers: {}, ownedGear: [], lastDrop: null });
  });

  describe("Knuckles' Field Notebook", () => {
    test('Sneak In turns it on only with the gear and Knuckles on the job', () => {
      useSneakInStore.getState().initGame(['knuckles']);
      expect(useSneakInStore.getState().notebookActive).toBe(false);
      useHideoutStore.setState({ ownedGear: ['field-notebook'] });
      useSneakInStore.getState().initGame(['tico']);
      expect(useSneakInStore.getState().notebookActive).toBe(false);
      useSneakInStore.getState().initGame(['knuckles']);
      expect(useSneakInStore.getState().notebookActive).toBe(true);
    });

    function setUpFailedCombo(notebookActive: boolean) {
      const wrong = [sneakCard('2', 'w1'), sneakCard('3', 'w2')];
      const hand = [sneakCard('5', 'h1'), sneakCard('4', 'h2')];
      useSneakInStore.setState({
        phase: 'playing',
        hand,
        areas: [area(0, 9, wrong), area(1, 10), area(2, 12), area(3, 14)],
        solution: [[5, 4], [6, 4], [7, 5], [8, 6]].map((cards, i) => ({ areaName: `Area ${i}`, cards, target: cards[0] + cards[1] })),
        knucklesHints: {},
        notebookActive,
      });
    }

    test('a failed combo in Sneak In gives that area a hint from the solution', () => {
      setUpFailedCombo(true);
      useSneakInStore.getState().returnAreaToHand(0);
      expect(useSneakInStore.getState().knucklesHints?.[0]?.card.rank).toBe('5');
    });

    test('without the notebook a failed combo adds no hint', () => {
      setUpFailedCombo(false);
      useSneakInStore.getState().returnAreaToHand(0);
      expect(useSneakInStore.getState().knucklesHints?.[0]).toBeUndefined();
    });

    test('Return All hints every area that had a failed combo', () => {
      setUpFailedCombo(true);
      useSneakInStore.getState().returnAllToHand();
      expect(useSneakInStore.getState().knucklesHints?.[0]?.card.rank).toBe('5');
    });

    test('the Showroom shows one more known card', () => {
      useHideoutStore.setState({ ownedGear: ['field-notebook'] });
      useShowroomStore.getState().initGame(['knuckles']);
      expect(useShowroomStore.getState().cards.filter(c => c.known)).toHaveLength(SHOWROOM_KNUCKLES_KNOWN + NOTEBOOK_EXTRA_CARDS);
      useShowroomStore.getState().redeal();
      expect(useShowroomStore.getState().cards.filter(c => c.known)).toHaveLength(SHOWROOM_KNUCKLES_KNOWN + NOTEBOOK_EXTRA_CARDS);
    });

    test('the Disguise shows one more opening card', () => {
      useDisguiseStore.getState().initGame(['knuckles']);
      expect(useDisguiseStore.getState().knucklesPreview).toBe(DISGUISE_KNUCKLES_PREVIEW);
      useHideoutStore.setState({ ownedGear: ['field-notebook'] });
      useDisguiseStore.getState().initGame(['knuckles']);
      expect(useDisguiseStore.getState().knucklesPreview).toBe(DISGUISE_KNUCKLES_PREVIEW + NOTEBOOK_EXTRA_CARDS);
      useDisguiseStore.getState().initGame([]);
      expect(useDisguiseStore.getState().knucklesPreview).toBe(0);
    });
  });

  describe("Magpie's Pocket Mirror", () => {
    test('is ready only with the gear and Magpie on the job', () => {
      useShowroomStore.getState().initGame(['magpie']);
      expect(useShowroomStore.getState().mirrorReady).toBe(false);
      useHideoutStore.setState({ ownedGear: ['pocket-mirror'] });
      useShowroomStore.getState().initGame(['magpie']);
      expect(useShowroomStore.getState().mirrorReady).toBe(true);
    });

    test('reveals every card for a moment, once per Showroom', () => {
      useHideoutStore.setState({ ownedGear: ['pocket-mirror'] });
      useShowroomStore.getState().initGame(['magpie']);
      jest.spyOn(Date, 'now').mockReturnValue(10_000);
      expect(useShowroomStore.getState().activatePocketMirror()).toBe(true);
      expect(useShowroomStore.getState().revealUntilMs).toBe(10_000 + POCKET_MIRROR_MS);
      expect(useShowroomStore.getState().mirrorReady).toBe(false);
      jest.spyOn(Date, 'now').mockReturnValue(20_000);
      expect(useShowroomStore.getState().activatePocketMirror()).toBe(false);
    });
  });

  describe("Morrow's Velvet Tray", () => {
    test('reopens a drawn case for one more draw, once per heist', () => {
      useHideoutStore.setState({ ownedGear: ['velvet-tray'] });
      useCrewStore.setState({ activeHeistCrew: ['morrow'] });
      useJewelCasesStore.getState().initGame();
      expect(useJewelCasesStore.getState().trayReady).toBe(true);
      expect(useJewelCasesStore.getState().activateVelvetTray()).toBe(false);
      useJewelCasesStore.getState().draw();
      expect(useJewelCasesStore.getState().phase).toBe('revealed');
      const drawn = useJewelCasesStore.getState().cases[0].hand;
      expect(useJewelCasesStore.getState().activateVelvetTray()).toBe(true);
      const reopened = useJewelCasesStore.getState().cases[0];
      expect(useJewelCasesStore.getState().phase).toBe('holding');
      expect(reopened).toMatchObject({ hand: drawn, drawsLeft: 1, result: null, gold: 0 });
      useJewelCasesStore.getState().draw();
      expect(useJewelCasesStore.getState().activateVelvetTray()).toBe(false);
    });

    test('needs Morrow on the job', () => {
      useHideoutStore.setState({ ownedGear: ['velvet-tray'] });
      useCrewStore.setState({ activeHeistCrew: [] });
      useJewelCasesStore.getState().initGame();
      expect(useJewelCasesStore.getState().trayReady).toBe(false);
    });
  });

  describe("Spider's Grappling Line", () => {
    const SUIT: Record<string, Suit> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
    const rc = (spec: string) => ({ instanceId: `g-${spec}`, card: { rank: spec.slice(0, -1) as Rank, suit: SUIT[spec.slice(-1)], id: spec } });

    function setUp(grappleReady: boolean) {
      useRooftopStore.setState({
        phase: 'player_turn', deck: ['2c', '3c', '4c'].map(rc), discard: [rc('9h')], activeSuit: 'hearts',
        playerHand: ['4h', '5h', 'Kc'].map(rc), policeHand: [rc('Jh')], playerPosition: 9, policePosition: 11,
        spiderActive: true, grappleReady,
      });
    }

    test('the first suit match moves two roofs, then plays normally', () => {
      setUp(true);
      useRooftopStore.getState().playCard('g-4h');
      expect(useRooftopStore.getState().playerPosition).toBe(7);
      expect(useRooftopStore.getState().grappleReady).toBe(false);
    });

    test('without the line a suit match moves one roof', () => {
      setUp(false);
      useRooftopStore.getState().playCard('g-4h');
      expect(useRooftopStore.getState().playerPosition).toBe(8);
    });

    test('initGame readies it only with Spider on the job', () => {
      useHideoutStore.setState({ ownedGear: ['grappling-line'] });
      useCrewStore.setState({ activeHeistCrew: ['spider'] });
      useRooftopStore.getState().initGame();
      expect(useRooftopStore.getState().grappleReady).toBe(true);
      useCrewStore.setState({ activeHeistCrew: [] });
      useRooftopStore.getState().initGame();
      expect(useRooftopStore.getState().grappleReady).toBe(false);
    });
  });

  describe("Velvet's Sleight Glove", () => {
    test('sends the next card to the bottom of the shoe, once', () => {
      useHideoutStore.setState({ ownedGear: ['sleight-glove'] });
      useDisguiseStore.getState().initGame(['velvet']);
      const [next, second] = useDisguiseStore.getState().deck;
      expect(useDisguiseStore.getState().activateSleightGlove()).toBe(true);
      const deck = useDisguiseStore.getState().deck;
      expect(deck[0]).toBe(second);
      expect(deck[deck.length - 1]).toBe(next);
      expect(useDisguiseStore.getState().activateSleightGlove()).toBe(false);
    });

    test('needs the gear', () => {
      useDisguiseStore.getState().initGame(['velvet']);
      expect(useDisguiseStore.getState().activateSleightGlove()).toBe(false);
    });
  });

  describe("Deadlock's Tension Wrench", () => {
    const vc = (rank: Rank, id: string) => ({ instanceId: id, card: { rank, suit: 'spades' as Suit, id: `${rank}-${id}` } });

    function setUp(wrenchReady: boolean, nextRank: Rank) {
      useReckoningStore.setState({
        phase: 'assigning', currentCard: vc(nextRank, 'next').card, currentInstanceId: 'next',
        vaults: [{ id: 0, target: 13, cards: [vc('10', 'a')], sum: 10, isStood: false, isBusted: false, targetRevealed: true }],
        exactHits: 0, busts: 0, firstExactVaultId: null, fuzzyMathActive: false, deadlockActive: true, wrenchReady,
      });
    }

    test('a vault that busts by 1 is pulled back to its target, once', () => {
      setUp(true, '4');
      useReckoningStore.getState().assignCard(0);
      const s = useReckoningStore.getState();
      expect(s.vaults[0]).toMatchObject({ sum: 13, isBusted: false, isStood: true, wrench: 1 });
      expect(s).toMatchObject({ exactHits: 1, busts: 0, wrenchReady: false });
    });

    test('a bigger bust still busts and keeps the wrench', () => {
      setUp(true, '5');
      useReckoningStore.getState().assignCard(0);
      expect(useReckoningStore.getState().vaults[0].isBusted).toBe(true);
      expect(useReckoningStore.getState().wrenchReady).toBe(true);
    });

    test('without the wrench a bust by 1 busts', () => {
      setUp(false, '4');
      useReckoningStore.getState().assignCard(0);
      expect(useReckoningStore.getState().vaults[0].isBusted).toBe(true);
    });

    test('initGame readies it only with Deadlock on the job', () => {
      useHideoutStore.setState({ ownedGear: ['tension-wrench'] });
      useCrewStore.setState({ activeHeistCrew: ['deadlock'] });
      useReckoningStore.getState().initGame();
      expect(useReckoningStore.getState().wrenchReady).toBe(true);
      useCrewStore.setState({ activeHeistCrew: [] });
      useReckoningStore.getState().initGame();
      expect(useReckoningStore.getState().wrenchReady).toBe(false);
    });
  });

  describe("Whisper's Second Ear", () => {
    const tc = (rank: Rank, id: string) => ({ instanceId: id, card: { rank, suit: 'spades' as Suit, id: `${rank}-${id}` } });

    test("cracking a safe brings Whisper's forgiveness back", () => {
      useTumblersStore.setState({
        phase: 'calling', current: tc('5', 'c'), deck: [tc('9', 'd1'), tc('2', 'd2'), tc('3', 'd3')], seen: [],
        safes: [{ id: 0, name: 'A', ladder: [100], clicks: 0, status: 'open' }, { id: 1, name: 'B', ladder: [100, 200], clicks: 0, status: 'open' }],
        tiesPush: false, whisperLeft: false, secondEarActive: true, calls: 0, rightCalls: 0,
      });
      useTumblersStore.getState().callSafe(0, 'higher');
      expect(useTumblersStore.getState().safes[0].status).toBe('cracked');
      expect(useTumblersStore.getState().whisperLeft).toBe(true);
      useTumblersStore.getState().callSafe(1, 'higher');
      expect(useTumblersStore.getState().safes[1].status).toBe('open');
      expect(useTumblersStore.getState().whisperLeft).toBe(false);
    });

    test('initGame turns it on only with the gear', () => {
      useTumblersStore.getState().initGame(['whisper']);
      expect(useTumblersStore.getState().secondEarActive).toBe(false);
      useHideoutStore.setState({ ownedGear: ['second-ear'] });
      useTumblersStore.getState().initGame(['whisper']);
      expect(useTumblersStore.getState().secondEarActive).toBe(true);
    });
  });

  describe("Wheels' Scanner Radio", () => {
    test('holds the current suit for one more trick, once, on the last trick of a stretch', () => {
      useHideoutStore.setState({ ownedGear: ['scanner-radio'] });
      useChaseStore.getState().initGame(['wheels']);
      const { route } = useChaseStore.getState();
      expect(useChaseStore.getState().activateScannerRadio()).toBe(false);
      useChaseStore.setState({ trickNumber: 3 });
      expect(useChaseStore.getState().activateScannerRadio()).toBe(true);
      expect(useChaseStore.getState().radioReady).toBe(false);
      useChaseStore.setState({ trickNumber: 4 });
      expect(currentTrump(useChaseStore.getState())).toBe(route[0]);
      useChaseStore.setState({ trickNumber: 5 });
      expect(currentTrump(useChaseStore.getState())).toBe(route[1]);
      useChaseStore.setState({ trickNumber: 6 });
      expect(useChaseStore.getState().activateScannerRadio()).toBe(false);
    });

    test('needs the gear', () => {
      useChaseStore.getState().initGame(['wheels']);
      useChaseStore.setState({ trickNumber: 3 });
      expect(useChaseStore.getState().activateScannerRadio()).toBe(false);
    });
  });

  describe("Fingers' Marked Deck", () => {
    const ec = (rank: Rank, id: string, suit: Suit = 'spades') => ({ instanceId: id, card: { rank, suit, id: `${rank}-${suit}-${id}` } });

    test('Escape: a refill draws one extra card and one goes to the bottom before the police move', () => {
      useHideoutStore.setState({ ownedGear: ['marked-deck'] });
      useCrewStore.setState({ activeHeistCrew: ['fingers'] });
      useEscapeStore.getState().initGame();
      expect(useEscapeStore.getState().markedDeckActive).toBe(true);
      useEscapeStore.setState({
        playerHand: [ec('7', 'a'), ec('7', 'b', 'hearts'), ec('7', 'c', 'clubs'), ec('2', 'd'), ec('4', 'e'), ec('9', 'f'), ec('J', 'g'), ec('K', 'h')],
        deck: ['3', '5', '6', '8', '10', 'Q', 'A', '2'].map((r, i) => ec(r as Rank, `x${i}`, 'diamonds')),
        selectedIds: ['a', 'b', 'c'],
      });
      useEscapeStore.getState().layMeld();
      const after = useEscapeStore.getState();
      expect(after.phase).toBe('marked_return');
      expect(after.playerHand).toHaveLength(9);
      const sent = after.playerHand[0];
      useEscapeStore.getState().returnMarkedCard(sent.instanceId);
      const done = useEscapeStore.getState();
      expect(done.playerHand).toHaveLength(8);
      expect(done.deck[done.deck.length - 1]).toBe(sent);
      expect(done.phase).toBe('police_thinking');
    });

    test('Escape: without the gear a refill fills to 8 and the police move', () => {
      useCrewStore.setState({ activeHeistCrew: ['fingers'] });
      useEscapeStore.getState().initGame();
      expect(useEscapeStore.getState().markedDeckActive).toBe(false);
    });

    test('Rooftop: a draw offers two cards; the other goes to the bottom', () => {
      useRooftopStore.setState({
        phase: 'player_turn', deck: [ec('2', 'p', 'hearts'), ec('K', 'q', 'clubs'), ec('5', 'r', 'hearts'), ec('3', 's', 'clubs')],
        discard: [ec('9', 't', 'hearts')], activeSuit: 'hearts', playerHand: [ec('K', 'u', 'clubs')], policeHand: [ec('J', 'v', 'hearts')],
        playerPosition: 9, policePosition: 11, alertLevel: 0, cardsDrawn: 0, turnsPlayed: 0,
        fingersActive: true, markedDeckActive: true, markedChoice: null,
      });
      useRooftopStore.getState().drawCard();
      const offered = useRooftopStore.getState();
      expect(offered.phase).toBe('marked_pick');
      expect(offered.markedChoice!.map(c => c.instanceId)).toEqual(['p', 'r']);
      useRooftopStore.getState().keepMarkedCard('r');
      const kept = useRooftopStore.getState();
      expect(kept.playerHand.map(c => c.instanceId)).toEqual(['u', 'r']);
      expect(kept.deck[kept.deck.length - 1].instanceId).toBe('p');
      expect(kept.markedChoice).toBeNull();
      expect(kept.phase).toBe('police_turn');
      expect(kept.cardsDrawn).toBe(1);
    });
  });
});
