import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createApi } from '../server/api.mjs';
import { config, root } from '../server/config.mjs';
import { dailyEdition } from '../server/edition.mjs';
import { createCdn, createShell } from '../server/static.mjs';
import { message, readMessage } from '../shared/protocol.mjs';
import { helloScene } from '../game-cdn/runtimes/ruckus/1.0.0/hello-scene.mjs';

const cdnOrigin = 'http://127.0.0.1:4175';
const shellOrigin = 'http://127.0.0.1:4173';
const apiOrigin = 'http://127.0.0.1:4174';
const playerId = 'test-player';

function harness(options = {}) {
  const api = createApi({ cdnOrigin, allowSelection: true, clock: () => Date.parse('2026-12-05T19:00:00Z'), ...options });
  return async (path, body) => {
    const request = new Request(apiOrigin + '/api' + path, body && {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    const response = await api(request);
    return { status: response.status, data: await response.json() };
  };
}

test('winter, summer, spring-forward, and fall-back editions use Pacific reset times', () => {
  for (const [reset, preceding, current] of [
    ['2026-01-03T10:00:00Z', '2026-01-02', '2026-01-03'],
    ['2026-03-08T10:00:00Z', '2026-03-07', '2026-03-08'],
    ['2026-03-09T09:00:00Z', '2026-03-08', '2026-03-09'],
    ['2026-07-03T09:00:00Z', '2026-07-02', '2026-07-03'],
    ['2026-11-01T10:00:00Z', '2026-10-31', '2026-11-01']
  ]) {
    const instant = Date.parse(reset);
    const before = dailyEdition(instant - 1);
    assert.equal(before.id, preceding);
    assert.equal(before.closesAt, instant);
    const after = dailyEdition(instant);
    assert.equal(after.id, current);
    assert.equal(after.opensAt, instant);
  }
});

test('catalog delivers pinned releases, and selection makes a fresh edition', async () => {
  const request = harness();
  const { data: releases } = await request('/catalog');
  assert.equal(new Set(releases.filter(release => release.art).map(release => release.gameId)).size, 10);
  for (const id of ['blue-room', 'green-room', 'red-room']) {
    assert.ok(releases.some(release => release.gameId === id));
  }
  const cdn = createCdn({ shellOrigin });
  const engine = await cdn(new Request(releases[0].engineUrl, { headers: { 'Accept-Encoding': 'gzip' } }));
  assert.equal(engine.headers.get('content-encoding'), 'gzip');
  assert.match(engine.headers.get('cache-control'), /immutable/);
  assert.ok((await engine.arrayBuffer()).byteLength > 200_000);
  const devCdn = createCdn({ shellOrigin, dev: true });
  assert.equal((await devCdn(new Request(releases[0].entryUrl))).headers.get('cache-control'), 'no-store');
  const document = await cdn(new Request(releases[0].playerUrl));
  assert.match(document.headers.get('content-security-policy'), /connect-src 'self'/);
  assert.match(document.headers.get('content-security-policy'), new RegExp('frame-ancestors ' + shellOrigin));
  for (const release of releases) {
    const entry = await cdn(new Request(release.entryUrl));
    assert.match(await entry.text(), new RegExp(release.releaseId));
  }

  const before = (await request('/today')).data.edition;
  const chosen = await request('/dev/select', { gameId: 'red-room' });
  assert.equal(chosen.status, 201);
  const next = (await request('/today')).data;
  assert.notEqual(next.edition.id, before.id);
  assert.equal(next.edition.release.gameId, 'red-room');
  assert.equal(next.remaining, 3);
  assert.deepEqual(next.leaderboard, []);
  assert.equal((await harness({ allowSelection: false })('/dev/select', { gameId: 'red-room' })).status, 404);
});

test('today is an uncached manifest and a switch exposes a new immutable URL', async () => {
  const api = createApi({ cdnOrigin, allowSelection: true, clock: () => Date.parse('2026-12-05T19:00:00Z') });
  const getToday = () => api(new Request(apiOrigin + '/api/today?playerId=' + playerId));
  const select = releaseId => api(new Request(apiOrigin + '/api/dev/select', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ releaseId })
  }));
  await select('puddle-puck@1.0.0');
  const beforeResponse = await getToday();
  assert.equal(beforeResponse.headers.get('cache-control'), 'no-store');
  const before = (await beforeResponse.json()).edition;
  await select('puddle-puck@2.0.0');
  const after = (await (await getToday()).json()).edition;
  assert.notEqual(after.id, before.id);
  assert.notEqual(after.release.entryUrl, before.release.entryUrl);
  const cdn = createCdn({ shellOrigin });
  for (const edition of [before, after]) {
    const response = await cdn(new Request(edition.release.entryUrl));
    assert.equal(response.status, 200);
    assert.match(response.headers.get('cache-control'), /immutable/);
  }
  const reservation = await api(new Request(apiOrigin + '/api/attempts', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ playerId, editionId: before.id, requestId: 'stale' })
  }));
  assert.equal(reservation.status, 409);
});

test('publishing release metadata and a module changes both origins without a restart', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'ruckus-release-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const request = harness({ gamesDir: dir });
  const cdn = createCdn({ shellOrigin }, dir);
  assert.deepEqual((await request('/catalog')).data, []);
  const releasePath = join(dir, 'gold-room/1.0.0');
  await mkdir(releasePath, { recursive: true });
  for (const name of ['game.mjs', 'release.json']) {
    await writeFile(join(releasePath, name), await readFile(join(root, 'fixtures/gold-room/1.0.0', name)));
  }
  const { data: [release] } = await request('/catalog');
  assert.equal(release.releaseId, 'gold-room@1.0.0');
  assert.equal((await cdn(new Request(release.entryUrl))).status, 200);
  assert.equal((await request('/dev/select', { releaseId: release.releaseId })).data.release.rules.pointsPerHit, 250);
});

test('ranked retries, evidence, best score, aborts, cap, and edition isolation', async () => {
  const request = harness();
  const { data: edition } = await request('/dev/select', { gameId: 'red-room' });
  const reserve = requestId => request('/attempts', { editionId: edition.id, playerId, requestId });
  const today = () => request('/today?playerId=' + playerId);
  assert.equal((await today()).data.remaining, 3);

  const [first, replay] = await Promise.all([reserve('one'), reserve('one')]);
  assert.deepEqual(replay.data, first.data);
  assert.equal(first.data.remaining, 2);
  const complete = (attemptId, score, evidence, owner = playerId) =>
    request(`/attempts/${attemptId}/complete`, { playerId: owner, score, evidence });
  const id = first.data.attemptId;
  assert.equal((await complete(id, 200, [1], 'different-player')).status, 404);
  assert.equal((await complete(id, 400, [1, 2])).status, 422);
  assert.equal((await complete(id, 600, [1, 2, 3, 4, 5, 6])).status, 422);

  const [accepted, duplicate] = await Promise.all([complete(id, 200, [1, 2]), complete(id, 200, [1, 2])]);
  assert.deepEqual(accepted.data, duplicate.data);
  assert.equal(accepted.data.best, 200);
  assert.equal((await complete(id, 100, [1])).status, 409);
  const second = (await reserve('two')).data.attemptId;
  assert.equal((await complete(second, 100, [1])).data.best, 200);
  const third = (await reserve('three')).data.attemptId;
  const abort = () => request(`/attempts/${third}/abort`, { playerId });
  assert.deepEqual((await abort()).data, (await abort()).data);
  assert.equal((await complete(third, 100, [1])).status, 409);
  assert.equal((await reserve('four')).status, 409);
  const closed = (await today()).data;
  assert.equal(closed.remaining, 0);
  assert.deepEqual(closed.attempts, [
    { status: 'completed', score: 200 }, { status: 'completed', score: 100 }, { status: 'aborted', score: null }
  ]);
  assert.deepEqual((await request('/leaderboard?editionId=' + edition.id)).data, [{ playerId, score: 200, displayName: 'Guest' }]);
  await request('/dev/select', { gameId: 'red-room' });
  assert.deepEqual((await today()).data.leaderboard, []);
  assert.equal((await today()).data.remaining, 3);
  assert.equal((await complete(id, 200, [1, 2])).data.best, 200);
});

test('a ranked attempt cannot complete after the edition closes', async () => {
  let time = Date.parse('2026-03-08T09:59:59Z');
  const request = harness({ clock: () => time });
  const { data: { edition } } = await request('/today');
  const { data: { attemptId } } = await request('/attempts', { editionId: edition.id, playerId, requestId: 'last' });
  time += 1000;
  assert.equal((await request(`/attempts/${attemptId}/complete`, { playerId, score: 0, evidence: [] })).status, 409);
  assert.equal((await request('/today')).data.edition.id, '2026-03-08');
});

test('player messages require the iframe sender, origin, channel, version and valid evidence', () => {
  const source = {};
  const event = { source, origin: cdnOrigin, data: message('channel', 'COMPLETE', { score: 100, evidence: [1] }) };
  assert.equal(readMessage(event, source, cdnOrigin, 'channel').payload.score, 100);
  assert.equal(readMessage(event, {}, cdnOrigin, 'channel'), null);
  assert.equal(readMessage(event, source, shellOrigin, 'channel'), null);
  assert.equal(readMessage(event, source, cdnOrigin, 'other'), null);
  assert.equal(readMessage({ ...event, data: { ...event.data, version: 2 } }, source, cdnOrigin, 'channel'), null);
  assert.equal(readMessage({ ...event, data: message('channel', 'COMPLETE', { score: 100, evidence: ['2'] }) }, source, cdnOrigin, 'channel'), null);
  assert.equal(readMessage({ ...event, data: message('channel', 'INIT', { release: {} }) }, source, cdnOrigin, 'channel'), null);
  const exit = { ...event, data: message('channel', 'EXIT_REQUESTED') };
  assert.equal(readMessage(exit, source, cdnOrigin, 'channel').type, 'EXIT_REQUESTED');
  assert.equal(readMessage(exit, source, shellOrigin, 'channel'), null);
  assert.equal(readMessage({ ...exit, data: message('channel', 'EXIT_REQUESTED', { score: 100 }) }, source, cdnOrigin, 'channel'), null);
});

test('scene waits for start, finishes at five or early, and emits completion once', () => {
  const events = [];
  const handlers = new Map();
  const object = {};
  for (const method of ['setOrigin', 'setStrokeStyle', 'setInteractive', 'disableInteractive', 'setText']) {
    object[method] = () => object;
  }
  object.on = (event, callback) => handlers.set(event, callback);
  class Scene {
    cameras = { main: { setBackgroundColor: () => {} } };
    add = { circle: () => object, text: () => object };
    input = { keyboard: { on() {} } };
  }
  const bridge = {
    ready: () => events.push('ready'),
    hit: count => events.push(count),
    complete: (score, evidence) => events.push({ score, evidence })
  };
  const game = () => helloScene({ Scene }, bridge, { pointsPerHit: 150, maxHits: 5 },
    { title: 'Blue Room', background: '#0000ff', targetColor: 0xeeeeee, mark: 'B' });
  const scene = game();
  scene.create();
  handlers.get('pointerdown')();
  assert.deepEqual(events, ['ready']);
  scene.startRun();
  for (let index = 0; index < 7; index++) handlers.get('pointerdown')();
  scene.finishRun();
  assert.deepEqual(events, ['ready', 0, 1, 2, 3, 4, 5, { score: 750, evidence: [1, 2, 3, 4, 5] }]);

  const early = game();
  early.create();
  early.startRun();
  handlers.get('pointerdown')();
  early.finishRun();
  assert.deepEqual(events.at(-1), { score: 150, evidence: [1] });
});

test('checkout ports repeat and explicit forwarding keeps browser origins distinct', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'ruckus-worktree-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  assert.deepEqual(config({}).ports, config({}, join(root, 'server', '..')).ports);
  const worktreePorts = config({}, dir).ports;
  assert.equal(worktreePorts[1] - worktreePorts[0], 1);
  assert.deepEqual(config({}, dir).ports, worktreePorts);
  const forwarded = config({ RUCKUS_BASE_PORT: '44000', RUCKUS_CDN_PORT: '44010',
    RUCKUS_SHELL_ORIGIN: 'https://shell.example.test', RUCKUS_API_ORIGIN: 'https://api.example.test',
    RUCKUS_CDN_ORIGIN: 'https://games.example.test' }, dir);
  assert.deepEqual(forwarded.ports, [44000, 44001, 44010]);
  assert.equal(forwarded.allowSelection, false);
  assert.equal((await (await createShell(forwarded)(new Request('http://test/config.json'))).json()).cdnOrigin,
    'https://games.example.test');
  assert.throws(() => config({ RUCKUS_SHELL_PORT: '8000', RUCKUS_API_PORT: '8000' }), /distinct ports/);
  assert.throws(() => config({ RUCKUS_SHELL_ORIGIN: 'https://shell.example.test' }), /same scheme/);
});


test('the shell can fetch its own boot configuration and the distinct API', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'ruckus-shell-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(join(dir, 'index.html'), '<!doctype html><title>Ruckus</title>');
  const shell = createShell({ apiOrigin, cdnOrigin, allowSelection: true }, dir);
  const response = await shell(new Request(shellOrigin));
  const policy = response.headers.get('content-security-policy');
  const directive = policy.split(';').map(item => item.trim()).find(item => item.startsWith('connect-src '));
  assert.deepEqual(directive.split(' ').slice(1), ["'self'", apiOrigin]);
  const bootstrap = await shell(new Request(shellOrigin + '/config.json'));
  assert.equal(bootstrap.status, 200);
  assert.equal((await bootstrap.json()).apiOrigin, apiOrigin);
});

test('browser trace batches are opt-in, bounded and accepted only from the shell', async () => {
  const lines = [];
  const settings = { shellOrigin, apiOrigin, cdnOrigin, allowSelection: true };
  const inactive = createShell(settings);
  const active = createShell({ ...settings, logEvents: true }, undefined, line => lines.push(JSON.parse(line)));
  const traceId = '2aff7765-e790-4a8c-bd5c-39a39d06c6d4';
  const events = ['Player → READY', '↳ 201 POST /api/attempts'];
  function request(origin, body = { traceId, events }) {
    return new Request(shellOrigin + '/__lab/trace', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
  }
  assert.equal((await inactive(request(shellOrigin))).status, 404);
  assert.equal((await active(request(cdnOrigin))).status, 403);
  assert.equal((await active(request(shellOrigin, { traceId, events: Array(9).fill('event') }))).status, 400);
  assert.deepEqual(lines, []);
  assert.equal((await active(request(shellOrigin))).status, 204);
  assert.deepEqual(lines.map(({ source, traceId, events }) => ({ source, traceId, events })), [
    { source: 'arcade', traceId, events }
  ]);
});

test('seeded server uses normal reads and ranked writes without affecting the live instance', async () => {
  const clock = () => Date.parse('2026-03-10T18:00:00Z');
  const live = harness({ clock });
  const seeded = harness({ clock, dataset: 'sample' });
  const today = '/today?playerId=' + playerId;
  const archive = '/archive?playerId=' + playerId;
  const baseline = (await live(today)).data;
  const sample = (await seeded(today)).data;
  assert.deepEqual(sample.edition, baseline.edition);
  assert.deepEqual(Object.keys(sample).sort(), Object.keys(baseline).sort());
  assert.deepEqual((await seeded(today)).data, sample);
  assert.equal(sample.remaining, 3);
  assert.equal(sample.best, null);
  assert.deepEqual(sample.attempts, []);
  assert.ok(sample.leaderboard.some(row => row.displayName === 'Snack Wizard'));
  assert.deepEqual((await seeded('/leaderboard?editionId=' + sample.edition.id)).data, sample.leaderboard);
  assert.equal((await seeded('/sample')).status, 404);

  const history = (await seeded(archive)).data;
  const liveHistory = (await live(archive)).data;
  assert.equal(history.length, 10);
  assert.deepEqual(history.map(day => day.id), liveHistory.map(day => day.id));
  assert.equal(new Set(history.map(day => day.gameId)).size, 10);
  assert.equal(history.filter(day => day.best === null).length, 3);
  assert.ok(history.some(day => day.best === 0));
  assert.ok(liveHistory.every(day => day.best === null));
  let closesAt = sample.edition.opensAt;
  for (const day of history) {
    assert.equal(day.closesAt, closesAt);
    closesAt = day.opensAt;
    assert.ok(day.release.art.mark);
    const scene = await import(new URL('../game-cdn' + new URL(day.release.entryUrl).pathname, import.meta.url));
    assert.equal(scene.releaseId, day.release.releaseId);
    assert.equal(typeof scene.createScene, 'function');
    if (day.best !== null && day.release.rules.kind === 'tap') assert.equal(day.best % day.release.rules.pointsPerHit, 0);
  }

  const reserve = requestId => seeded('/attempts', { playerId, editionId: sample.edition.id, requestId });
  const pointsPerHit = sample.edition.release.rules.pointsPerHit;
  const scores = [];
  for (const [index, hits] of [2, 5, 4].entries()) {
    const attempt = await reserve(`run-${index + 1}`);
    assert.equal(attempt.status, 201);
    assert.equal(attempt.data.remaining, 2 - index);
    const score = pointsPerHit * hits;
    scores.push({ status: 'completed', score });
    const evidence = Array.from({ length: hits }, (_, hit) => hit + 1);
    const result = await seeded(`/attempts/${attempt.data.attemptId}/complete`, { playerId, score, evidence });
    assert.equal(result.status, 200);
    assert.deepEqual(result.data.attempts, scores);
    assert.ok(result.data.leaderboard.some(row => row.displayName === 'Snack Wizard'));
  }
  const afterReload = (await seeded(today)).data;
  assert.deepEqual(afterReload.attempts, scores);
  assert.equal(afterReload.best, 5 * pointsPerHit);
  assert.equal(afterReload.remaining, 0);
  assert.equal((await reserve('over-cap')).status, 409);
  assert.deepEqual((await live(today)).data, baseline);
});

test('the server dataset is opt-in and never included in shell configuration', async () => {
  assert.equal(config({}).dataset, 'live');
  const settings = config({ RUCKUS_DATASET: 'sample' });
  assert.equal(settings.dataset, 'sample');
  assert.throws(() => config({ RUCKUS_DATASET: 'other' }), /RUCKUS_DATASET/);
  const response = await createShell(settings)(new Request(settings.shellOrigin + '/config.json'));
  assert.equal(Object.hasOwn(await response.json(), 'dataset'), false);
});


test('Puddle Puck pins the new release and scores only a complete six-shot replay', async () => {
  const clock = () => Date.parse('2026-12-14T20:00:00Z');
  const request = harness({ clock, dataset: 'sample' });
  const { data: today } = await request('/today?playerId=' + playerId);
  assert.equal(today.edition.release.releaseId, 'puddle-puck@2.0.0');
  assert.deepEqual(today.edition.release.rules, { kind: 'puck-lanes', shots: 6 });
  assert.equal(today.edition.release.runtimeVersion, null);
  assert.ok(today.leaderboard.every(row => row.score >= 0 && row.score <= 1080 && Number.isInteger(row.score)));
  const cdn = createCdn({ shellOrigin });
  const path = new URL('./assets/rules.mjs', today.edition.release.entryUrl);
  const asset = await cdn(new Request(path));
  assert.equal(asset.status, 200);
  assert.match(await asset.text(), /export function replayPuck/);

  const { data: { attemptId } } = await request('/attempts', {
    editionId: today.edition.id, playerId, requestId: 'puck-round'
  });
  const complete = (score, evidence) => request(`/attempts/${attemptId}/complete`, { playerId, score, evidence });
  const lanes = [0, 1, 2, 2, 0, 1];
  assert.equal((await complete(480, lanes.slice(0, 5))).status, 422);
  assert.equal((await complete(480, [...lanes.slice(0, 5), 3])).status, 422);
  assert.equal((await complete(600, lanes)).status, 422);
  const accepted = await complete(480, lanes);
  assert.equal(accepted.status, 200);
  assert.deepEqual(accepted.data.attempts, [{ status: 'completed', score: 480 }]);
  assert.deepEqual(await complete(480, lanes), accepted);

  const { data: original } = await request('/dev/select', { releaseId: 'puddle-puck@1.0.0' });
  assert.equal(original.release.rules.kind, 'tap');
});
