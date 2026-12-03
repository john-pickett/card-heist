import {
  ACT1_VARIANTS,
  ACT2_VARIANTS,
  ACT3_VARIANTS,
  BANK_RUN,
  BUILT_VARIANTS,
  buildRunConfig,
  getLocation,
  isLocationPlayable,
  LOCATION_IDS,
  LOCATIONS,
} from '../locations';

describe('locations', () => {
  test('ladder order: notoriety, fee and payout all rise', () => {
    for (let i = 1; i < LOCATIONS.length; i++) {
      const prev = LOCATIONS[i - 1];
      const cur = LOCATIONS[i];
      expect(cur.notorietyLevel).toBeGreaterThan(prev.notorietyLevel);
      expect(cur.entryFee).toBeGreaterThan(prev.entryFee);
      expect(cur.payoutMultiplier).toBeGreaterThan(prev.payoutMultiplier);
    }
  });

  test('the Bank is free, level 1 and pays 1x', () => {
    const bank = getLocation('bank');
    expect(bank.notorietyLevel).toBe(1);
    expect(bank.entryFee).toBe(0);
    expect(bank.payoutMultiplier).toBe(1);
  });

  test('every non-Mint variant belongs to exactly one fixed location', () => {
    const fixed = LOCATIONS.filter(l => l.id !== 'mint');
    for (const [act, all] of [['act1', ACT1_VARIANTS], ['act2', ACT2_VARIANTS], ['act3', ACT3_VARIANTS]] as const) {
      const used = fixed.flatMap(l => l.variantPool[act] as string[]);
      expect(used.sort()).toEqual([...all].sort());
    }
  });

  test('The Mint pools every variant', () => {
    const mint = getLocation('mint');
    expect(mint.variantPool.act1).toEqual(ACT1_VARIANTS);
    expect(mint.variantPool.act2).toEqual(ACT2_VARIANTS);
    expect(mint.variantPool.act3).toEqual(ACT3_VARIANTS);
  });

  test('getLocation throws on an unknown id', () => {
    expect(() => getLocation('moon' as never)).toThrow(/Unknown location/);
  });

  test('only the Bank and the Mint (which rolls from built games) are playable for now', () => {
    expect(LOCATION_IDS.filter(isLocationPlayable)).toEqual(['bank', 'mint']);
  });

  test('the Bank run uses the original three games', () => {
    expect(BANK_RUN).toEqual({ locationId: 'bank', act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape' });
    expect(buildRunConfig('bank', () => 0.99)).toEqual(BANK_RUN);
  });

  test('buildRunConfig refuses unbuilt locations', () => {
    expect(() => buildRunConfig('jewelry')).toThrow(/not playable/);
  });

  test('a Mint roll only picks built variants', () => {
    for (const r of [0, 0.25, 0.5, 0.99]) {
      const run = buildRunConfig('mint', () => r);
      expect(BUILT_VARIANTS.has(run.act1)).toBe(true);
      expect(BUILT_VARIANTS.has(run.act2)).toBe(true);
      expect(BUILT_VARIANTS.has(run.act3)).toBe(true);
    }
  });
});
