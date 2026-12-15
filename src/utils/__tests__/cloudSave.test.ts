import { applySave, readSave } from '../../store/saveData';
import { useCloudStore } from '../../store/cloudStore';
import { useHistoryStore } from '../../store/historyStore';
import { onSaveChange } from '../../store/saveData';
import { SaveData } from '../../types/cloud';
import { HeistRecord } from '../../types/history';
import { mergeSaves, pickSaveToKeep, saveCounters } from '../cloudSave';

const heist = (id: string) => ({ id, date: `2026-12-${id.padStart(2, '0')}` }) as HeistRecord;
const save = (edit: (d: SaveData) => void = () => {}, savedAt = 1) => {
  const data: SaveData = JSON.parse(JSON.stringify(readSave()));
  edit(data);
  return { savedAt, data };
};

describe('mergeSaves', () => {
  test('purchases made on both phones are kept and both are paid for', () => {
    const base = save(d => { d.history.lifetimeGold = 10_000; });
    const local = save(d => {
      d.history.lifetimeGold = 10_000;
      d.history.spentGold = 3000;
      d.crew.unlockedIds = ['tico'];
      d.hideout.roomTiers = { workshop: 1 };
    });
    const remote = save(d => {
      d.history.lifetimeGold = 10_000;
      d.history.spentGold = 2000;
      d.crew.unlockedIds = ['bishop'];
      d.hideout.roomTiers = { workshop: 2, armory: 1 };
    }, 2);
    const merged = mergeSaves(local, remote, saveCounters(base.data));
    expect(merged.history.spentGold).toBe(5000);
    expect(merged.crew.unlockedIds).toEqual(['bishop', 'tico']);
    expect(merged.hideout.roomTiers).toEqual({ workshop: 2, armory: 1 });
  });

  test('gold spent on both phones never leaves a debt', () => {
    const base = save(d => { d.history.lifetimeGold = 1000; });
    const spent = () => save(d => { d.history.lifetimeGold = 1000; d.history.spentGold = 900; });
    expect(mergeSaves(spent(), spent(), saveCounters(base.data)).history.spentGold).toBe(1000);
  });

  test('a perk used on one phone stays used', () => {
    const items = (quantity: number) => save(d => { d.inventory.items = quantity ? [{ itemId: 'nitro', quantity }] : []; });
    const base = saveCounters(items(2).data);
    expect(mergeSaves(items(1), items(2), base).inventory.items).toEqual([{ itemId: 'nitro', quantity: 1 }]);
    expect(mergeSaves(items(1), items(1), base).inventory.items).toEqual([]);
  });
});

describe('pickSaveToKeep', () => {
  const played = (ids: string[], savedAt = 1) => save(d => { d.history.records = ids.map(heist); }, savedAt);

  test('an empty side never wins', () => {
    expect(pickSaveToKeep(save(() => {}, 9), played(['1']))).toBe('cloud');
    expect(pickSaveToKeep(played(['1']), save(() => {}, 9))).toBe('phone');
  });
  test('the longer copy of one game wins; separate games ask', () => {
    expect(pickSaveToKeep(played(['1', '2']), played(['1'], 9))).toBe('phone');
    expect(pickSaveToKeep(played(['1'], 9), played(['1', '2']))).toBe('cloud');
    expect(pickSaveToKeep(played(['1'], 9), played(['1']))).toBe('phone');
    expect(pickSaveToKeep(played(['1']), played(['2']))).toBe('ask');
    expect(pickSaveToKeep(played(['1', '2']), played(['1', '3']))).toBe('ask');
  });
});

describe('save data', () => {
  test('survives a round trip, and only play on this phone counts as a change', () => {
    const changed = jest.fn();
    const off = onSaveChange(changed);
    const incoming = save(d => {
      d.history.lifetimeGold = 777;
      d.story.hideoutIntroSeen = true;
      d.hideout.roomTiers = { workshop: 2 };
    }, 50);
    applySave(incoming.data, 50);
    expect(changed).not.toHaveBeenCalled();
    expect(JSON.parse(JSON.stringify(readSave()))).toEqual(incoming.data);
    expect(useCloudStore.getState().savedAt).toBe(50);
    useHistoryStore.getState().spendGold(7);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(useCloudStore.getState().savedAt).toBeGreaterThan(50);
    off();
  });
});
