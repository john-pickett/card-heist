import { MARKET_ITEMS } from '../../data/marketItems';
import {
  blackMarketOpen,
  itemForSale,
  itemHomeLocation,
  itemInMarket,
  itemMatchesLocations,
  itemWorksIn,
  marketFilterLocations,
  marketTierOpen,
} from '../marketRules';

const item = (id: string) => MARKET_ITEMS.find(i => i.id === id)!;

describe('marketRules', () => {
  test('every item works in at least one game', () => {
    for (const i of MARKET_ITEMS) expect(i.variants.length).toBeGreaterThan(0);
  });

  test('Bank items are always in the market', () => {
    expect(itemInMarket(item('inside-tip'), 1)).toBe(true);
    expect(itemInMarket(item('false-alarm'), 1)).toBe(true);
  });

  test('act-wide perks work in every game of their act', () => {
    expect(itemWorksIn(item('false-alarm'), 'showroom')).toBe(true);
    expect(itemWorksIn(item('smoke-bomb'), 'rooftop-run')).toBe(true);
    expect(itemWorksIn(item('inside-tip'), 'showroom')).toBe(false);
  });

  test('home location: none for shared items, else the one location it works at', () => {
    expect(itemHomeLocation(item('inside-tip'))).toBe('bank');
    expect(itemHomeLocation(item('false-alarm'))).toBeNull();
    expect(itemHomeLocation(item('penlight'))).toBe('jewelry');
  });

  test('location filter: empty shows everything, else items that work at any chosen location', () => {
    expect(itemMatchesLocations(item('penlight'), [])).toBe(true);
    expect(itemMatchesLocations(item('penlight'), ['bank'])).toBe(false);
    expect(itemMatchesLocations(item('penlight'), ['bank', 'jewelry'])).toBe(true);
    expect(itemMatchesLocations(item('inside-tip'), ['jewelry'])).toBe(false);
    expect(itemMatchesLocations(item('false-alarm'), ['bank'])).toBe(true);
  });

  test('filter chips list open locations but never the Mint', () => {
    expect(marketFilterLocations(1)).toEqual(['bank']);
    expect(marketFilterLocations(99)).not.toContain('mint');
    expect(marketFilterLocations(99)).toContain('jewelry');
  });

  test('the Black Market opens at level 3, or for saves that paid the old entry fee', () => {
    expect(blackMarketOpen(2)).toBe(false);
    expect(blackMarketOpen(3)).toBe(true);
    expect(blackMarketOpen(1, true)).toBe(true);
  });

  test('premium tiers open by Notoriety level', () => {
    expect(marketTierOpen('tier1', 2)).toBe(false);
    expect(marketTierOpen('tier1', 3)).toBe(true);
    expect(marketTierOpen('tier2', 4)).toBe(false);
    expect(marketTierOpen('tier2', 5)).toBe(true);
  });

  test('tiers unlocked with gold on an old save stay open', () => {
    expect(marketTierOpen('tier2', 1, ['tier2'])).toBe(true);
    expect(marketTierOpen('tier2', 1, ['tier1'])).toBe(false);
  });

  test('an item is for sale only when its game is playable and its tier is open', () => {
    expect(itemForSale(item('time-freeze'), 2)).toBe(false);
    expect(itemForSale(item('time-freeze'), 3)).toBe(true);
    expect(itemForSale(item('inside-tip'), 1)).toBe(true);
    expect(itemForSale(item('penlight'), 3)).toBe(false);
    expect(itemForSale(item('penlight'), 4)).toBe(true);
  });
});
