// Keeps this phone's save and the cloud's in step. The server takes a write only if it names the
// version it was built on; a stale one comes back with the current copy to merge.

import { CloudLink, CloudSave, SaveChoice, SaveData, SyncState } from '../types/cloud';
import { carryPurchases, isCloudSave, mergeSaves, pickSaveToKeep, SAVE_SCHEMA, saveCounters, saveSummary } from '../utils/cloudSave';

export interface SyncDeps {
  session: () => Promise<{ token: string; userId: string } | null>;
  request: (
    token: string,
    init: { method: 'GET' } | { method: 'PUT'; body: unknown },
  ) => Promise<{ status: number; body: any }>;
  read: () => { savedAt: number; data: SaveData };
  apply: (data: SaveData, savedAt: number) => void;
  link: () => CloudLink | null;
  setLink: (link: CloudLink | null) => void;
  setState: (state: SyncState, choice?: SaveChoice | null) => void;
  // False during a heist, when the save must not change underneath the player
  canSync: () => boolean;
  newId: () => string;
  onConflict?: () => void;
  onError?: (error: unknown) => void;
}

const MAX_TRIES = 3;
const WRITES_KEPT = 20;
// Never matches a save's time, so the phone's copy still counts as unsent if the push fails
const UNSENT = -1;

class NeedsUpdate extends Error {}
class Interrupted extends Error {}

export function createCloudSync(deps: SyncDeps) {
  let choosing: { userId: string; version: number; cloud: CloudSave } | null = null;
  let running: Promise<void> | null = null;
  let again = false;
  let generation = 0;

  function check(startedAt: number) {
    if (startedAt !== generation || !deps.canSync()) throw new Interrupted();
  }

  function readCloud(value: unknown): CloudSave {
    if (!isCloudSave(value)) throw new Error('unreadable cloud save');
    if (value.schema > SAVE_SCHEMA) throw new NeedsUpdate();
    return value;
  }

  function linkTo(userId: string, version: number, cloud: CloudSave, syncedAt: number): CloudLink {
    return { userId, version, syncedAt, base: saveCounters(cloud.data), writes: cloud.writes, pending: [] };
  }

  async function push(token: string, startedAt: number, tries = MAX_TRIES): Promise<void> {
    check(startedAt);
    const link = deps.link()!;
    const { savedAt, data } = deps.read();
    const id = deps.newId();
    const save: CloudSave = { schema: SAVE_SCHEMA, savedAt, writes: [...link.writes, id].slice(-WRITES_KEPT), data };
    const counters = saveCounters(data);
    // Noted before sending: if the reply is lost, the next conflict can tell this write landed
    deps.setLink({ ...link, pending: [...link.pending, { id, counters }].slice(-WRITES_KEPT) });

    const res = await deps.request(token, { method: 'PUT', body: { data: save, base_version: link.version } });
    if (startedAt !== generation) throw new Interrupted();
    if (res.status === 200) {
      deps.setLink({ ...link, version: res.body.version, syncedAt: savedAt, base: counters, writes: save.writes, pending: [] });
      return;
    }
    if (res.status !== 409 || tries <= 1) throw new Error(`save failed: ${res.status}`);

    const current = res.body?.current;
    if (!current) {
      deps.setLink({ ...deps.link()!, version: 0 });
      return push(token, startedAt, tries - 1);
    }
    check(startedAt);
    takeRemote(current.version, readCloud(current.data));
    return push(token, startedAt, tries - 1);
  }

  // The cloud moved on while this phone also changed
  function takeRemote(version: number, cloud: CloudSave) {
    const link = deps.link()!;
    const landed = [...link.pending].reverse().find(p => cloud.writes.includes(p.id));
    const local = deps.read();
    const ownLastWrite = !!landed && cloud.writes[cloud.writes.length - 1] === landed.id;
    if (!ownLastWrite) {
      deps.onConflict?.();
      const merged = mergeSaves(local, cloud, landed?.counters ?? link.base);
      deps.apply(merged, Math.max(local.savedAt, cloud.savedAt) + 1);
    }
    deps.setLink(linkTo(link.userId, version, cloud, UNSENT));
  }

  function settle(keep: 'phone' | 'cloud', target: { userId: string; version: number; cloud: CloudSave }) {
    const local = deps.read();
    const [kept, dropped] = keep === 'cloud' ? [target.cloud, local] : [local, target.cloud];
    const data = carryPurchases(kept.data, dropped.data);
    const carried = data !== kept.data;
    if (keep === 'cloud' || carried) deps.apply(data, carried ? kept.savedAt + 1 : kept.savedAt);
    deps.setLink(linkTo(target.userId, target.version, target.cloud, keep === 'cloud' ? target.cloud.savedAt : UNSENT));
  }

  const unsent = () => deps.read().savedAt !== deps.link()?.syncedAt;

  async function sync(startedAt: number): Promise<void> {
    const session = await deps.session();
    check(startedAt);
    if (!session) {
      choosing = null;
      deps.setState('off');
      return;
    }
    if (choosing?.userId === session.userId) return;
    choosing = null;
    deps.setState('syncing');
    const { token, userId } = session;
    const linked = deps.link()?.userId === userId;

    if (linked && unsent()) {
      await push(token, startedAt);
    } else {
      const res = await deps.request(token, { method: 'GET' });
      check(startedAt);
      if (res.status === 404) {
        deps.setLink({ userId, version: 0, syncedAt: UNSENT, base: saveCounters(deps.read().data), writes: [], pending: [] });
        await push(token, startedAt);
      } else if (res.status === 200) {
        const target = { userId, version: res.body.version as number, cloud: readCloud(res.body.data) };
        if (!linked) {
          const local = deps.read();
          const keep = pickSaveToKeep(local, target.cloud);
          if (keep === 'ask') {
            choosing = target;
            deps.setState('choose', { phone: saveSummary(local), cloud: saveSummary(target.cloud) });
            return;
          }
          settle(keep, target);
          if (unsent()) await push(token, startedAt);
        } else if (target.version !== deps.link()!.version) {
          // Something may have changed here while the request was out
          if (unsent()) {
            takeRemote(target.version, target.cloud);
            await push(token, startedAt);
          } else {
            settle('cloud', target);
          }
        }
      } else {
        throw new Error(`load failed: ${res.status}`);
      }
    }
    if (startedAt === generation) deps.setState('synced');
  }

  // One sync at a time; a request while one runs queues exactly one more
  function syncNow(): Promise<void> {
    if (running) {
      again = true;
      return running;
    }
    if (!deps.canSync()) return Promise.resolve();
    const startedAt = generation;
    running = sync(startedAt)
      .catch(error => {
        if (error instanceof Interrupted) return;
        if (startedAt !== generation) return;
        if (!(error instanceof NeedsUpdate)) deps.onError?.(error);
        deps.setState(error instanceof NeedsUpdate ? 'update-app' : 'error');
      })
      .finally(() => {
        running = null;
        if (again) {
          again = false;
          void syncNow();
        }
      });
    return running;
  }

  async function choose(keep: 'phone' | 'cloud'): Promise<void> {
    if (!choosing || !deps.canSync()) return;
    const target = choosing;
    choosing = null;
    settle(keep, target);
    deps.setState(keep === 'cloud' ? 'synced' : 'syncing');
    await syncNow();
  }

  // Signed out: the save stays on this phone, and a sync still in the air can't write to it
  function forget(): Promise<void> {
    generation += 1;
    choosing = null;
    deps.setLink(null);
    deps.setState('off');
    return running ?? Promise.resolve();
  }

  return { syncNow, choose, forget };
}
