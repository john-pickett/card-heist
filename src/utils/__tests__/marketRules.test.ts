import { MARKET_ITEMS } from '../../data/marketItems';
import {
  blackMarketOpen,
  heistShopItems,
  itemForSale,
  itemHomeLocation,
  itemInMarket,
  itemMatchesLocations,
  itemWorksIn,
  marketFilterLocations,
  marketTierOpen,
} from '../marketRules';

import { setMintPreview } from '../../data/locations';

const item = (id: string) => MARKET_ITEMS.find(i => i.id === id)!;

describe('marketRules', () => {
  test('every item works in at least one game, or on a job', () => {
    for (const i of MARKET_ITEMS) {
      if (i.act === 'The Job') expect(i.locationIds?.length).toBeGreaterThan(0);
      else expect(i.variants.length).toBeGreaterThan(0);
    }
  });

  test('job items are in the market once their location is open, and never in Gear Up', () => {
    for (const id of ['fixers-call', 'scout-the-job']) {
      expect(itemInMarket(item(id), 25)).toBe(false);
      setMintPreview(true);
      try {
        expect(itemForSale(item(id), 20)).toBe(true);
        expect(itemInMarket(item(id), 19)).toBe(false);
        expect(heistShopItems(MARKET_ITEMS, { act1: 'sneak-in', act2: 'tumblers', act3: 'escape' }, 20).map(i => i.id))
          .not.toContain(id);
      } finally {
        setMintPreview(false);
      }
    }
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

  describe('heistShopItems', () => {
    const bankRun = { act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape' } as const;
    const jewelryRun = { act1: 'showroom', act2: 'jewel-cases', act3: 'rooftop-run' } as const;
    const ids = (items: { id: string }[]) => items.map(i => i.id);

    test('nothing before the Black Market opens', () => {
      expect(heistShopItems(MARKET_ITEMS, bankRun, 2)).toEqual([]);
    });

    test('a legacy entry opens it early', () => {
      expect(ids(heistShopItems(MARKET_ITEMS, bankRun, 2, true))).toContain('inside-tip');
    });

    test('only items that work in one of the run\'s games', () => {
      const bank = ids(heistShopItems(MARKET_ITEMS, bankRun, 10));
      expect(bank).toEqual(expect.arrayContaining(['inside-tip', 'false-alarm', 'burn-evidence', 'false-trail']));
      expect(bank).not.toContain('penlight');
      expect(bank).not.toContain('loupe');

      const jewelry = ids(heistShopItems(MARKET_ITEMS, jewelryRun, 10));
      expect(jewelry).toEqual(expect.arrayContaining(['penlight', 'loupe', 'false-alarm', 'false-trail']));
      expect(jewelry).not.toContain('inside-tip');
      expect(jewelry).not.toContain('burn-evidence');
    });

    test('premium tiers stay hidden until their level', () => {
      const atL3 = ids(heistShopItems(MARKET_ITEMS, bankRun, 3));
      expect(atL3).toContain('time-freeze');
      expect(atL3).not.toContain('offshore-account');
      expect(ids(heistShopItems(MARKET_ITEMS, bankRun, 5))).toContain('offshore-account');
      expect(ids(heistShopItems(MARKET_ITEMS, bankRun, 3, false, ['tier2']))).toContain('offshore-account');
    });

    test('items without a price are left out', () => {
      const unpriced = { ...item('inside-tip'), id: 'unpriced', cost: null };
      expect(heistShopItems([unpriced], bankRun, 10)).toEqual([]);
    });
  });
});
