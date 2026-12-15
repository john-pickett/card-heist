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
  { id: 'obolsSmall', productId: 'cardheist.obols_small', name: 'A Pocketful', obols: 3 },
  { id: 'obolsMedium', productId: 'cardheist.obols_medium', name: 'A Pouch', obols: 10 },
  { id: 'obolsLarge', productId: 'cardheist.obols_large', name: 'A Strongbox', obols: 30, tag: 'Best value' },
];

export function obolPackForProduct(productId: string): ObolPack | undefined {
  return OBOL_PACKS.find(p => p.productId === productId);
}
