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

  test('ships the Hideout Rooms and the Trophy Room; Bankrolled jobs and location perk prices are held back', () => {
    const on = Object.entries(RELEASE_FEATURES).filter(([, released]) => released).map(([id]) => id);
    expect(on.sort()).toEqual(['hideoutRooms', 'ledgerInHideout', 'practiceTable', 'trophyRoom']);
  });

  describe('the Hideout', () => {
    test('costs 20,000 gold', () => {
      expect(hideoutPrice()).toBe(HIDEOUT_PRICE);
      expect(HIDEOUT_PRICE).toBe(20_000);
    });

    test('is owned only once the key is paid for', () => {
      expect(hideoutOwned(false)).toBe(false);
      expect(hideoutOwned(true)).toBe(true);
    });

    test('costs 20,000 gold in the full game too', () => {
      releaseFullGame();
      expect(hideoutPrice()).toBe(HIDEOUT_PRICE);
      expect(hideoutOwned(false)).toBe(false);
    });
  });

  test('Hideout Rooms and crew gear work as built', () => {
    expect(roomOpen('workshop', 3)).toBe(true);
    expect(roomTier(allRooms, 'bunk-room')).toBe(3);
    expect(crewShift(allRooms)).toEqual({ maxCrew: 3, maxStreak: 3, restHeists: 1 });
    expect(canBuyGear({ tiers: allRooms, ownedGear: [], hiredCrew: ['bishop'], id: 'signet-ring' })).toBe(true);
    expect(gearOnJob(['signet-ring'], ['bishop'], 'signet-ring')).toBe(true);
  });

  test('the Trophy Room sells trophies and card backs', () => {
    expect(canBuyTrophy('jewelry', [], [jewelryWin])).toBe(true);
    expect(cosmeticsForSale({ trophies: [], cardBacks: [], records: [jewelryWin] }).length).toBeGreaterThan(0);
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

  test('reads as an offer in every release', () => {
    const seen = { callingCardSeen: false, hideoutIntroSeen: true, blackMarketIntroSeen: false, locationIntrosSeen: [], lastPageSeen: false, crewLetterSeen: false, hideoutLetterSeen: false, crewIntrosSeen: [], hiredIds: [] };
    expect(seenChapters(seen).find(c => c.key === 'hideout')?.subtitle).toBe('An offer from N.');
    releaseFullGame();
    expect(seenChapters(seen).find(c => c.key === 'hideout')?.subtitle).toBe('An offer from N.');
  });
});
