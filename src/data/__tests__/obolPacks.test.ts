import { OBOL_PACKS, obolPackForProduct, PACKS_ON_SALE, RESCUE_PACK } from '../obolPacks';

describe('Obol packs', () => {
  test('this release sells only the small pack', () => {
    expect(PACKS_ON_SALE.map(p => p.productId)).toEqual(['cardheist.obols_small']);
  });

  test("the ferryman's pack is on sale", () => {
    expect(PACKS_ON_SALE).toContain(RESCUE_PACK);
  });

  test('packs held back from the store can still be paid out', () => {
    for (const pack of OBOL_PACKS) expect(obolPackForProduct(pack.productId)).toBe(pack);
  });
});
