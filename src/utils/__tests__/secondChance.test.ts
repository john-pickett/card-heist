import {
  applyBuyout,
  applyRetry,
  BUYOUT_OBOL_COST,
  heistEscaped,
  NO_SECOND_CHANCE,
  RETRY_OBOL_COST,
  retryPerkIds,
  secondChanceOptions,
  shouldOfferSecondChance,
  worthRescuing,
} from '../secondChance';

import { RESCUE_PACK } from '../../data/obolPacks';

describe('secondChance', () => {
  test('costs are 2 to retry and 5 to buy out', () => {
    expect(RETRY_OBOL_COST).toBe(2);
    expect(BUYOUT_OBOL_COST).toBe(5);
  });

  test('fresh heist with plenty of Obols offers both', () => {
    expect(secondChanceOptions(NO_SECOND_CHANCE, 7)).toEqual({ retryOffered: true, canRetry: true, canBuyout: true });
  });

  test('2–4 Obols: retry only', () => {
    expect(secondChanceOptions(NO_SECOND_CHANCE, 2)).toEqual({ retryOffered: true, canRetry: true, canBuyout: false });
    expect(secondChanceOptions(NO_SECOND_CHANCE, 4)).toEqual({ retryOffered: true, canRetry: true, canBuyout: false });
  });

  test('a single Obol buys nothing', () => {
    expect(secondChanceOptions(NO_SECOND_CHANCE, 1)).toEqual({ retryOffered: true, canRetry: false, canBuyout: false });
    expect(shouldOfferSecondChance(NO_SECOND_CHANCE, 1)).toBe(false);
  });

  test('no Obols: nothing affordable, so no offer', () => {
    expect(secondChanceOptions(NO_SECOND_CHANCE, 0)).toEqual({ retryOffered: true, canRetry: false, canBuyout: false });
    expect(shouldOfferSecondChance(NO_SECOND_CHANCE, 0)).toBe(false);
  });

  test('after a failed retry only the buyout remains', () => {
    const afterRetry = applyRetry(NO_SECOND_CHANCE);
    expect(secondChanceOptions(afterRetry, 9)).toEqual({ retryOffered: false, canRetry: false, canBuyout: true });
    expect(shouldOfferSecondChance(afterRetry, 9)).toBe(true);
  });

  test('after a failed retry with under 5 Obols, no offer', () => {
    expect(shouldOfferSecondChance(applyRetry(NO_SECOND_CHANCE), 4)).toBe(false);
  });

  test('with a rescue to sell, a player who is short still gets the offer', () => {
    expect(shouldOfferSecondChance(NO_SECOND_CHANCE, 0, true)).toBe(true);
    expect(shouldOfferSecondChance(applyRetry(NO_SECOND_CHANCE), 0, true)).toBe(true);
    expect(shouldOfferSecondChance(applyBuyout(NO_SECOND_CHANCE), 0, true)).toBe(false);
  });

  test('the pack sold on the ferryman covers his fare on its own', () => {
    expect(RESCUE_PACK.obols).toBeGreaterThanOrEqual(BUYOUT_OBOL_COST);
  });

  test('a haul is worth rescuing only when it beats the usual win', () => {
    const win = (totalGold: number, extra = {}) => ({ won: true, totalGold, ...extra });
    const loss = { won: false, totalGold: 100 };
    const records = [win(1_000), loss, loss, loss, loss, win(2_000), win(3_000)];
    expect(worthRescuing(2_001, records)).toBe(true);
    expect(worthRescuing(2_000, records)).toBe(false);
    expect(worthRescuing(2_001, [win(1_000), win(5_000, { tipBonus: 3_000 }), win(4_500, { bankroll: 500 })])).toBe(true);
  });

  test('no pitch before the third win', () => {
    expect(worthRescuing(9_000, [])).toBe(false);
    expect(worthRescuing(9_000, [{ won: true, totalGold: 500 }, { won: true, totalGold: 500 }])).toBe(false);
  });

  test('after a buyout nothing is offered', () => {
    expect(shouldOfferSecondChance(applyBuyout(NO_SECOND_CHANCE), 20)).toBe(false);
  });

  test('applyRetry and applyBuyout track Obols spent', () => {
    const state = applyBuyout(applyRetry(NO_SECOND_CHANCE));
    expect(state).toEqual({ retried: true, boughtOut: true, obolsSpent: 7 });
  });

  test('a buyout counts as escaping; a plain loss does not', () => {
    expect(heistEscaped(true, NO_SECOND_CHANCE)).toBe(true);
    expect(heistEscaped(false, NO_SECOND_CHANCE)).toBe(false);
    expect(heistEscaped(false, applyBuyout(NO_SECOND_CHANCE))).toBe(true);
    expect(heistEscaped(false, applyRetry(NO_SECOND_CHANCE))).toBe(false);
  });

  test('a retry hands back only the perks the caught escape used up', () => {
    expect(retryPerkIds({ 'false-trail': 2, 'ex-machina': 1, 'quick-fingers': 1 }, { 'false-trail': 1, 'quick-fingers': 1 }))
      .toEqual(['false-trail', 'ex-machina']);
    expect(retryPerkIds({ 'false-trail': 1 }, { 'false-trail': 1 })).toEqual([]);
  });
});
