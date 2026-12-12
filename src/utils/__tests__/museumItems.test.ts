import { crewMembers } from '../../data/crew';
import { buildRunConfig, getLocation } from '../../data/locations';
import { MARKET_ITEMS } from '../../data/marketItems';
import { GameVariantId } from '../../types/market';
import { crewMeetLevel, crewWorksIn } from '../crewRules';
import { itemHomeLocation, itemWorksIn } from '../marketRules';

// Every perk each Museum game's store reads
const MUSEUM_ITEMS: Record<string, GameVariantId> = {
  'bypass-loop': 'tripwires',
  'bonus-cut': 'tripwires',
  'smudge-powder': 'combination',
  'code-book': 'combination',
  'smoke-bomb': 'sewer-tunnels',
  'rat-bait': 'sewer-tunnels',
};

describe('Museum items and crew', () => {
  test.each(Object.entries(MUSEUM_ITEMS))('%s is sold for its game', (id, game) => {
    const item = MARKET_ITEMS.find(i => i.id === id);
    expect(item).toBeDefined();
    expect(itemWorksIn(item!, game)).toBe(true);
  });

  test('items made for the Museum belong to it', () => {
    for (const id of ['bypass-loop', 'smudge-powder', 'code-book', 'smoke-bomb', 'rat-bait']) {
      expect(itemHomeLocation(MARKET_ITEMS.find(i => i.id === id)!)).toBe('museum');
    }
  });

  test('item ids are unique', () => {
    expect(new Set(MARKET_ITEMS.map(i => i.id)).size).toBe(MARKET_ITEMS.length);
  });

  test.each(['lacey', 'rat-king', 'professor'])('%s is met when the Museum is scouted and works only there', id => {
    const member = crewMembers.find(m => m.id === id)!;
    expect(member.locationId).toBe('museum');
    expect(crewMeetLevel(member)).toBe(getLocation('museum').notorietyLevel);
    expect(crewWorksIn(member, buildRunConfig('museum', () => 0))).toBe(true);
    expect(crewWorksIn(member, buildRunConfig('casino', () => 0))).toBe(false);
  });

  test('the Museum specialists cost more than the Casino ones', () => {
    const casinoTop = Math.max(...crewMembers.filter(m => m.locationId === 'casino').map(m => m.cost));
    for (const m of crewMembers.filter(c => c.locationId === 'museum')) expect(m.cost).toBeGreaterThan(casinoTop);
  });
});
