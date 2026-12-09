import { GearId, GearPiece } from '../types/hideout';

export const CREW_GEAR: GearPiece[] = [
  {
    id: 'signet-ring',
    crewId: 'bishop',
    name: 'Signet Ring',
    icon: '💍',
    effect: 'Crack the Vaults: if no vault is exact, the largest standing vault pays 2×.',
    cost: __DEV__ ? 1 : 7_000,
  },
  {
    id: 'pocket-mirror',
    crewId: 'magpie',
    name: 'Pocket Mirror',
    icon: '🪞',
    effect: 'Once per Showroom, glance at every card for a second.',
    cost: __DEV__ ? 1 : 8_000,
  },
  {
    id: 'gold-watch',
    crewId: 'tico',
    name: 'Gold Watch',
    icon: '⌚',
    effect: "Sneak In and the Showroom: running out of time or tripping the alarm still pays the slowest timing tier, with Tico's cut.",
    cost: __DEV__ ? 1 : 9_000,
  },
  {
    id: 'field-notebook',
    crewId: 'knuckles',
    name: 'Field Notebook',
    icon: '📓',
    effect: 'Sneak In: an area you get wrong gets a hint. Showroom and Disguise: Knuckles shows one more card.',
    cost: __DEV__ ? 1 : 11_000,
  },
  {
    id: 'velvet-tray',
    crewId: 'morrow',
    name: 'Velvet Tray',
    icon: '💠',
    effect: "Jewel Cases: once per heist, take back a case you've drawn and draw it again.",
    cost: __DEV__ ? 1 : 10_000,
  },
  {
    id: 'grappling-line',
    crewId: 'spider',
    name: 'Grappling Line',
    icon: '🪝',
    effect: 'Rooftop Run: your first suit match moves two roofs.',
    cost: __DEV__ ? 1 : 10_000,
  },
  {
    id: 'sleight-glove',
    crewId: 'velvet',
    name: 'Sleight Glove',
    icon: '🫳',
    effect: 'Once per Disguise, send the next card to the bottom of the shoe.',
    cost: __DEV__ ? 1 : 13_500,
  },
  {
    id: 'lucky-coin',
    crewId: 'jinx',
    name: 'Lucky Coin',
    icon: '🪙',
    effect: 'Caught in Act 3? The job still earns full Notoriety.',
    cost: __DEV__ ? 1 : 17_000,
  },
];

export function getGear(id: GearId): GearPiece {
  return CREW_GEAR.find(g => g.id === id)!;
}
