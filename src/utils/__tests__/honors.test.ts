import { Act1Record, Act2Record } from '../../types/history';
import { PokerHand } from '../../types/jewelCases';
import { SafeStatus } from '../../types/tumblers';
import { heistHonors, isAct1Perfect, isAct2Perfect } from '../honors';

const act1 = (over: Partial<Act1Record>) => over as Act1Record;
const act2 = (over: Partial<Act2Record>) => over as Act2Record;
const sneakIn = (elapsedMs: number | null) => act1({ variant: 'sneak-in', timedOut: elapsedMs === null, elapsedMs });
const vaults = (exactHits: number) => act2({ variant: 'crack-the-vaults', exactHits });
const cases = (...hands: PokerHand[]) =>
  act2({ variant: 'jewel-cases', cases: hands.map(hand => ({ hand, gold: 0, nearMissPaid: false, bishopApplied: false })) });
const safes = (...statuses: SafeStatus[]) =>
  act2({ variant: 'tumblers', safes: statuses.map(status => ({ name: '', clicks: 0, depth: 5, status, gold: 0 })) });

describe('act honors', () => {
  test('Sneak In: solved within 15 seconds', () => {
    expect([15_000, 15_001, null].map(ms => isAct1Perfect(sneakIn(ms)))).toEqual([true, false, false]);
  });

  test('Showroom: three misses at most, with no alarm', () => {
    const run = (mismatches: number, tripped = false) => act1({ variant: 'showroom', timedOut: false, tripped, mismatches });
    expect([run(3), run(4), run(3, true)].map(isAct1Perfect)).toEqual([true, false, false]);
  });

  test('Disguise: 80 over the pass mark in play', () => {
    const run = (score: number, passScore?: number) => act1({ variant: 'disguise', timedOut: false, score, passScore });
    expect([run(120), run(119), run(120, 50)].map(isAct1Perfect)).toEqual([true, false, false]);
  });

  test('Vaults: all three exact', () => {
    expect([vaults(3), vaults(2)].map(isAct2Perfect)).toEqual([true, false]);
  });

  test('Jewel Cases: four of a kind, or three strong cases with a full house', () => {
    expect(isAct2Perfect(cases('pair', 'four-kind', 'nothing'))).toBe(true);
    expect(isAct2Perfect(cases('three-kind', 'full-house', 'three-kind'))).toBe(true);
    expect(isAct2Perfect(cases('three-kind', 'three-kind', 'three-kind'))).toBe(false);
    expect(isAct2Perfect(cases('pair', 'full-house', 'three-kind'))).toBe(false);
  });

  test('Tumblers: two safes cracked', () => {
    expect([safes('cracked', 'cracked', 'jammed'), safes('cracked', 'banked', 'banked')].map(isAct2Perfect)).toEqual([true, false]);
  });
});

describe('heistHonors', () => {
  test('three perfect acts make the perfect heist', () => {
    const honors = heistHonors(sneakIn(9_000), vaults(3), true);
    expect(honors.acts.map(a => a.title)).toEqual(['LIGHTNING FINGERS', 'PERFECT CRACK']);
    expect(honors.perfectHeist).toBe(true);
  });

  test('act stamps stay without an escape, but not the perfect heist', () => {
    expect(heistHonors(sneakIn(9_000), vaults(3), false)).toMatchObject({ acts: [{}, {}], perfectHeist: false });
    expect(heistHonors(sneakIn(60_000), vaults(3), true)).toMatchObject({ acts: [{ variant: 'crack-the-vaults' }], perfectHeist: false });
    expect(heistHonors(null, null, true)).toEqual({ acts: [], perfectHeist: false });
  });
});
