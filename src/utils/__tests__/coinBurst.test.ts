import { buildCoinBurst } from '../coinBurst';

const origins = [{ x: 10, y: 20 }, { x: 100, y: 20 }, { x: 200, y: 20 }];

describe('buildCoinBurst', () => {
  test('shares the coins between the origins', () => {
    const coins = buildCoinBurst(origins, 36);
    expect(coins).toHaveLength(36);
    origins.forEach(o => expect(coins.filter(c => c.x === o.x)).toHaveLength(12));
    expect(new Set(coins.map(c => c.id)).size).toBe(36);
  });

  test('coins fly to both sides and up', () => {
    const coins = buildCoinBurst([origins[0]], 12, () => 0.5);
    expect(coins.reduce((sum, c) => sum + c.dx, 0)).toBeCloseTo(0);
    coins.forEach(c => expect(c.peakY).toBeLessThan(0));
  });

  test('handles one coin and no origins', () => {
    expect(buildCoinBurst([origins[0]], 1)[0].dx).toBeCloseTo(0);
    expect(buildCoinBurst([], 12)).toEqual([]);
  });
});
