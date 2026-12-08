import { crewMembers } from '../../data/crew';
import { buildRunConfig, getLocation } from '../../data/locations';
import { MARKET_ITEMS } from '../../data/marketItems';
import { GameVariantId } from '../../types/market';
import { crewMeetLevel, crewWorksIn } from '../crewRules';
import { itemHomeLocation, itemWorksIn } from '../marketRules';

// Every item each Museum game's store or screen reads, and whether it's a heist-long perk
const MUSEUM_ITEMS: Record<string, { game: GameVariantId; type: 'tool' | 'perk' }> = {
  'wire-cutters': { game: 'tripwires', type: 'tool' },
  'thermal-goggles': { game: 'tripwires', type: 'tool' },
  'spare-key': { game: 'tripwires', type: 'tool' },
  'false-alarm': { game: 'tripwires', type: 'tool' },
  'time-freeze': { game: 'tripwires', type: 'tool' },
  'bypass-loop': { game: 'tripwires', type: 'perk' },
  'bonus-cut': { game: 'tripwires', type: 'perk' },
  'smudge-powder': { game: 'combination', type: 'tool' },
  'uv-lamp': { game: 'combination', type: 'tool' },
  'practice-run': { game: 'combination', type: 'tool' },
  'code-book': { game: 'combination', type: 'perk' },
  flashlight: { game: 'sewer-tunnels', type: 'tool' },
  'rat-bait': { game: 'sewer-tunnels', type: 'tool' },
  crowbar: { game: 'sewer-tunnels', type: 'tool' },
  'false-trail': { game: 'sewer-tunnels', type: 'tool' },
  'smoke-bomb': { game: 'sewer-tunnels', type: 'tool' },
  'ex-machina': { game: 'sewer-tunnels', type: 'tool' },
  'storm-drain-map': { game: 'sewer-tunnels', type: 'perk' },
};

describe('Museum items and crew', () => {
  test.each(Object.entries(MUSEUM_ITEMS))('%s is sold for its game', (id, { game, type }) => {
    const item = MARKET_ITEMS.find(i => i.id === id);
    expect(item).toBeDefined();
    expect(itemWorksIn(item!, game)).toBe(true);
    expect(item!.type).toBe(type);
  });

  test('items made for the Museum belong to it', () => {
    for (const id of ['wire-cutters', 'thermal-goggles', 'spare-key', 'bypass-loop', 'smudge-powder', 'uv-lamp', 'practice-run', 'code-book', 'flashlight', 'rat-bait', 'crowbar', 'storm-drain-map']) {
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
