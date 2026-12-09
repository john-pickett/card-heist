import { HIDEOUT_ROOMS } from '../../data/hideoutRooms';
import { FIXERS_CALL_ID, MARKET_ITEMS } from '../../data/marketItems';
import {
  benchOpen,
  benchPackPrice,
  blueprintsOpen,
  casingReportsOpen,
  insideContactOpen,
  crewShift,
  itemsUsed,
  armoryOpen,
  canBuyGear,
  gearOnJob,
  workshopDropText,
  nextRoomTier,
  roomOpen,
  supplierPool,
  workshopReturns,
} from '../hideoutRules';

const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe('hideoutRules', () => {
  test('rooms have three tiers priced in rising order; the Armory has one', () => {
    for (const room of HIDEOUT_ROOMS) {
      expect(room.tiers).toHaveLength(room.id === 'armory' ? 1 : 3);
      room.tiers.slice(1).forEach((tier, i) => expect(tier.cost).toBeGreaterThan(room.tiers[i].cost));
    }
  });

  test('rooms open at their Notoriety level', () => {
    expect(roomOpen('workshop', 2)).toBe(false);
    expect(roomOpen('workshop', 3)).toBe(true);
    expect(roomOpen('bunk-room', 5)).toBe(false);
    expect(roomOpen('bunk-room', 6)).toBe(true);
  });

  test('tiers are bought in order and run out', () => {
    expect(nextRoomTier({}, 'workshop')?.name).toBe('Bench');
    expect(nextRoomTier({ workshop: 1 }, 'workshop')?.name).toBe('Supplier');
    expect(nextRoomTier({ workshop: 3 }, 'workshop')).toBeNull();
  });

  describe('crewShift', () => {
    test('without a Bunk Room: 2 crew, 2 in a row, 2 heists off', () => {
      expect(crewShift({})).toEqual({ maxCrew: 2, maxStreak: 2, restHeists: 2 });
    });
    test('Cots shortens the rest to 1 heist', () => {
      expect(crewShift({ 'bunk-room': 1 })).toEqual({ maxCrew: 2, maxStreak: 2, restHeists: 1 });
    });
    test('Rotation allows 3 in a row', () => {
      expect(crewShift({ 'bunk-room': 2 })).toEqual({ maxCrew: 2, maxStreak: 3, restHeists: 1 });
    });
    test('Third Bunk adds a crew slot', () => {
      expect(crewShift({ 'bunk-room': 3 })).toEqual({ maxCrew: 3, maxStreak: 3, restHeists: 1 });
    });
  });

  test('the Bench sells 5 for the price of 4', () => {
    expect(benchOpen({})).toBe(false);
    expect(benchOpen({ workshop: 1 })).toBe(true);
    expect(benchPackPrice(250)).toBe(1000);
  });

  describe('supplierPool', () => {
    test('empty before the Black Market opens', () => {
      expect(supplierPool(2)).toEqual([]);
    });
    test('never offers job items, and grows with Notoriety', () => {
      expect(supplierPool(20)).not.toContain(FIXERS_CALL_ID);
      expect(supplierPool(20).length).toBeGreaterThan(supplierPool(3).length);
      for (const id of supplierPool(20)) expect(MARKET_ITEMS.find(i => i.id === id)).toBeDefined();
    });
  });

  describe('workshopReturns', () => {
    const used = { 'smoke-bomb': 2 };

    test('nothing below the Supplier', () => {
      expect(workshopReturns({ tiers: { workshop: 1 }, notorietyLevel: 10, won: true, usedItems: used })).toEqual({ supplied: null, salvaged: [] });
    });

    test('the Supplier leaves one item from the pool', () => {
      const drop = workshopReturns({ tiers: { workshop: 2 }, notorietyLevel: 10, won: false, usedItems: used, random: () => 0 });
      expect(drop.supplied).toBe(supplierPool(10)[0]);
      expect(drop.salvaged).toEqual([]);
    });

    test('Salvage rolls each used item on a win', () => {
      const drop = workshopReturns({ tiers: { workshop: 3 }, notorietyLevel: 10, won: true, usedItems: used, random: seq(0, 0.1, 0.9) });
      expect(drop.salvaged).toEqual(['smoke-bomb']);
    });

    test('Salvage gives nothing back on a loss', () => {
      const drop = workshopReturns({ tiers: { workshop: 3 }, notorietyLevel: 10, won: false, usedItems: used, random: () => 0 });
      expect(drop.salvaged).toEqual([]);
    });
  });

  test('workshopDropText names the supplied and salvaged items', () => {
    const [a, b] = MARKET_ITEMS;
    expect(workshopDropText({ supplied: a.id, salvaged: [] })).toBe(`the Supplier left ${a.title}`);
    expect(workshopDropText({ supplied: a.id, salvaged: [b.id, a.id] }))
      .toBe(`the Supplier left ${a.title}; salvaged ${b.title}, ${a.title}`);
    expect(workshopDropText({ supplied: null, salvaged: [b.id] })).toBe(`salvaged ${b.title}`);
  });

  test('itemsUsed counts what went missing', () => {
    expect(itemsUsed({ a: 3, b: 1, c: 2 }, { a: 1, c: 2 })).toEqual({ a: 2, b: 1 });
  });

  test('Planning Room tiers open Casing Reports, Blueprints, then Inside Contact', () => {
    expect(roomOpen('planning-room', 4)).toBe(true);
    expect([casingReportsOpen({}), blueprintsOpen({}), insideContactOpen({})]).toEqual([false, false, false]);
    const t = { 'planning-room': 2 };
    expect([casingReportsOpen(t), blueprintsOpen(t), insideContactOpen(t)]).toEqual([true, true, false]);
    expect(insideContactOpen({ 'planning-room': 3 })).toBe(true);
  });
  describe('Armory gear', () => {
    test('the Armory opens with its first tier', () => {
      expect(armoryOpen({})).toBe(false);
      expect(armoryOpen({ armory: 1 })).toBe(true);
    });

    test('gear works only when owned and its crew member is on the job', () => {
      expect(gearOnJob(['signet-ring'], ['bishop'], 'signet-ring')).toBe(true);
      expect(gearOnJob(['signet-ring'], ['tico'], 'signet-ring')).toBe(false);
      expect(gearOnJob([], ['bishop'], 'signet-ring')).toBe(false);
    });

    test('gear needs the Armory, the crew member hired, and not owned yet', () => {
      const args = { tiers: { armory: 1 }, ownedGear: [], hiredCrew: ['tico'], id: 'gold-watch' as const };
      expect(canBuyGear(args)).toBe(true);
      expect(canBuyGear({ ...args, tiers: {} })).toBe(false);
      expect(canBuyGear({ ...args, hiredCrew: [] })).toBe(false);
      expect(canBuyGear({ ...args, ownedGear: ['gold-watch'] })).toBe(false);
    });
  });
});
