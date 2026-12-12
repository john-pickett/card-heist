import { practiceGames, practiceRunConfig } from '../practice';

describe('practiceGames', () => {
  test('a Bank-only player can practice the three Bank games, in act order', () => {
    expect(practiceGames(2).map(g => [g.act, g.variant, g.locationId])).toEqual([
      [1, 'sneak-in', 'bank'],
      [2, 'crack-the-vaults', 'bank'],
      [3, 'escape', 'bank'],
    ]);
  });

  test('scouting the Jewelry Store adds its games', () => {
    expect(practiceGames(5).map(g => g.variant)).toEqual([
      'sneak-in', 'showroom', 'crack-the-vaults', 'jewel-cases', 'escape', 'rooftop-run',
    ]);
  });

  test('each game appears once, and a location\'s games appear once it is open', () => {
    const variants = practiceGames(30).map(g => g.variant);
    expect(new Set(variants).size).toBe(variants.length);
    expect(variants).toHaveLength(12);
    expect(practiceGames(17).map(g => g.variant)).not.toContain('combination');
    expect(practiceGames(18).map(g => g.variant)).toContain('combination');
  });

  test('each game carries its display name', () => {
    expect(practiceGames(5).find(g => g.variant === 'rooftop-run')!.name).toBe('Rooftop Run');
  });
});

describe('practiceRunConfig', () => {
  test("puts the chosen game in its act at the game's own location", () => {
    const rooftop = practiceGames(5).find(g => g.variant === 'rooftop-run')!;
    expect(practiceRunConfig(rooftop)).toMatchObject({ locationId: 'jewelry', act3: 'rooftop-run' });
  });
});
