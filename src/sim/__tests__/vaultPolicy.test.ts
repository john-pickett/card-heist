import { cardValues, VaultPolicy } from '../vaultPolicy';

const baseRules = { targets: [13, 18, 21], fuzzyMath: false, deadlock: false };

describe('VaultPolicy', () => {
  test('card values treat aces as 1 or 11 and faces as 10', () => {
    expect(cardValues('A')).toEqual([1, 11]);
    expect(cardValues('K')).toEqual([10]);
    expect(cardValues('7')).toEqual([7]);
  });

  test('no open vaults is worth nothing', () => {
    const p = new VaultPolicy(baseRules);
    const closed = [0, 1, 2].map(i => p.closedMarker(i));
    expect(p.value(closed)).toBe(0);
  });

  test('prefers landing an exact hit', () => {
    const p = new VaultPolicy(baseRules);
    const { placement } = p.bestPlacement([10, 5, 5], [3]);
    expect(placement?.vaultIndex).toBe(0);
  });

  test('stand-all beats a forced bust when every vault is nearly full', () => {
    const p = new VaultPolicy(baseRules);
    const state = [12, 17, 20];
    expect(p.standAllGold(state)).toBeGreaterThan(p.bestPlacement(state, [10]).ev);
  });

  test('Fuzzy Math raises the bust line by 3 and counts the overshoot as exact', () => {
    const p = new VaultPolicy({ ...baseRules, fuzzyMath: true });
    expect(p.isBust(0, 16)).toBe(false);
    expect(p.isBust(0, 17)).toBe(true);
    expect(p.isExact(0, 14)).toBe(true);
    expect(p.isExact(0, 12)).toBe(false);
  });

  test('Deadlock opens a 4-wide exact zone that pays ×3', () => {
    const p = new VaultPolicy({ ...baseRules, deadlock: true });
    expect(p.isExact(1, 15)).toBe(true);
    expect(p.isExact(1, 14)).toBe(false);
    expect(p.exactGold(15)).toBe(450);
  });

  test('expected opening value is in the range the simulator measures', () => {
    const v = new VaultPolicy(baseRules).value([0, 0, 0]);
    expect(v).toBeGreaterThan(600);
    expect(v).toBeLessThan(750);
  });

  test('All-In with the Offshore vault, its largest table, solves in seconds', () => {
    const start = process.hrtime.bigint();
    const v = new VaultPolicy({ targets: [26, 36, 42, 63], fuzzyMath: true, deadlock: true }).value([0, 0, 0, 0]);
    expect(v).toBeGreaterThan(0);
    expect(Number((process.hrtime.bigint() - start) / 1_000_000n)).toBeLessThan(10_000);
  });
});
