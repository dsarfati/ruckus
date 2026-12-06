import { cp, mkdir, rename, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const source = new URL('../fixtures/gold-room/', import.meta.url);
const games = new URL('../game-cdn/games/', import.meta.url);
const destination = new URL('gold-room/', games);
if (process.argv.includes('--remove')) {
  await rm(destination, { recursive: true, force: true });
  console.log('Removed the Gold Room demo release.');
} else {
  const staging = new URL(`.publish-${process.pid}/`, games);
  await mkdir(staging);
  try {
    await cp(source, staging, { recursive: true });
    await rename(fileURLToPath(staging), fileURLToPath(destination));
    console.log('Published Gold Room. Reload the catalog to see it.');
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}
