import { GearId, GearPiece } from '../types/hideout';

export const CREW_GEAR: GearPiece[] = [
  {
    id: 'signet-ring',
    crewId: 'bishop',
    name: 'Signet Ring',
    effect: 'Crack the Vaults: if no vault is exact, the largest standing vault pays 2×.',
    cost: __DEV__ ? 1 : 7_000,
  },
  {
    id: 'pocket-mirror',
    crewId: 'magpie',
    name: 'Pocket Mirror',
    effect: 'Once per Showroom, glance at every card for a second.',
    cost: __DEV__ ? 1 : 8_000,
  },
  {
    id: 'gold-watch',
    crewId: 'tico',
    name: 'Gold Watch',
    effect: "Sneak In and the Showroom: running out of time or tripping the alarm still pays the slowest timing tier, with Tico's cut.",
    cost: __DEV__ ? 1 : 9_000,
  },
  {
    id: 'field-notebook',
    crewId: 'knuckles',
    name: 'Field Notebook',
    effect: 'Sneak In: an area you get wrong gets a hint. Showroom and Disguise: Knuckles shows one more card.',
    cost: __DEV__ ? 1 : 11_000,
  },
];

export function getGear(id: GearId): GearPiece {
  return CREW_GEAR.find(g => g.id === id)!;
}
