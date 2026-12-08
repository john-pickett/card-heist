import { mintRerollPrice } from '../mintJob';

describe('mintRerollPrice', () => {
  test('rises 500, 1,000, 2,000 and then stays at 2,000', () => {
    expect([0, 1, 2, 3, 7].map(mintRerollPrice)).toEqual([500, 1_000, 2_000, 2_000, 2_000]);
  });
});
