import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from './config.mjs';
import { releaseRules } from './scoring.mjs';

export const engineVersion = '3.90.0';
export const gamesDir = join(root, 'game-cdn/games');

export async function catalog(cdnOrigin, directory = gamesDir) {
  const entries = await readdir(directory, { withFileTypes: true });
  const releases = [];
  for (const game of entries.filter(entry => entry.isDirectory() && /^[a-z0-9-]+$/.test(entry.name))) {
    const versions = await readdir(join(directory, game.name), { withFileTypes: true });
    for (const version of versions.filter(entry => entry.isDirectory() && /^\d+\.\d+\.\d+$/.test(entry.name))) {
      const descriptor = await readFile(join(directory, game.name, version.name, 'release.json'), 'utf8')
        .catch(error => { if (error.code !== 'ENOENT') throw error; });
      if (!descriptor) continue;
      const metadata = JSON.parse(descriptor);
      const { title, art } = metadata;
      const rules = releaseRules(metadata);
      if (typeof title !== 'string' || !title.trim() || !rules) {
        throw new Error(`Invalid release metadata for ${game.name}@${version.name}`);
      }
      if (art !== undefined && (typeof art?.mark !== 'string' || !art.mark.trim() || art.mark.length > 8 ||
          typeof art.color !== 'string' || !/^#[a-f0-9]{6}$/i.test(art.color))) {
        throw new Error(`Invalid cover art metadata for ${game.name}@${version.name}`);
      }
      releases.push({
        gameId: game.name, releaseId: `${game.name}@${version.name}`, releaseVersion: version.name,
        title, art, engineVersion, runtimeVersion: rules.kind === 'tap' ? '1.0.0' : null, protocolVersion: 1,
        playerUrl: `${cdnOrigin}/player/`,
        engineUrl: `${cdnOrigin}/runtimes/phaser/${engineVersion}/phaser.min.js`,
        entryUrl: `${cdnOrigin}/games/${game.name}/${version.name}/game.mjs`,
        rules
      });
    }
  }
  return releases.sort((a, b) => a.releaseId.localeCompare(b.releaseId, 'en', { numeric: true }));
}
