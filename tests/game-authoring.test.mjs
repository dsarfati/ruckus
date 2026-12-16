import assert from 'node:assert/strict';
import { cp, mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { createGame } from '../scripts/new-game.mjs';
import { catalog } from '../server/catalog.mjs';
import { createApi } from '../server/api.mjs';
import { createCdn } from '../server/static.mjs';
import { root } from '../server/config.mjs';

test('a new game is discoverable, playable through the manifest, and cannot be overwritten', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'ruckus-game-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const gamesDir = join(dir, 'games');
  await mkdir(join(dir, 'runtimes/ruckus/1.0.0'), { recursive: true });
  await cp(join(root, 'game-cdn/runtimes/ruckus/1.0.0/hello-scene.mjs'), join(dir, 'runtimes/ruckus/1.0.0/hello-scene.mjs'));
  const game = { id: 'test-game', title: 'Test Game', directory: gamesDir };
  const releasePath = await createGame(game);
  const source = await readFile(join(releasePath, 'game.mjs'), 'utf8');
  await assert.rejects(createGame(game), { code: 'EEXIST' });
  assert.equal(await readFile(join(releasePath, 'game.mjs'), 'utf8'), source);
  await assert.rejects(createGame({ ...game, id: '../escape' }), /Game ID/);
  const module = await import(pathToFileURL(join(releasePath, 'game.mjs')).href);
  assert.equal(module.releaseId, 'test-game@1.0.0');
  assert.equal(typeof module.createScene, 'function');
  const [release] = await catalog('http://localhost:4175', gamesDir);
  const api = createApi({ cdnOrigin: 'http://localhost:4175', gamesDir, allowSelection: true });
  const response = await api(new Request('http://localhost:4174/api/dev/select', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ releaseId: release.releaseId })
  }));
  assert.equal(response.status, 201);
  const today = await (await api(new Request('http://localhost:4174/api/today'))).json();
  assert.equal(today.edition.release.releaseId, module.releaseId);
  const cdn = createCdn({ shellOrigin: 'http://localhost:4173' }, gamesDir);
  assert.equal((await cdn(new Request(today.edition.release.entryUrl))).status, 200);
});
