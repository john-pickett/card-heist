import { MARKET_ITEMS, NOTARY_OFFER_SLOTS } from '../../data/marketItems';
import { MarketItemDefinition } from '../../types/market';
import {
  blackMarketOpen,
  heistShopItems,
  itemForSale,
  itemHomeLocation,
  itemInMarket,
  itemWorksIn,
  marketTierOpen,
  itemPriceMultiplier,
  notaryOffer,
  perkPrice,
} from '../marketRules';
import { mulberry32 } from '../../sim/rng';

const item = (id: string) => MARKET_ITEMS.find(i => i.id === id)!;

describe('marketRules', () => {
  test('every item works in at least one game', () => {
    for (const i of MARKET_ITEMS) expect(i.variants.length).toBeGreaterThan(0);
  });

  test('the Notary offers two perks a heist', () => {
    expect(NOTARY_OFFER_SLOTS).toBe(2);
  });

  test('Bank items are always in the market', () => {
    expect(itemInMarket(item('quick-fingers'), 1)).toBe(true);
    expect(itemInMarket(item('fuzzy-math'), 1)).toBe(true);
  });

  test('a shared perk works in every game it lists', () => {
    expect(itemWorksIn(item('bonus-cut'), 'showroom')).toBe(true);
    expect(itemWorksIn(item('bonus-cut'), 'sneak-in')).toBe(true);
    expect(itemWorksIn(item('quick-fingers'), 'showroom')).toBe(false);
  });

  test('home location: none for shared items, else the one location it works at', () => {
    expect(itemHomeLocation(item('quick-fingers'))).toBe('bank');
    expect(itemHomeLocation(item('bonus-cut'))).toBeNull();
    expect(itemHomeLocation(item('penlight'))).toBe('jewelry');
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
    expect(itemForSale(item('fuzzy-math'), 1)).toBe(true);
    expect(itemForSale(item('all-in'), 4)).toBe(false);
    expect(itemForSale(item('all-in'), 5)).toBe(true);
    expect(itemForSale(item('penlight'), 4)).toBe(false);
    expect(itemForSale(item('penlight'), 5)).toBe(true);
  });

  describe('heistShopItems', () => {
    const bankRun = { act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape' } as const;
    const jewelryRun = { act1: 'showroom', act2: 'jewel-cases', act3: 'rooftop-run' } as const;
    const ids = (items: { id: string }[]) => items.map(i => i.id);

    test('nothing before the Black Market opens', () => {
      expect(heistShopItems(MARKET_ITEMS, bankRun, 2)).toEqual([]);
    });

    test('a legacy entry opens it early', () => {
      expect(ids(heistShopItems(MARKET_ITEMS, bankRun, 2, true))).toContain('fuzzy-math');
    });

    test('only items that work in one of the run\'s games', () => {
      const bank = ids(heistShopItems(MARKET_ITEMS, bankRun, 10));
      expect([...bank].sort()).toEqual(['all-in', 'bonus-cut', 'ex-machina', 'false-trail', 'fuzzy-math', 'quick-fingers']);

      const jewelry = ids(heistShopItems(MARKET_ITEMS, jewelryRun, 10));
      expect([...jewelry].sort()).toEqual(['bonus-cut', 'fire-escape', 'paste-swap', 'penlight', 'second-draw', 'wild-card']);
    });

    test('premium tiers stay hidden until their level', () => {
      const atL3 = ids(heistShopItems(MARKET_ITEMS, bankRun, 3));
      expect(atL3).toContain('fuzzy-math');
      expect(atL3).not.toContain('all-in');
      expect(ids(heistShopItems(MARKET_ITEMS, bankRun, 5))).toContain('all-in');
      expect(ids(heistShopItems(MARKET_ITEMS, bankRun, 3, false, ['tier2']))).toContain('all-in');
    });

    test('items without a price are left out', () => {
      const unpriced = { ...item('fuzzy-math'), id: 'unpriced', cost: null };
      expect(heistShopItems([unpriced], bankRun, 10)).toEqual([]);
    });
  });

  describe('notaryOffer', () => {
    const bankPerks = heistShopItems(MARKET_ITEMS, { act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape' }, 10);
    const ids = (items: MarketItemDefinition[]) => items.map(i => i.id);

    test('offers perks from two different acts while more than one act has one', () => {
      for (let seed = 1; seed <= 50; seed++) {
        const offer = notaryOffer(bankPerks, [], 2, mulberry32(seed));
        expect(offer).toHaveLength(2);
        expect(offer[0].act).not.toBe(offer[1].act);
      }
    });

    test('never offers a perk already packed', () => {
      const packed = ['fuzzy-math', 'false-trail', 'bonus-cut'];
      for (let seed = 1; seed <= 30; seed++) {
        for (const id of ids(notaryOffer(bankPerks, packed, 2, mulberry32(seed)))) expect(packed).not.toContain(id);
      }
    });

    test('fills the slots from one act when only that act has perks left', () => {
      const actTwo = bankPerks.filter(i => i.act === 'Act Two');
      expect(ids(notaryOffer(actTwo, [], 2, mulberry32(1))).sort()).toEqual(['all-in', 'fuzzy-math']);
    });

    test('offers fewer than the slots when the pool runs short, and nothing from an empty pool', () => {
      expect(notaryOffer([item('fuzzy-math')], [], 2)).toHaveLength(1);
      expect(notaryOffer([], [], 2)).toEqual([]);
      expect(notaryOffer([item('fuzzy-math')], ['fuzzy-math'], 2)).toEqual([]);
    });

    test('the same seed makes the same offer', () => {
      expect(ids(notaryOffer(bankPerks, [], 2, mulberry32(7)))).toEqual(ids(notaryOffer(bankPerks, [], 2, mulberry32(7))));
    });
  });

  describe('perkPrice', () => {
    const at = (variant: string, cost: number) =>
      ({ cost, variants: [variant], locationIds: undefined }) as Parameters<typeof perkPrice>[0];

    test("an item costs its location's multiplier", () => {
      expect(itemPriceMultiplier({ variants: ['crack-the-vaults'] })).toBe(1);
      expect(itemPriceMultiplier({ variants: ['jewel-cases'] })).toBe(1.6);
      expect(itemPriceMultiplier({ variants: ['tumblers'] })).toBe(2.75);
      expect(itemPriceMultiplier({ variants: ['combination'] })).toBe(4);
    });

    test('an item for several locations costs the cheapest one', () => {
      expect(itemPriceMultiplier({ variants: ['tumblers', 'combination'] })).toBe(2.75);
      expect(itemPriceMultiplier({ variants: ['escape', 'sewer-tunnels'] })).toBe(1);
    });

    test('matches the design table, rounded to 25', () => {
      const games = ['crack-the-vaults', 'jewel-cases', 'tumblers', 'combination'];
      expect(games.map(g => perkPrice(at(g, 50)))).toEqual([50, 75, 150, 200]);
      expect(games.map(g => perkPrice(at(g, 150)))).toEqual([150, 250, 425, 600]);
      expect(games.map(g => perkPrice(at(g, 650)))).toEqual([650, 1050, 1800, 2600]);
    });

    test('never drops below the rounding step', () => {
      expect(perkPrice(at('crack-the-vaults', 10))).toBe(25);
    });

    test('unpriced items stay unpriced', () => {
      expect(perkPrice({ ...at('combination', 0), cost: null })).toBeNull();
    });

    test('every price is a multiple of 25 and never below the base', () => {
      for (const i of MARKET_ITEMS) {
        const price = perkPrice(i);
        if (price === null || i.cost === null) continue;
        expect(price % 25).toBe(0);
        expect(price).toBeGreaterThanOrEqual(i.cost);
      }
    });
  });
});
