import { DISGUISE_KNUCKLES_PREVIEW } from '../../constants/casinoBalance';
import { NOTEBOOK_EXTRA_CARDS, POCKET_MIRROR_MS } from '../../constants/gearBalance';
import { SHOWROOM_KNUCKLES_KNOWN } from '../../constants/jewelryBalance';
import { Rank } from '../../types/card';
import { AreaId, SneakInArea, SneakInCard } from '../../types/sneakin';
import { useDisguiseStore } from '../disguiseStore';
import { useHideoutStore } from '../hideoutStore';
import { useInventoryStore } from '../inventoryStore';
import { useShowroomStore } from '../showroomStore';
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
});
