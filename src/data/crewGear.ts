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
  {
    id: 'second-ear',
    crewId: 'whisper',
    name: 'Second Ear',
    icon: '👂',
    effect: "Tumblers: Whisper's forgiveness comes back each time you crack a safe.",
    cost: __DEV__ ? 1 : 15_500,
  },
  {
    id: 'scanner-radio',
    crewId: 'wheels',
    name: 'Scanner Radio',
    icon: '📻',
    effect: 'Once per Chase, hold the route on its current suit for one more trick.',
    cost: __DEV__ ? 1 : 15_500,
  },
  {
    id: 'tension-wrench',
    crewId: 'deadlock',
    name: 'Tension Wrench',
    icon: '🗝️',
    effect: 'Crack the Vaults: once per heist, a vault that busts by 1 is pulled back to its target.',
    cost: __DEV__ ? 1 : 22_000,
  },
  {
    id: 'marked-deck',
    crewId: 'fingers',
    name: 'Marked Deck',
    icon: '🎴',
    effect: "Escape and the Rooftop Run: Fingers' draws give you a choice. Draw one extra card and send one back.",
    cost: __DEV__ ? 1 : 22_000,
  },
];

export function getGear(id: GearId): GearPiece {
  return CREW_GEAR.find(g => g.id === id)!;
}
