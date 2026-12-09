import { withSeededRandom } from '../../utils/seededRandom';
import { useDisguiseStore } from '../disguiseStore';
import { useInventoryStore } from '../inventoryStore';
import { useJobStore } from '../jobStore';
import { useShowroomStore } from '../showroomStore';
import { useSneakInStore } from '../sneakInStore';
import { useTripwiresStore } from '../tripwiresStore';

const ids = (cards: { instanceId?: string; card?: { id: string }; id?: string }[]) =>
  cards.map(c => c.card?.id ?? c.id).join(',');

describe('Act 1 redeal (Inside Contact)', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useInventoryStore.setState({ items: [] });
    useJobStore.getState().setModifiers([]);
  });

  describe('Sneak In', () => {
    test('deals a fresh hand and keeps Knuckles', () => {
      withSeededRandom(1, () => useSneakInStore.getState().initGame(['knuckles'], []));
      const before = ids(useSneakInStore.getState().hand.map(c => c.card));
      expect(withSeededRandom(2, () => useSneakInStore.getState().redeal())).toBe(true);
      const state = useSneakInStore.getState();
      expect(ids(state.hand.map(c => c.card))).not.toBe(before);
      expect(state.knucklesHints).not.toBeNull();
      expect(state.areas.every(a => a.cards.length === 0)).toBe(true);
    });

    test('refuses after the first move', () => {
      useSneakInStore.getState().initGame([], []);
      useSneakInStore.setState({ phase: 'playing', totalMoves: 1 });
      expect(useSneakInStore.getState().redeal()).toBe(false);
    });
  });

  describe('The Showroom', () => {
    test('deals a fresh layout and keeps Knuckles and Soft Gloves', () => {
      useInventoryStore.setState({ items: [{ itemId: 'soft-gloves', quantity: 1 }] });
      withSeededRandom(1, () => useShowroomStore.getState().initGame(['knuckles'], ['soft-gloves']));
      const before = useShowroomStore.getState();
      expect(withSeededRandom(2, () => useShowroomStore.getState().redeal())).toBe(true);
      const after = useShowroomStore.getState();
      expect(ids(after.cards)).not.toBe(ids(before.cards));
      expect(after.cards.some(c => c.known)).toBe(true);
      expect(after.softGlovesLeft).toBe(before.softGlovesLeft);
      expect(useInventoryStore.getState().items).toEqual([]);
    });

    test('refuses once a card is flipped', () => {
      useShowroomStore.getState().initGame([], []);
      useShowroomStore.setState({ phase: 'playing' });
      expect(useShowroomStore.getState().redeal()).toBe(false);
    });
  });

  describe('The Disguise', () => {
    test('reshuffles the shoe and keeps the VIP Lanyard', () => {
      useInventoryStore.setState({ items: [{ itemId: 'vip-lanyard', quantity: 1 }] });
      withSeededRandom(1, () => useDisguiseStore.getState().initGame([], ['vip-lanyard']));
      const before = useDisguiseStore.getState();
      expect(withSeededRandom(2, () => useDisguiseStore.getState().redeal())).toBe(true);
      const after = useDisguiseStore.getState();
      expect(ids([after.current!, ...after.deck])).not.toBe(ids([before.current!, ...before.deck]));
      expect(after.lanyardPending).toBe(true);
      expect(useInventoryStore.getState().items).toEqual([]);
    });

    test('refuses once a card is placed', () => {
      useDisguiseStore.getState().initGame([], []);
      const grid = [...useDisguiseStore.getState().grid];
      grid[0] = useDisguiseStore.getState().current;
      useDisguiseStore.setState({ grid });
      expect(useDisguiseStore.getState().redeal()).toBe(false);
    });
  });

  describe('Tripwires', () => {
    test('deals a fresh grid and keeps Knuckles face-up cards', () => {
      withSeededRandom(1, () => useTripwiresStore.getState().initGame(['knuckles'], []));
      const before = useTripwiresStore.getState();
      expect(withSeededRandom(2, () => useTripwiresStore.getState().redeal())).toBe(true);
      const after = useTripwiresStore.getState();
      expect(ids(after.tableau.filter(Boolean) as { card: { id: string } }[])).not.toBe(ids(before.tableau.filter(Boolean) as { card: { id: string } }[]));
      expect(after.faceUp.every(Boolean)).toBe(true);
      expect(after.stock.length).toBe(before.stock.length);
    });

    test('refuses once the clock is running', () => {
      useTripwiresStore.getState().initGame([], []);
      useTripwiresStore.setState({ phase: 'playing' });
      expect(useTripwiresStore.getState().redeal()).toBe(false);
    });
  });
});
