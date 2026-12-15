import assert from 'node:assert/strict';

import { BATCH_SIZE, createEventQueue, MAX_QUEUED, SESSION_GAP_MS, uuid, type Batch } from '../eventQueue';

const MINUTE = 60_000;

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

function setup(disk: { value: string | null } = { value: null }, existing = false) {
  const world = { status: 200, offline: false, at: Date.parse('2026-12-15T12:00:00Z'), batches: [] as Batch[] };
  const open = () =>
    createEventQueue({
      load: () => disk.value,
      save: (v) => {
        disk.value = v;
      },
      existingPlayer: () => existing,
      now: () => world.at,
      send: async (batch) => {
        world.batches.push(JSON.parse(JSON.stringify(batch)));
        if (world.offline) throw new Error('offline');
        return world.status;
      },
    });
  const sent = () => world.batches.flatMap((b) => b.events);
  const queued = () => JSON.parse(disk.value!).queue as Batch['events'];
  return { world, disk, open, sent, queued };
}

test('ids are valid, distinct v4 UUIDs', () => {
  const ids = Array.from({ length: 1000 }, uuid);
  assert.equal(new Set(ids).size, 1000);
  for (const id of ids) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test('events wait for a batch, then leave the queue once sent', async () => {
  const { world, open, sent, queued } = setup();
  const q = open();
  q.track('level_started', { props: { level: 1 } });
  assert.equal(world.batches.length, 0);
  assert.equal(queued().length, 2);
  jest.advanceTimersByTime(30_000);
  await q.flush();
  assert.deepEqual(sent().map((e) => e.name), ['session_started', 'level_started']);
  assert.deepEqual(sent()[1].props, { level: 1 });
  assert.equal(queued().length, 0);
});

test('offline events survive a restart and keep their ids, times and install id', async () => {
  const { world, open, queued } = setup();
  world.offline = true;
  const first = open();
  first.track('level_finished');
  await first.flush();
  const before = queued();
  assert.equal(before.length, 2);

  world.offline = false;
  world.at += 3 * 60 * MINUTE;
  const second = open();
  second.resume();
  await second.flush();
  const [failed, delivered] = world.batches;
  assert.deepEqual(delivered.events.slice(0, 2), before);
  assert.equal(delivered.visitor_id, failed.visitor_id);
  assert.equal(Date.parse(delivered.sent_at) - Date.parse(before[0].occurred_at), 3 * 60 * MINUTE);
  assert.equal(queued().length, 0);
});

test('a server error is retried after a minute, not on every event', async () => {
  const { world, open, queued } = setup();
  world.status = 500;
  const q = open();
  q.track('a');
  await q.flush();
  for (let i = 0; i < 30; i += 1) q.track('b');
  assert.equal(world.batches.length, 1);
  world.status = 200;
  world.at += MINUTE;
  jest.advanceTimersByTime(MINUTE);
  await q.flush();
  assert.equal(world.batches.length, 2);
  assert.equal(queued().length, 0);
});

test('a batch the server can never accept is dropped, a wrong key is not', async () => {
  const { world, open, queued } = setup();
  const q = open();
  world.status = 401;
  q.track('a');
  await q.flush();
  assert.equal(queued().length, 2);
  world.status = 400;
  await q.flush();
  assert.equal(queued().length, 0);
});

test('events tracked while a batch is being sent are kept', async () => {
  const { open, sent, queued } = setup();
  const q = open();
  q.track('a');
  const sending = q.flush();
  q.track('b');
  await sending;
  await q.flush();
  assert.deepEqual(sent().map((e) => e.name), ['session_started', 'a', 'b']);
  assert.equal(queued().length, 0);
});

test('a long offline stretch keeps the newest events and sends them in batches', async () => {
  const { world, open, sent, queued } = setup();
  world.offline = true;
  const q = open();
  for (let i = 0; i < MAX_QUEUED + 20; i += 1) q.track('e', { props: { i } });
  await q.flush();
  assert.equal(queued().length, MAX_QUEUED);
  world.offline = false;
  world.batches = [];
  await q.flush();
  assert.equal(world.batches.length, MAX_QUEUED / BATCH_SIZE);
  assert.deepEqual([sent()[0].props?.i, sent().at(-1)?.props?.i], [20, MAX_QUEUED + 19]);
});

test('a session lasts until 30 idle minutes, across restarts', async () => {
  const { world, open, queued } = setup(undefined, true);
  world.offline = true;
  const q = open();
  q.track('a');
  world.at += SESSION_GAP_MS;
  open().resume();
  assert.equal(queued().filter((e) => e.name === 'session_started').length, 1);
  world.at += SESSION_GAP_MS + 1;
  open().resume();
  const starts = queued().filter((e) => e.name === 'session_started');
  assert.deepEqual(starts.map((e) => e.props), [{ first: true, existing_player: true }, { first: false }]);
  assert.notEqual(starts[0].session_id, starts[1].session_id);
});

test('unreadable or unwritable storage does not throw', async () => {
  const { open, sent } = setup({ value: '{oops' });
  const q = open();
  q.track('a');
  await q.flush();
  assert.equal(sent().length, 2);
  const broken = createEventQueue({
    load: () => {
      throw new Error('no disk');
    },
    save: () => {
      throw new Error('no disk');
    },
    existingPlayer: () => false,
    send: async () => 200,
  });
  broken.track('a');
  await broken.flush();
});
