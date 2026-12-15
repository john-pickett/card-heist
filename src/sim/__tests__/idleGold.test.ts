import { CARD_BACKS } from '../../data/cosmetics';
import { crewMembers } from '../../data/crew';
import { CREW_GEAR } from '../../data/crewGear';
import { HIDEOUT_ROOMS } from '../../data/hideoutRooms';
import { CardBackId } from '../../types/hideout';
import { AccountSnapshot, goldIsIdle, LAST_PURCHASE_LEVEL, purchasePricesOnOffer } from '../idleGold';
import { restoreRelease } from '../../constants/release';
import { HIDEOUT_PRICE } from '../../utils/crewRules';

function account(overrides: Partial<AccountSnapshot> = {}): AccountSnapshot {
  return { level: 2, bankedGold: 0, hideoutOwned: true, hiredCrew: [], roomTiers: {}, ownedGear: [], trophies: [], cardBacks: [], records: [], ...overrides };
}

const everything = account({
  level: 20,
  hiredCrew: crewMembers.map(m => m.id),
  roomTiers: Object.fromEntries(HIDEOUT_ROOMS.map(r => [r.id, r.tiers.length])),
  ownedGear: CREW_GEAR.map(g => g.id),
  cardBacks: CARD_BACKS.map(b => b.id).filter((id): id is CardBackId => id !== 'classic'),
});

describe('idle gold', () => {
  test('nothing is on offer before the Hideout opens, and that is not idle', () => {
    expect(purchasePricesOnOffer(account({ level: 1 }))).toEqual([]);
    expect(goldIsIdle(account({ level: 1, bankedGold: 50_000 }))).toBe(false);
  });

  test('idle once banked gold passes 3× the cheapest thing on offer', () => {
    expect(Math.min(...purchasePricesOnOffer(account()))).toBe(2_000);
    expect(goldIsIdle(account({ bankedGold: 6_000 }))).toBe(false);
    expect(goldIsIdle(account({ bankedGold: 6_001 }))).toBe(true);
  });

  test('offers crew met but not hired, open room tiers and buyable gear', () => {
    const prices = purchasePricesOnOffer(account({ level: 8, cardBacks: ['pinstripe', 'bank-note', 'houndstooth', 'gilded', 'black-velvet'] }));
    expect(prices).toEqual(expect.arrayContaining([11_250, 6_000, 5_000]));
    const withArmory = purchasePricesOnOffer(account({ level: 8, hiredCrew: ['bishop'], roomTiers: { armory: 1 } }));
    expect(withArmory).toContain(CREW_GEAR.find(g => g.id === 'signet-ring')!.cost);
  });

  test('core sinks leave cosmetics out', () => {
    expect(purchasePricesOnOffer(account(), false)).toEqual([]);
    expect(goldIsIdle(account({ bankedGold: 50_000 }), false)).toBe(false);
  });

  test('with everything bought, gold is idle only once no level gate is left', () => {
    expect(purchasePricesOnOffer(everything)).toEqual([]);
    expect(goldIsIdle({ ...everything, bankedGold: 1 })).toBe(true);
    expect(goldIsIdle({ ...everything, level: LAST_PURCHASE_LEVEL - 1, bankedGold: 1 })).toBe(false);
  });
});

describe('idle gold in this release', () => {
  beforeEach(restoreRelease);

  test('the Hideout is the only purchase on offer until it is bought', () => {
    expect(purchasePricesOnOffer(account({ level: 6, hideoutOwned: false }))).toEqual([HIDEOUT_PRICE]);
  });

  test('crew from released locations are on offer, the Museum\'s are not', () => {
    const prices = purchasePricesOnOffer(account({ level: 20 }));
    const priceOf = (id: string) => crewMembers.find(m => m.id === id)!.cost;
    expect(prices).toContain(priceOf('velvet'));
    expect(prices).not.toContain(priceOf('professor'));
  });
});
