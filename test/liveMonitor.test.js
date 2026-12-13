import assert from 'node:assert/strict';
import test from 'node:test';
import { createLiveMonitor } from '../src/composables/useWebSocket.js';
import { liveTimeoutMinutes } from '../src/composables/useConfig.js';

const list = { base: { index: 0, origin: 'https://app.example', isSameOrigin: true },
  subscribeParam: 'all', scope: 'all', ids: ['a', 'b'] };
const detail = { ...list, subscribeParam: 'b', scope: 'single', ids: ['b'] };

function setup(t, minutes = 10) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  const sockets = [];
  class Socket {
    static CONNECTING = 0;
    static OPEN = 1;
    readyState = 0;
    sent = [];
    constructor(url) {
      this.url = url;
      sockets.push(this);
    }
    open() { this.readyState = 1; this.onopen(); }
    send(message) { this.sent.push(JSON.parse(message)); }
    close() { this.readyState = 3; this.onclose?.(); }
  }

  const original = globalThis.WebSocket;
  globalThis.WebSocket = Socket;
  const doc = new EventTarget();
  globalThis.document = doc;
  function visibility(state) {
    doc.visibilityState = state;
    doc.dispatchEvent(new Event('visibilitychange'));
  }
  visibility('visible');

  const monitor = createLiveMonitor(() => minutes);
  const view = {
    onVisibilityResume: t.mock.fn(async () => [list]),
    onBatchFlush: t.mock.fn(),
  };
  t.after(() => {
    monitor.disconnect();
    globalThis.WebSocket = original;
    delete globalThis.document;
  });
  return { monitor, view, visibility, sockets, tick: ms => t.mock.timers.tick(ms) };
}

test('older backends default to 10 minutes, explicit zero and site limits are preserved', () => {
  for (const missing of [undefined, null, '', '  ', -1, 'invalid', Infinity]) {
    assert.equal(liveTimeoutMinutes(missing), 10);
  }
  assert.equal(liveTimeoutMinutes(0), 0);
  assert.equal(liveTimeoutMinutes('0'), 0);
  assert.equal(liveTimeoutMinutes('15'), 15);
});

test('a single 10-minute session spans routes, stops on timeout and resumes only on request', t => {
  const { monitor, view, sockets, tick, visibility } = setup(t);
  monitor.connect(view, [list]);
  sockets[0].open();
  assert.deepEqual(sockets[0].sent, [{ type: 'subscribe', scope: 'all', ids: ['a', 'b'] }]);
  tick(6 * 60000);
  const other = { ...view, onVisibilityResume: t.mock.fn(async () => [detail]) };
  monitor.connect(other, [detail]);
  monitor.disconnect(view);
  assert.equal(sockets[0].readyState, 3);
  assert.match(sockets[1].url, /subscribe=b$/);
  sockets[1].open();
  assert.deepEqual(sockets[1].sent, []);
  tick(4 * 60000 - 1);
  assert.equal(monitor.connectionState.value, 'live');
  tick(1);
  assert.equal(monitor.timeoutPrompt.value, true);
  assert.equal(monitor.timeoutMinutesValue.value, 10);
  assert.equal(sockets[1].readyState, 3);
  monitor.stayPaused();
  visibility('hidden');
  visibility('visible');
  tick(3000);
  monitor.connect(view, [list]);
  assert.equal(monitor.connectionState.value, 'paused');
  assert.equal(sockets.length, 2);
  assert.equal(other.onVisibilityResume.mock.callCount(), 0);
  monitor.resume();
  monitor.resume();
  assert.equal(sockets.length, 3);
  assert.equal(view.onVisibilityResume.mock.callCount(), 0);
  tick(60000);
  assert.equal(monitor.timeoutPrompt.value, false);
});

test('rapid tab changes perform one snapshot before reconnecting and preserve remaining time', async t => {
  const { monitor, view, sockets, tick, visibility } = setup(t, 1);
  monitor.connect(view, [list]);
  sockets[0].open();
  tick(40000);
  visibility('hidden');
  assert.equal(sockets[0].readyState, 3);
  tick(600000);
  visibility('visible');
  tick(100);
  visibility('hidden');
  tick(400);
  assert.equal(view.onVisibilityResume.mock.callCount(), 0);
  visibility('visible');
  visibility('visible');
  tick(500);
  assert.equal(sockets.length, 1);
  await Promise.resolve();
  assert.equal(sockets.length, 2);
  assert.equal(view.onVisibilityResume.mock.callCount(), 1);
  tick(20000);
  assert.equal(monitor.timeoutPrompt.value, true);
});

test('a stale snapshot cannot reopen sockets after navigation or hiding', async t => {
  const { monitor, view, visibility, sockets, tick } = setup(t);
  const { promise, resolve } = Promise.withResolvers();
  view.onVisibilityResume = t.mock.fn(() => promise);
  monitor.connect(view, [list]);
  visibility('hidden');
  visibility('visible');
  tick(500);
  const [signal] = view.onVisibilityResume.mock.calls[0].arguments;
  assert.equal(signal.aborted, false);
  monitor.connect({ ...view }, [detail]);
  assert.equal(signal.aborted, true);
  resolve([list]);
  await promise;
  assert.equal(sockets.length, 2);
  assert.match(sockets[1].url, /subscribe=b$/);
});

test('zero means unlimited and a manual pause prevents all background activity', async t => {
  const { monitor, view, visibility, sockets, tick } = setup(t, 0);
  monitor.connect(view, [list]);
  sockets[0].open();
  tick(24 * 3600000);
  assert.equal(monitor.connectionState.value, 'live');
  monitor.toggle();
  assert.equal(sockets[0].readyState, 3);
  assert.equal(monitor.timeoutPrompt.value, false);
  monitor.toggle();
  assert.equal(view.onVisibilityResume.mock.callCount(), 0);
  monitor.toggle();
  visibility('hidden');
  visibility('visible');
  tick(10000);
  assert.equal(sockets.length, 2);
  assert.equal(view.onVisibilityResume.mock.callCount(), 0);
  monitor.toggle();
  await Promise.resolve();
  assert.equal(view.onVisibilityResume.mock.callCount(), 1);
  assert.equal(sockets.length, 3);
});

test('a server accepting then immediately closing connections cannot cause endless retries', t => {
  const { monitor, view, sockets, tick } = setup(t, 0);
  monitor.connect(view, [list]);
  for (let i = 0; i < 6; i++) {
    sockets[i].open();
    sockets[i].close();
    tick(1999);
    assert.equal(sockets.length, i + 1);
    tick(31000);
  }
  assert.equal(sockets.length, 6);
  assert.equal(monitor.connectionState.value, 'disconnected');
  monitor.toggle();
  assert.equal(sockets.length, 7);
  sockets[6].close();
  monitor.disconnect(view);
  tick(60000);
  assert.equal(sockets.length, 7);
});

test('each site subscribes to its own IDs, batching incremental data once a second', t => {
  const { monitor, view, sockets, tick } = setup(t);
  const second = { ...list, base: { ...list.base, index: 1, origin: 'https://second.example' }, ids: ['c'] };
  monitor.connect(view, [list, second]);
  for (const socket of sockets) socket.open();
  assert.deepEqual(sockets.map(socket => socket.sent[0].ids), [['a', 'b'], ['c']]);
  for (const data of [{ cpu: 1, disk: 7 }, { cpu: 2 }]) {
    sockets[1].onmessage({ data: JSON.stringify({ type: 'batchUpdate', updates: [{ id: 'c', samples: [{ data }] }] }) });
  }
  tick(999);
  assert.equal(view.onBatchFlush.mock.callCount(), 0);
  tick(1);
  assert.equal(view.onBatchFlush.mock.callCount(), 1);
  const [batch] = view.onBatchFlush.mock.calls[0].arguments;
  assert.equal(batch[0].baseIndex, 1);
  assert.equal(batch[0].samples.length, 2);
});
