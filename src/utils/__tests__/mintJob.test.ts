import { mintEscapes, mintJobRows, mintRerollPrice } from '../mintJob';

describe('mintRerollPrice', () => {
  test('rises 500, 1,000, 2,000 and then stays at 2,000', () => {
    expect([0, 1, 2, 3, 7].map(mintRerollPrice)).toEqual([500, 1_000, 2_000, 2_000, 2_000]);
  });
});

describe('mintJobRows', () => {
  test('lists each act with its game, and the heat on the game it applies to', () => {
    const rows = mintJobRows({ act1: 'disguise', act2: 'combination', act3: 'rooftop-run', modifier: 'short-budget' });
    expect(rows.map(r => [r.act, r.game])).toEqual([
      ['Act 1', 'The Disguise'],
      ['Act 2', 'The Combination'],
      ['Act 3', 'Rooftop Run'],
    ]);
    expect(rows.map(r => r.heat?.id ?? null)).toEqual([null, 'short-budget', null]);
  });
});

describe('mintEscapes', () => {
  test('counts only escapes from the Mint', () => {
    expect(mintEscapes([
      { locationId: 'mint', won: true },
      { locationId: 'mint', won: false },
      { locationId: 'museum', won: true },
      { locationId: 'mint', won: true },
    ])).toBe(2);
  });
});
