import { featureReleased, releaseFullGame, restoreRelease, RELEASE_FEATURES } from '../../constants/release';
import { HIDEOUT_ROOMS } from '../../data/hideoutRooms';
import { MARKET_ITEMS } from '../../data/marketItems';
import { HeistRecord } from '../../types/history';
import { HIDEOUT_PRICE, hideoutOwned, hideoutPrice } from '../crewRules';
import { canBuyGear, crewShift, gearOnJob, roomOpen, roomTier, RoomTiers } from '../hideoutRules';
import { perkPrice } from '../marketRules';
import { canBuyTrophy, cosmeticsForSale } from '../trophyRules';
import { seenChapters } from '../chapters';

const allRooms: RoomTiers = Object.fromEntries(HIDEOUT_ROOMS.map(r => [r.id, r.tiers.length]));
const jewelryWin = { won: true, locationId: 'jewelry', totalGold: 5_000 } as HeistRecord;
const jewelItem = MARKET_ITEMS.find(i => i.variants.length === 1 && i.variants[0] === 'jewel-cases' && i.cost !== null)!;

describe('this release', () => {
  beforeEach(restoreRelease);

  test('holds back every gold sink; only the Practice Table and the Ledger in the Hideout ship', () => {
    const on = Object.entries(RELEASE_FEATURES).filter(([, released]) => released).map(([id]) => id);
    expect(on.sort()).toEqual(['ledgerInHideout', 'practiceTable']);
  });

  describe('the Hideout', () => {
    test('costs 20,000 gold', () => {
      expect(hideoutPrice()).toBe(HIDEOUT_PRICE);
      expect(HIDEOUT_PRICE).toBe(20_000);
    });

    test('is owned only once the key is paid for, even past its level', () => {
      expect(hideoutOwned(5, false)).toBe(false);
      expect(hideoutOwned(5, true)).toBe(true);
    });

    test('saves that bought it before the ladder keep it below L2', () => {
      expect(hideoutOwned(1, true)).toBe(true);
    });

    test('is free and owned at L2 in the full game', () => {
      releaseFullGame();
      expect(hideoutPrice()).toBe(0);
      expect(hideoutOwned(2, false)).toBe(true);
      expect(hideoutOwned(1, false)).toBe(false);
    });
  });

  describe('Hideout Rooms', () => {
    test('never open and never count as built, so their effects stay off', () => {
      expect(roomOpen('workshop', 20)).toBe(false);
      expect(roomTier(allRooms, 'bunk-room')).toBe(0);
      expect(crewShift(allRooms)).toEqual({ maxCrew: 2, maxStreak: 2, restHeists: 2 });
    });

    test('crew gear can be neither bought nor used', () => {
      expect(canBuyGear({ tiers: allRooms, ownedGear: [], hiredCrew: ['bishop'], id: 'signet-ring' })).toBe(false);
      expect(gearOnJob(['signet-ring'], ['bishop'], 'signet-ring')).toBe(false);
    });

    test('work as built in the full game', () => {
      releaseFullGame();
      expect(roomTier(allRooms, 'bunk-room')).toBe(3);
      expect(gearOnJob(['signet-ring'], ['bishop'], 'signet-ring')).toBe(true);
    });
  });

  describe('the Trophy Room', () => {
    test('sells nothing', () => {
      expect(canBuyTrophy('jewelry', [], [jewelryWin])).toBe(false);
      expect(cosmeticsForSale({ trophies: [], cardBacks: [], records: [jewelryWin] })).toEqual([]);
    });

    test('sells trophies and card backs in the full game', () => {
      releaseFullGame();
      expect(cosmeticsForSale({ trophies: [], cardBacks: [], records: [jewelryWin] }).length).toBeGreaterThan(0);
    });
  });

  describe('perk prices', () => {
    test('every perk costs its base price', () => {
      expect(perkPrice(jewelItem)).toBe(jewelItem.cost);
    });

    test('Jewelry perks cost more in the full game', () => {
      releaseFullGame();
      expect(perkPrice(jewelItem)).toBeGreaterThan(jewelItem.cost!);
    });
  });

  test('Bankrolled jobs are off; the Practice Table and the Ledger are in the Hideout', () => {
    expect(featureReleased('bankroll')).toBe(false);
    expect(featureReleased('practiceTable')).toBe(true);
    expect(featureReleased('ledgerInHideout')).toBe(true);
  });
});

describe('the Hideout chapter', () => {
  beforeEach(restoreRelease);

  test('reads as an offer in this release and a gift in the full game', () => {
    const seen = { callingCardSeen: false, hideoutIntroSeen: true, blackMarketIntroSeen: false, locationIntrosSeen: [], lastPageSeen: false, crewLetterSeen: false, crewIntrosSeen: [] };
    expect(seenChapters(seen).find(c => c.key === 'hideout')?.subtitle).toBe('An offer from N.');
    releaseFullGame();
    expect(seenChapters(seen).find(c => c.key === 'hideout')?.subtitle).toBe('A key from N.');
  });
});
