import { ACT1_VARIANTS, ACT2_VARIANTS, ACT3_VARIANTS } from '../locations';
import { getJobModifier, JOB_MODIFIERS, modifiersFor, rollJobModifier } from '../jobModifiers';

describe('job modifiers', () => {
  test('every game has at least one modifier', () => {
    for (const v of [...ACT1_VARIANTS, ...ACT2_VARIANTS, ...ACT3_VARIANTS]) expect(modifiersFor(v).length).toBeGreaterThan(0);
  });

  test('ids are unique', () => {
    expect(new Set(JOB_MODIFIERS.map(m => m.id)).size).toBe(JOB_MODIFIERS.length);
  });

  test('getJobModifier finds by id and refuses unknown ids', () => {
    expect(getJobModifier('spotter').variant).toBe('rooftop-run');
    expect(() => getJobModifier('nope' as never)).toThrow();
  });

  test('the roll lands on one of tonight\'s games, each act equally likely', () => {
    const run = { act1: 'showroom', act2: 'tumblers', act3: 'the-chase' } as const;
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const id = rollJobModifier(run, () => i / 30);
      seen.add(getJobModifier(id).variant);
    }
    expect([...seen].sort()).toEqual(['showroom', 'the-chase', 'tumblers']);
  });
});
