import { HeistRecord } from '../../types/history';
import { LocationId } from '../../types/location';
import { canBuyTrophy, cardBackOwned, cosmeticsForSale, locationTrophies } from '../trophyRules';

function record(locationId: LocationId, won: boolean, totalGold: number): HeistRecord {
  return { locationId, won, totalGold } as HeistRecord;
}

describe('locationTrophies', () => {
  test('counts wins and the best winning haul for every location', () => {
    const records = [record('bank', true, 400), record('bank', true, 900), record('bank', false, 5_000), record('casino', true, 3_000)];
    const trophies = locationTrophies(records);
    expect(trophies.map(t => t.locationId)).toEqual(['bank', 'jewelry', 'casino', 'museum', 'mint']);
    expect(trophies[0]).toEqual({ locationId: 'bank', wins: 2, bestHaul: 900 });
    expect(trophies[1]).toEqual({ locationId: 'jewelry', wins: 0, bestHaul: 0 });
    expect(trophies[2]).toEqual({ locationId: 'casino', wins: 1, bestHaul: 3_000 });
  });
});

describe('canBuyTrophy', () => {
  test('needs a win at the location', () => {
    expect(canBuyTrophy('bank', [], [record('bank', false, 500)])).toBe(false);
    expect(canBuyTrophy('bank', [], [record('bank', true, 500)])).toBe(true);
    expect(canBuyTrophy('jewelry', [], [record('bank', true, 500)])).toBe(false);
  });

  test('refuses a piece already on the shelf', () => {
    expect(canBuyTrophy('bank', ['bank'], [record('bank', true, 500)])).toBe(false);
  });
});

describe('cardBackOwned', () => {
  test('House Red is always owned', () => {
    expect(cardBackOwned('classic', [])).toBe(true);
    expect(cardBackOwned('gilded', [])).toBe(false);
    expect(cardBackOwned('gilded', ['gilded'])).toBe(true);
  });
});

describe('cosmeticsForSale', () => {
  test('lists earned trophies and unowned backs, cheapest first', () => {
    const offers = cosmeticsForSale({ trophies: [], cardBacks: ['pinstripe'], records: [record('bank', true, 100)] });
    expect(offers.map(o => o.id)).toEqual(['bank', 'bank-note', 'houndstooth', 'gilded', 'black-velvet']);
    expect(offers[0]).toEqual({ kind: 'trophy', id: 'bank', cost: 2_000 });
    expect(offers.every((o, i) => i === 0 || offers[i - 1].cost <= o.cost)).toBe(true);
  });
});
