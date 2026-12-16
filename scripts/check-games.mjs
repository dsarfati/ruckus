import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { catalog, gamesDir } from '../server/catalog.mjs';

const releases = await catalog('http://127.0.0.1:4175');
for (const release of releases) {
  const path = join(gamesDir, release.gameId, release.releaseVersion, 'game.mjs');
  try {
    const scene = await import(pathToFileURL(path).href);
    if (scene.releaseId !== release.releaseId) throw new Error(`expected releaseId ${release.releaseId}`);
    if (typeof scene.createScene !== 'function') throw new Error('createScene must be a function');
  } catch (error) {
    throw new Error(`Invalid game release ${release.releaseId}: ${error.message}`, { cause: error });
  }
}
console.log(`Validated ${releases.length} game releases.`);
