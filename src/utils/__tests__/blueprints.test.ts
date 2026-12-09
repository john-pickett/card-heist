import { useCombinationStore } from '../../store/combinationStore';
import { useInventoryStore } from '../../store/inventoryStore';
import { useJewelCasesStore } from '../../store/jewelCasesStore';
import { useJobStore } from '../../store/jobStore';
import { useTumblersStore } from '../../store/tumblersStore';
import { useReckoningStore } from '../../store/vaultStore';
import { act2Blueprint, BLUEPRINT_VAULT_CARDS } from '../blueprints';
import { withSeededRandom } from '../seededRandom';

const SEED = 12345;
const cardIds = (cards: { id: string }[]) => cards.map(c => c.id);

describe('act2Blueprint', () => {
  beforeEach(() => {
    useInventoryStore.setState({ items: [] });
    useJobStore.getState().setModifiers([]);
  });

  test('Crack the Vaults: the first cards match the real deal, even with perks', () => {
    const preview = act2Blueprint('crack-the-vaults', SEED);
    expect(preview.cards).toHaveLength(BLUEPRINT_VAULT_CARDS);
    useInventoryStore.setState({ items: [{ itemId: 'fuzzy-math', quantity: 1 }, { itemId: 'all-in', quantity: 1 }] });
    withSeededRandom(SEED, () => useReckoningStore.getState().initGame(['fuzzy-math', 'all-in']));
    expect(cardIds(useReckoningStore.getState().deck.slice(0, BLUEPRINT_VAULT_CARDS))).toEqual(cardIds(preview.cards));
  });

  test('Jewel Cases: the first hand matches the real deal', () => {
    const preview = act2Blueprint('jewel-cases', SEED);
    expect(preview.cards).toHaveLength(5);
    useInventoryStore.setState({ items: [{ itemId: 'second-draw', quantity: 1 }] });
    withSeededRandom(SEED, () => useJewelCasesStore.getState().initGame(['second-draw']));
    expect(cardIds(useJewelCasesStore.getState().cases[0].hand.map(c => c.card))).toEqual(cardIds(preview.cards));
  });

  test('Tumblers: the first face-up card matches, with crew', () => {
    const preview = act2Blueprint('tumblers', SEED);
    withSeededRandom(SEED, () => useTumblersStore.getState().initGame(['deadlock', 'whisper'], []));
    expect(useTumblersStore.getState().current?.card.id).toBe(preview.cards[0].id);
  });

  test('The Combination: the first code number matches', () => {
    const preview = act2Blueprint('combination', SEED);
    withSeededRandom(SEED, () => useCombinationStore.getState().initGame(['professor'], []));
    expect(useCombinationStore.getState().vaults[0].code[0].card.rank).toBe(preview.cards[0].rank);
  });

  test('a preview uses no perks', () => {
    useInventoryStore.setState({ items: [{ itemId: 'fuzzy-math', quantity: 1 }] });
    act2Blueprint('crack-the-vaults', SEED);
    expect(useInventoryStore.getState().items).toEqual([{ itemId: 'fuzzy-math', quantity: 1 }]);
  });

  test('different seeds give different previews', () => {
    expect(cardIds(act2Blueprint('jewel-cases', 1).cards)).not.toEqual(cardIds(act2Blueprint('jewel-cases', 2).cards));
  });
});
