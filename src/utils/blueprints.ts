import { useCombinationStore } from '../store/combinationStore';
import { VAULT_LUCK_STARTS_AFTER } from '../constants/vaultBalance';
import { useJewelCasesStore } from '../store/jewelCasesStore';
import { useTumblersStore } from '../store/tumblersStore';
import { useReckoningStore } from '../store/vaultStore';
import { Act2Blueprint } from '../types/blueprint';
import { Act2VariantId } from '../types/location';
import { withSeededRandom } from './seededRandom';

export const BLUEPRINT_VAULT_CARDS = VAULT_LUCK_STARTS_AFTER;

// Deals tonight's Act 2 with its seed, no perks and no crew, and reads off the part Blueprints show.
// The real deal uses the same seed, and no perk or crew changes the shuffle, so the preview holds
export function act2Blueprint(variant: Act2VariantId, seed: number): Act2Blueprint {
  return withSeededRandom(seed, () => {
    switch (variant) {
      case 'crack-the-vaults':
        useReckoningStore.getState().initGame([]);
        return { caption: `The first ${BLUEPRINT_VAULT_CARDS} cards off the deck`, cards: useReckoningStore.getState().deck.slice(0, BLUEPRINT_VAULT_CARDS) };
      case 'jewel-cases':
        useJewelCasesStore.getState().initGame([]);
        return { caption: "The first case's opening hand", cards: useJewelCasesStore.getState().cases[0].hand.map(c => c.card) };
      case 'tumblers': {
        useTumblersStore.getState().initGame([], []);
        const current = useTumblersStore.getState().current;
        return { caption: 'The first face-up card', cards: current ? [current.card] : [] };
      }
      case 'combination': {
        useCombinationStore.getState().initGame([], []);
        const vault = useCombinationStore.getState().vaults[0];
        return { caption: `The first number of the ${vault.name} code`, cards: [vault.code[0].card] };
      }
    }
  });
}
