import assert from 'node:assert/strict';
import { setTimeout as pause } from 'node:timers/promises';
import test from 'node:test';
import { createApi } from '../server/api.mjs';
import { createCdn } from '../server/static.mjs';
import { message } from '../shared/protocol.mjs';
import { launchPlayer } from '../shell/player.ts';

const shellOrigin = 'http://127.0.0.1:4173';
const apiOrigin = 'http://127.0.0.1:4174';
const cdnOrigin = 'http://127.0.0.1:4175';
const playerId = 'browser-check';

async function eventually(check) {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (check()) return;
    await pause(5);
  }
  assert.ok(check(), 'Player did not reach the expected state.');
}

async function fixture(t, { failDownload = false } = {}) {
  const trace = [];
  const calls = [];
  const sent = [];
  const statuses = [];
  const results = [];
  const alerts = [];
  const apiHandler = createApi({ cdnOrigin, allowSelection: true });
  const listeners = new Map();
  const timers = new Map();
  let timerId = 0;
  let removed = false;
  const iframe = {
    contentWindow: { postMessage(data, target) { assert.equal(target, cdnOrigin); sent.push(data); } },
    setAttribute() {},
    remove() { removed = true; }
  };
  const globals = {
    location: { origin: shellOrigin },
    document: { createElement() { return iframe; } },
    window: {
      addEventListener(type, callback) { listeners.set(type, callback); },
      removeEventListener(type) { listeners.delete(type); },
      setTimeout(callback) { timers.set(++timerId, callback); return timerId; },
      clearTimeout(id) { timers.delete(id); }
    }
  };
  for (const [key, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }

  async function api(path, body) {
    calls.push({ path, body });
    const response = await apiHandler(new Request(apiOrigin + path, body && {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    }));
    const data = await response.json();
    assert.ok(response.ok, data.error);
    return data;
  }
  const edition = await api('/api/dev/select', { releaseId: 'red-room@1.0.0', failDownload });
  const session = launchPlayer({
    host: { replaceChildren(child) { assert.equal(child, iframe); } }, cdnOrigin, edition, playerId, api,
    trace: line => trace.push(line),
    callbacks: { status: value => statuses.push(value), stats() {},
      score: value => results.push(value), closed: error => alerts.push(error) }
  });

  const channel = new URL(iframe.src).hash.slice(1);
  return {
    trace, calls, sent, statuses, results, alerts, edition, session,
    send(type, payload, origin = cdnOrigin) {
      listeners.get('message')?.({ source: iframe.contentWindow, origin, data: message(channel, type, payload) });
    },
    getToday: () => api('/api/today?playerId=' + playerId),
    removed: () => removed && !listeners.has('message') && timers.size === 0
  };
}

test('the shell waits for the real ranked reservation before START and accepts one result', async t => {
  const lab = await fixture(t);
  lab.send('READY', undefined, shellOrigin);
  lab.send('PLAYER_READY');
  assert.equal(lab.sent[0].type, 'INIT');
  assert.deepEqual(Object.keys(lab.sent[0].payload).sort(), ['edition', 'release']);
  assert.equal((await lab.getToday()).remaining, 3);

  lab.send('READY');
  lab.send('READY');
  await eventually(() => lab.sent.some(message => message.type === 'START'));
  assert.equal(lab.calls.filter(call => call.path === '/api/attempts').length, 1);
  assert.equal((await lab.getToday()).remaining, 2);

  lab.send('COMPLETE', { score: 200, evidence: [1, 2] });
  lab.send('COMPLETE', { score: 200, evidence: [1, 2] });
  await eventually(() => lab.sent.some(message => message.type === 'DISPOSE'));
  assert.deepEqual(lab.results, [200]);
  assert.equal(lab.calls.filter(call => call.path.endsWith('/complete')).length, 1);
  assert.equal((await lab.getToday()).leaderboard[0].score, 200);
  lab.send('DISPOSED');
  assert.ok(lab.removed());
});

test('a missing scene consumes no attempt and the player closes with an error', async t => {
  const lab = await fixture(t, { failDownload: true });
  lab.send('PLAYER_READY');
  const cdn = createCdn({ shellOrigin });
  const scene = await cdn(new Request(lab.sent[0].payload.release.entryUrl));
  assert.equal(scene.status, 404);
  lab.send('ERROR', 'The selected scene did not load.');
  assert.equal(lab.sent.at(-1).type, 'DISPOSE');
  lab.send('DISPOSED');
  assert.ok(lab.removed());
  assert.deepEqual(lab.alerts, ['The selected scene did not load.']);
  assert.deepEqual((await lab.getToday()).attempts, []);
  assert.equal((await lab.getToday()).remaining, 3);
  assert.ok(!lab.calls.some(call => call.path === '/api/attempts'));
});

test('Back after START aborts the reserved slot without creating a score', async t => {
  const lab = await fixture(t);
  lab.send('PLAYER_READY');
  lab.send('READY');
  await eventually(() => lab.sent.some(message => message.type === 'START'));
  lab.session.exit();
  await eventually(() => lab.sent.some(message => message.type === 'DISPOSE'));
  lab.send('DISPOSED');
  assert.ok(lab.removed());
  const state = await lab.getToday();
  assert.equal(state.remaining, 2);
  assert.deepEqual(state.attempts, [{ status: 'aborted', score: null }]);
  assert.deepEqual(state.leaderboard, []);
});
