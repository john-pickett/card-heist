import { CardBackDesign, CardBackId, TrophyPiece } from '../types/hideout';
import { LocationId } from '../types/location';

export const CARD_BACKS: CardBackDesign[] = [
  { id: 'classic', name: 'House Red', glyph: '◆', checker: true, cost: 0 },
  { id: 'pinstripe', name: 'Pinstripe', glyph: '┃', checker: false, cost: __DEV__ ? 1 : 2_000 },
  { id: 'bank-note', name: 'Bank Note', glyph: '$', checker: true, cost: __DEV__ ? 1 : 5_000 },
  { id: 'houndstooth', name: 'Houndstooth', glyph: '▚', checker: false, cost: __DEV__ ? 1 : 10_000 },
  { id: 'gilded', name: 'Gilded', glyph: '✦', checker: true, cost: __DEV__ ? 1 : 18_000 },
  { id: 'black-velvet', name: 'Black Velvet', glyph: '♠', checker: true, cost: __DEV__ ? 1 : 25_000 },
  { id: 'collectors-mark', name: "Collector's Mark", glyph: '♛', checker: true, cost: 0, shelfReward: true },
];

export const TROPHY_PIECES: TrophyPiece[] = [
  {
    locationId: 'bank',
    name: 'The First Coin',
    icon: '🪙',
    flavor: 'A sovereign from the first vault you ever cracked, set under glass.',
    cost: __DEV__ ? 1 : 2_000,
  },
  {
    locationId: 'jewelry',
    name: 'The Ashgrove Blue',
    icon: '💎',
    flavor: 'Ashgrove insured it for more than the building. The fence wanted it badly. You kept it.',
    cost: __DEV__ ? 1 : 5_000,
  },
  {
    locationId: 'casino',
    name: 'The Meridian Jackpot',
    icon: '🎰',
    flavor: "One of Vivian Crane's machines, still warm. It only ever pays you.",
    cost: __DEV__ ? 1 : 12_000,
  },
  {
    locationId: 'museum',
    name: 'The Halloway Portrait',
    icon: '🖼️',
    flavor: 'The original. The museum still has the copy on its wall, and the door behind it.',
    cost: __DEV__ ? 1 : 25_000,
  },
  {
    locationId: 'mint',
    name: 'The Obol Die',
    icon: '🏛️',
    flavor: 'The die that strikes the Obols. Somewhere a ferryman is very unhappy.',
    cost: __DEV__ ? 1 : 50_000,
  },
];

export function getCardBack(id: CardBackId): CardBackDesign {
  return CARD_BACKS.find(b => b.id === id) ?? CARD_BACKS[0];
}

export function getTrophyPiece(id: LocationId): TrophyPiece {
  const piece = TROPHY_PIECES.find(t => t.locationId === id);
  if (!piece) throw new Error(`Unknown trophy: ${id}`);
  return piece;
}
