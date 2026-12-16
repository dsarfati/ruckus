import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gamesDir } from '../server/catalog.mjs';

export async function createGame({ id, title, version = '1.0.0', directory = gamesDir }) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id ?? '')) throw new Error('Game ID must be lowercase words separated by hyphens.');
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Version must have three numeric components, such as 1.0.0.');
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 100) throw new Error('Title must be 1–100 characters.');
  const destination = join(directory, id, version);
  // Claim the entire version directory so existing files can never be replaced.
  await mkdir(join(directory, id), { recursive: true });
  await mkdir(destination);
  const metadataPath = join(destination, 'release.json');
  const scenePath = join(destination, 'game.mjs');
  const metadata = { title: title.trim(), pointsPerHit: 100, art: { mark: title.trim()[0].toUpperCase(), color: '#862c44' } };
  const scene = `import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';\n\nexport const releaseId = ${JSON.stringify(`${id}@${version}`)};\n\nexport function createScene(Phaser, bridge, rules) {\n  return helloScene(Phaser, bridge, rules, {\n    title: ${JSON.stringify(title.trim())}, background: '#862c44', targetColor: 0xff8790, mark: ${JSON.stringify(metadata.art.mark)}\n  });\n}\n`;
  // Create the scene first; the catalog only exposes complete descriptors.
  try {
    await writeFile(scenePath, scene, { flag: 'wx' });
    await writeFile(metadataPath, JSON.stringify(metadata, null, 2) + '\n', { flag: 'wx' });
  } catch (error) {
    await rm(destination, { recursive: true, force: true });
    throw error;
  }
  return destination;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [id, title, version] = process.argv.slice(2);
  try {
    const path = await createGame({ id, title, version });
    console.log(`Created ${id}@${version ?? '1.0.0'} in ${path}`);
    console.log('Open the lab with ?lab=1, select the release, and choose Set as today.');
  } catch (error) {
    console.error(`Could not create game: ${error.message}`);
    console.error('Usage: npm run game:new -- <game-id> "Game Title" [version]');
    process.exitCode = 1;
  }
}
