import {
  PERK_CALLOUT_DEAL_BASE_MS,
  PERK_CALLOUT_DEAL_PER_LINE_MS,
  PERK_CALLOUT_FIRED_MS,
  PERK_DEAL_LINES,
  PERK_FIRED_LINES,
} from '../../constants/perkCallouts';
import { MARKET_ITEMS } from '../../data/marketItems';
import { dealCallout, firedCallout, newlyFired } from '../perkCallouts';

describe('perk callouts', () => {
  test('every perk has a deal line, and every line belongs to a perk', () => {
    for (const item of MARKET_ITEMS) expect(PERK_DEAL_LINES[item.id]).toBeTruthy();
    for (const id of [...Object.keys(PERK_DEAL_LINES), ...Object.keys(PERK_FIRED_LINES)]) {
      expect(MARKET_ITEMS.some(i => i.id === id)).toBe(true);
    }
  });

  test('the perks that fire themselves each have a fired line', () => {
    expect(Object.keys(PERK_FIRED_LINES).sort()).toEqual(['fire-escape', 'rat-bait', 'spare-pick']);
  });

  test("the deal callout lists tonight's perks in order, staying longer for each", () => {
    const callout = dealCallout(['head-start', 'nitro'])!;
    expect(callout.heading).toBe('Working tonight');
    expect(callout.lines.map(l => [l.title, l.text])).toEqual([
      ['Head Start', PERK_DEAL_LINES['head-start']],
      ['Nitro', PERK_DEAL_LINES.nitro],
    ]);
    expect(callout.durationMs).toBe(PERK_CALLOUT_DEAL_BASE_MS + 2 * PERK_CALLOUT_DEAL_PER_LINE_MS);
    expect(callout.firedId).toBeNull();
  });

  test('no perks, or unknown ids, make no deal callout', () => {
    expect(dealCallout([])).toBeNull();
    expect(dealCallout(['not-a-perk'])).toBeNull();
  });

  test('a fired callout names the perk so its chip can pulse', () => {
    expect(firedCallout('rat-bait')).toEqual({
      heading: 'Perk fired',
      lines: [{ id: 'rat-bait', icon: expect.any(String), title: 'Rat Bait', text: PERK_FIRED_LINES['rat-bait'] }],
      durationMs: PERK_CALLOUT_FIRED_MS,
      firedId: 'rat-bait',
    });
    expect(firedCallout('nitro')).toBeNull();
  });

  test('a perk fires when it goes from ready to spent, and only then', () => {
    expect(newlyFired({}, [{ id: 'spare-pick', ready: true }])).toEqual([]);
    expect(newlyFired({ 'spare-pick': true }, [{ id: 'spare-pick', ready: true }])).toEqual([]);
    expect(newlyFired({ 'spare-pick': true }, [{ id: 'spare-pick', ready: false }])).toEqual(['spare-pick']);
    expect(newlyFired({ 'spare-pick': false }, [{ id: 'spare-pick', ready: false }])).toEqual([]);
    // A perk spent before the screen first saw it never fires a callout
    expect(newlyFired({}, [{ id: 'fire-escape', ready: false }])).toEqual([]);
  });
});
