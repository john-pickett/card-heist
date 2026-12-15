import { CloudLink, SaveChoice, SaveData, SyncState } from '../../types/cloud';
import { HeistRecord } from '../../types/history';
import { createCloudSync, SyncDeps } from '../cloudSync';

const heist = (id: string) => ({ id, date: `2026-12-${id.padStart(2, '0')}` }) as HeistRecord;

function blank(): SaveData {
  return {
    history: { records: [], lifetimeGold: 0, spentGold: 0, unlockedPremiumTiers: [] },
    inventory: { items: [] },
    crew: { unlockedIds: [], consecutiveHeists: {}, restHeistsRemaining: {}, lastHeistCrew: [], introsSeen: [] },
    notoriety: {
      xp: 0, rewardedLevel: 1, backfilled: true, ladderReworked: true, returningPlayer: false,
      callingCardSeen: false, lastPageSeen: false, locationIntrosSeen: [],
    },
    obols: { balance: 0, earnedTotal: 0, purchasedTotal: 0, spentTotal: 0, transactions: {} },
    hideout: { roomTiers: {}, ownedGear: [], lastDrop: null, trophies: [], cardBacks: [], cardBack: 'classic' },
    tip: { tip: null, upcoming: null, heistsSinceTip: 0 },
    mint: { job: null, rerolls: 0, rerollGold: 0, fixerCalled: false, scouted: false },
    story: { blackMarketIntroSeen: false, hideoutIntroSeen: false, crewLetterSeen: false, hideoutLetterSeen: false },
  };
}

type Row = { data: any; version: number } | null;

class Server {
  row: Row = null;
  puts = 0;
  // Runs once, around the next PUT
  nextPut: 'lose-reply' | 'offline' | null = null;
  beforeReply: (() => void) | null = null;

  request: SyncDeps['request'] = async (_token, init) => {
    const reply = this.answer(init);
    this.beforeReply?.();
    this.beforeReply = null;
    if (init.method === 'PUT') {
      const fault = this.nextPut;
      this.nextPut = null;
      if (fault) throw new Error('offline');
    }
    return JSON.parse(JSON.stringify(reply));
  };

  private answer(init: Parameters<SyncDeps['request']>[1]) {
    if (init.method === 'GET') return this.row ? { status: 200, body: this.row } : { status: 404, body: {} };
    this.puts += 1;
    if (this.nextPut === 'offline') return { status: 0, body: null };
    const { data, base_version } = JSON.parse(JSON.stringify(init.body));
    if (base_version !== (this.row?.version ?? 0)) return { status: 409, body: { current: this.row } };
    this.row = { data, version: base_version + 1 };
    return { status: 200, body: this.row };
  }
}

let clock = 1000;
let ids = 0;

function phone(server: Server, userId = 'ana') {
  const p = {
    data: blank(),
    savedAt: 0,
    link: null as CloudLink | null,
    state: 'off' as SyncState,
    choice: null as SaveChoice | null,
    signedIn: true,
    onHome: true,
    play(id: string, gold: number) {
      p.data = {
        ...p.data,
        history: { ...p.data.history, records: [...p.data.history.records, heist(id)], lifetimeGold: p.data.history.lifetimeGold + gold },
        notoriety: { ...p.data.notoriety, xp: p.data.notoriety.xp + 100 },
      };
      p.savedAt = ++clock;
    },
    spend(gold: number) {
      p.data = { ...p.data, history: { ...p.data.history, spentGold: p.data.history.spentGold + gold } };
      p.savedAt = ++clock;
    },
    gold: () => p.data.history.lifetimeGold - p.data.history.spentGold,
    heists: () => p.data.history.records.map(r => r.id),
  };
  const sync = createCloudSync({
    session: async () => (p.signedIn ? { token: 't', userId } : null),
    request: server.request,
    read: () => ({ savedAt: p.savedAt, data: p.data }),
    apply: (data, savedAt) => {
      p.data = data;
      p.savedAt = savedAt;
    },
    link: () => p.link,
    setLink: link => {
      p.link = link;
    },
    setState: (state, choice = null) => {
      p.state = state;
      p.choice = choice;
    },
    canSync: () => p.onHome,
    newId: () => `w${++ids}`,
  });
  return Object.assign(p, sync);
}

describe('cloud sync', () => {
  test('the first sign-in uploads the save, and a fresh phone gets it back', async () => {
    const server = new Server();
    const a = phone(server);
    a.play('1', 500);
    await a.syncNow();
    expect(a.state).toBe('synced');
    const b = phone(server);
    await b.syncNow();
    expect(b.state).toBe('synced');
    expect(b.gold()).toBe(500);
    expect(b.heists()).toEqual(['1']);
    expect(server.puts).toBe(1);
  });

  test('a save from before this version, never touched since, still uploads', async () => {
    const server = new Server();
    const a = phone(server);
    a.data.history.records = [heist('1')];
    a.savedAt = 0;
    await a.syncNow();
    expect(server.row?.data.data.history.records).toHaveLength(1);
  });

  test('nothing is sent when nothing changed', async () => {
    const server = new Server();
    const a = phone(server);
    a.play('1', 500);
    await a.syncNow();
    await a.syncNow();
    expect(server.puts).toBe(1);
  });

  test('an unchanged phone takes the newer save', async () => {
    const server = new Server();
    const a = phone(server);
    const b = phone(server);
    a.play('1', 500);
    await a.syncNow();
    await b.syncNow();
    b.play('2', 300);
    b.spend(700);
    await b.syncNow();
    await a.syncNow();
    expect(a.gold()).toBe(100);
    expect(a.heists()).toEqual(['1', '2']);
  });

  test('two phones that both played are combined, and both end up the same', async () => {
    const server = new Server();
    const a = phone(server);
    const b = phone(server);
    a.play('1', 1000);
    await a.syncNow();
    await b.syncNow();
    a.play('2', 200);
    b.play('3', 300);
    b.spend(400);
    await a.syncNow();
    await b.syncNow();
    await a.syncNow();
    expect(a.gold()).toBe(1100);
    expect(b.gold()).toBe(1100);
    expect(a.heists()).toEqual(['1', '2', '3']);
    expect(a.state).toBe('synced');
  });

  test('a write whose reply was lost is not counted twice', async () => {
    const server = new Server();
    const a = phone(server);
    a.play('1', 1000);
    await a.syncNow();
    a.play('2', 200);
    server.nextPut = 'lose-reply';
    await a.syncNow();
    expect(a.state).toBe('error');
    a.play('3', 50);
    await a.syncNow();
    expect(a.gold()).toBe(1250);
    expect(server.row?.data.data.history.lifetimeGold).toBe(1250);
  });

  test('nor when another phone has since played on from it', async () => {
    const server = new Server();
    const a = phone(server);
    const b = phone(server);
    a.play('1', 1000);
    await a.syncNow();
    a.play('2', 200);
    server.nextPut = 'lose-reply';
    await a.syncNow();
    await b.syncNow();
    b.play('3', 30);
    await b.syncNow();
    a.play('4', 4);
    await a.syncNow();
    expect(a.gold()).toBe(1234);
    expect(a.heists()).toEqual(['1', '2', '3', '4']);
  });

  test('a write that never arrived is simply sent again', async () => {
    const server = new Server();
    const a = phone(server);
    a.play('1', 1000);
    server.nextPut = 'offline';
    await a.syncNow();
    expect(a.state).toBe('error');
    await a.syncNow();
    expect(a.state).toBe('synced');
    expect(server.row?.data.data.history.lifetimeGold).toBe(1000);
  });

  test('two separate games wait for the player to pick', async () => {
    const server = new Server();
    const a = phone(server);
    a.play('1', 1000);
    await a.syncNow();
    const b = phone(server);
    b.play('2', 5);
    await b.syncNow();
    await b.syncNow();
    expect(b.state).toBe('choose');
    expect(b.choice).toMatchObject({ phone: { gold: 5, heists: 1 }, cloud: { gold: 1000, heists: 1 } });
    expect(b.gold()).toBe(5);
    expect(server.puts).toBe(1);
    await b.choose('cloud');
    expect(b.gold()).toBe(1000);
    expect(b.state).toBe('synced');
  });

  test('Obols bought on the save that goes move to the one that stays, and reach the cloud', async () => {
    const server = new Server();
    const a = phone(server);
    a.play('1', 1000);
    await a.syncNow();
    const b = phone(server);
    b.play('2', 5);
    b.data = { ...b.data, obols: { balance: 10, earnedTotal: 0, purchasedTotal: 10, spentTotal: 0, transactions: { tx1: 10 } } };
    await b.syncNow();
    await b.choose('cloud');
    expect(b.gold()).toBe(1000);
    expect(b.data.obols.balance).toBe(10);
    expect(server.row?.data.data.obols.transactions).toEqual({ tx1: 10 });
    await a.syncNow();
    expect(a.data.obols.balance).toBe(10);
  });

  test("picking this phone replaces the account's save", async () => {
    const server = new Server();
    const a = phone(server);
    a.play('1', 1000);
    await a.syncNow();
    const b = phone(server);
    b.play('2', 5);
    await b.syncNow();
    await b.choose('phone');
    expect(server.row?.data.data.history.lifetimeGold).toBe(5);
    expect(b.state).toBe('synced');
  });

  test('signing back in on the same phone never asks', async () => {
    const server = new Server();
    const a = phone(server);
    a.play('1', 1000);
    await a.syncNow();
    a.forget();
    a.play('2', 200);
    await a.syncNow();
    expect(a.state).toBe('synced');
    expect(a.gold()).toBe(1200);
    expect(server.row?.data.data.history.records).toHaveLength(2);
  });

  test('a heist that starts while the save is loading is left alone', async () => {
    const server = new Server();
    const a = phone(server);
    const b = phone(server);
    a.play('1', 1000);
    await a.syncNow();
    await b.syncNow();
    b.play('2', 300);
    await b.syncNow();
    server.beforeReply = () => {
      a.onHome = false;
    };
    await a.syncNow();
    expect(a.gold()).toBe(1000);
    a.onHome = true;
    await a.syncNow();
    expect(a.gold()).toBe(1300);
  });

  test('signing out mid-sync leaves no link behind', async () => {
    const server = new Server();
    const a = phone(server);
    a.play('1', 1000);
    server.beforeReply = () => {
      a.signedIn = false;
      void a.forget();
    };
    await a.syncNow();
    expect(a.link).toBeNull();
    expect(a.state).toBe('off');
  });

  test('a save from a newer app is never overwritten', async () => {
    const server = new Server();
    const a = phone(server);
    a.play('1', 1000);
    await a.syncNow();
    server.row = { data: { ...server.row!.data, schema: 99 }, version: 2 };
    a.play('2', 1);
    await a.syncNow();
    expect(a.state).toBe('update-app');
    expect(server.row?.version).toBe(2);
  });
});
