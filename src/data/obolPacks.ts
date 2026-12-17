export type ObolPackId = 'obolsSmall' | 'obolsMedium' | 'obolsLarge';

export interface ObolPack {
  id: ObolPackId;
  // Must match the product in App Store Connect and Play Console; the stores set the price
  productId: string;
  name: string;
  obols: number;
  tag?: string;
}

export const OBOL_PACKS: ObolPack[] = [
  { id: 'obolsSmall', productId: 'cardheist.obols_small', name: 'A Pocketful', obols: 8 },
  { id: 'obolsMedium', productId: 'cardheist.obols_medium', name: 'A Pouch', obols: 30 },
  { id: 'obolsLarge', productId: 'cardheist.obols_large', name: 'A Strongbox', obols: 60, tag: 'Best value' },
];

// What the store sells. The other packs stay in OBOL_PACKS so a purchase of one is still paid out;
// add them here once their products are approved in both stores
export const PACKS_ON_SALE: ObolPack[] = OBOL_PACKS.filter(p => p.id === 'obolsSmall');

// Sold right on the ferryman when a caught player is short, so it must always cover his fare
export const RESCUE_PACK = PACKS_ON_SALE[0];

export function obolPackForProduct(productId: string): ObolPack | undefined {
  return OBOL_PACKS.find(p => p.productId === productId);
}
