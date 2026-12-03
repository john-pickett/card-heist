import { MARKET_ITEMS } from '../../data/marketItems';
import { itemHomeLocation, itemInMarket, itemWorksIn } from '../marketRules';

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

  test('home location: none for Bank or shared items, Jewelry for its own', () => {
    expect(itemHomeLocation(item('inside-tip'))).toBeNull();
    expect(itemHomeLocation(item('false-alarm'))).toBeNull();
    expect(itemHomeLocation(item('penlight'))).toBe('jewelry');
  });
});
