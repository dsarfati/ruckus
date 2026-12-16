import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { root } from './config.mjs';
import { readJson } from './http.mjs';
import { engineVersion, gamesDir } from './catalog.mjs';

const zip = promisify(gzip);
const mime = { '.html': 'text/html', '.css': 'text/css', '.mjs': 'text/javascript',
  '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const noStore = 'no-store';
const immutable = 'public, max-age=31536000, immutable';
const phaser = join(root, 'node_modules/phaser/dist/phaser.min.js');
const protocol = join(root, 'shared/protocol.mjs');

function text(body, type) {
  return new Response(body, { headers: { 'Content-Type': type, 'Cache-Control': noStore } });
}

async function file(request, path, { cache = noStore, compressed, csp } = {}) {
  try {
    const wantsGzip = /(?:^|,|\s)gzip(?:\s*,|$)/i.test(request.headers.get('accept-encoding') ?? '');
    const bytes = await readFile(path);
    const headers = new Headers({
      'Content-Type': mime[extname(path)], 'Cache-Control': cache
    });
    if (csp) headers.set('Content-Security-Policy', csp);
    if (compressed) headers.set('Vary', 'Accept-Encoding');
    if (wantsGzip && compressed) {
      headers.set('Content-Encoding', 'gzip');
      return new Response(await zip(bytes), { headers });
    }
    return new Response(bytes, { headers });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return new Response('File not found', { status: 404, headers: { 'Cache-Control': noStore } });
  }
}

export function shellPolicy({ apiOrigin, cdnOrigin }, dev) {
  const hmr = dev ? ` ${dev.socketOrigin}` : '';
  const scripts = dev ? ` script-src 'self' 'nonce-${dev.nonce}';` : '';
  return `default-src 'self';${scripts} connect-src 'self' ${apiOrigin}${hmr}; frame-src ${cdnOrigin}; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'`;
}

async function acceptTrace(request, shellOrigin, log) {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  if (request.headers.get('origin') !== shellOrigin) return new Response(null, { status: 403 });
  if (request.headers.get('content-type') !== 'application/json') return new Response(null, { status: 415 });
  let batch;
  try { batch = await readJson(request, 16_384); } catch { return new Response(null, { status: 400 }); }
  const { traceId, events } = batch;
  if (typeof traceId !== 'string' || !/^[a-f0-9-]{36}$/.test(traceId) ||
      !Array.isArray(events) || events.length < 1 || events.length > 8 ||
      !events.every(event => typeof event === 'string' && event.length > 0 && event.length <= 300)) {
    return new Response(null, { status: 400 });
  }
  log(JSON.stringify({ time: new Date().toISOString(), source: 'arcade', traceId, events }));
  return new Response(null, { status: 204 });
}

export function createShell(settings, dist = join(root, 'dist'), log = console.info) {
  const { shellOrigin, apiOrigin, cdnOrigin, allowSelection, logEvents = false } = settings;
  const csp = shellPolicy(settings);
  return request => {
    const { pathname } = new URL(request.url);
    if (pathname === '/config.json') return text(JSON.stringify({ apiOrigin, cdnOrigin, allowSelection, logEvents }), 'application/json');
    if (pathname === '/__lab/trace' && logEvents) return acceptTrace(request, shellOrigin, log);
    if (pathname === '/') return file(request, join(dist, 'index.html'), { csp });
    if (/^\/assets\/[\w.-]+\.(js|css)$/.test(pathname)) {
      return file(request, join(dist, pathname), { cache: immutable, compressed: true });
    }
    return new Response('File not found', { status: 404 });
  };
}

export function createCdn({ shellOrigin, dev = false }, directory = gamesDir) {
  const releaseCache = dev ? noStore : immutable;
  const csp = `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; connect-src 'self'; frame-ancestors ${shellOrigin}; base-uri 'none'; form-action 'none'`;
  return request => {
    const { pathname } = new URL(request.url);
    if (pathname === '/player/config.mjs') return text(`export const shellOrigin = ${JSON.stringify(shellOrigin)};\n`, 'text/javascript');
    if (pathname === '/player/') return file(request, join(root, 'game-cdn/player/index.html'), { csp });
    if (['/player/player.mjs', '/player/player.css', '/player/surface.mjs'].includes(pathname)) return file(request, join(root, 'game-cdn', pathname));
    if (pathname === '/shared/protocol.mjs') return file(request, protocol);
    if (pathname === `/runtimes/phaser/${engineVersion}/phaser.min.js`) {
      return file(request, phaser, { cache: releaseCache, compressed: true });
    }
    if (pathname === '/runtimes/ruckus/1.0.0/hello-scene.mjs') {
      return file(request, join(root, 'game-cdn', pathname), { cache: releaseCache, compressed: true });
    }
    const game = pathname.match(/^\/games\/([a-z0-9-]+)\/(\d+\.\d+\.\d+)\/(game\.mjs|assets\/(?:[\w-]+\/)*[\w-]+\.(?:m?js|json|png|jpg|webp|mp3|ogg))$/);
    if (game) return file(request, join(directory, game[1], game[2], game[3]), { cache: releaseCache, compressed: true });
    return new Response('File not found', { status: 404 });
  };
}
