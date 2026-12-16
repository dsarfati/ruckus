import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { config } from '../server/config.mjs';
import { exampleEvidence, scoreEvidence } from '../server/scoring.mjs';

const { apiOrigin, cdnOrigin, shellOrigin } = config();
const playerId = 'smoke-' + randomUUID();

async function api(path, body, status = 200) {
  const response = await fetch(apiOrigin + '/api' + path, {
    signal: AbortSignal.timeout(4000),
    headers: { Origin: shellOrigin, ...(body && { 'Content-Type': 'application/json' }) },
    ...(body && { method: 'POST', body: JSON.stringify(body) })
  });
  assert.equal(response.headers.get('access-control-allow-origin'), shellOrigin);
  assert.equal(response.status, status, path);
  return response.json();
}

const shell = await fetch(shellOrigin + '/config.json', { signal: AbortSignal.timeout(4000) });
assert.ok(shell.ok);
const runtime = await shell.json();
assert.equal(runtime.apiOrigin, apiOrigin);
assert.equal(runtime.cdnOrigin, cdnOrigin);
const catalog = await api('/catalog');
assert.ok(catalog.length >= 3);
const { edition, remaining } = await api('/today?playerId=' + playerId);
assert.equal(remaining, 3);
assert.ok(catalog.some(release => release.releaseId === edition.release.releaseId));
const { engineUrl, entryUrl, playerUrl, releaseId, rules } = edition.release;
for (const url of [engineUrl, entryUrl, playerUrl]) assert.equal(new URL(url).origin, cdnOrigin);
const engine = await fetch(engineUrl, { headers: { 'Accept-Encoding': 'gzip' }, signal: AbortSignal.timeout(4000) });
assert.equal(engine.status, 200);
assert.equal(engine.headers.get('content-encoding'), 'gzip');
assert.match(await engine.text(), new RegExp(edition.release.engineVersion.replaceAll('.', '\\.')));
const scene = await fetch(entryUrl, { signal: AbortSignal.timeout(4000) });
assert.equal(scene.status, 200);
assert.ok((await scene.text()).includes(releaseId));

const forbidden = await fetch(apiOrigin + '/api/catalog', {
  headers: { Origin: cdnOrigin }, signal: AbortSignal.timeout(4000)
});
assert.equal(forbidden.status, 403);
assert.equal(forbidden.headers.get('access-control-allow-origin'), null);

const reservation = { playerId, editionId: edition.id, requestId: randomUUID() };
const first = await api('/attempts', reservation, 201);
assert.deepEqual(await api('/attempts', reservation), first);
const path = `/attempts/${first.attemptId}/complete`;
const evidence = exampleEvidence(rules, 2);
const result = await api(path, { playerId, score: scoreEvidence(rules, evidence), evidence });
assert.equal(result.remaining, 2);
assert.equal(result.score, result.best);
const board = await api('/leaderboard?editionId=' + edition.id);
assert.ok(board.some(row => row.playerId === playerId && row.score === result.score));
console.log(`Live HTTP smoke passed · ${catalog.length} releases · ${releaseId} returned ${result.score} pts · 2 attempts left`);
