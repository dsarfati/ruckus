import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname} from 'node:path';
import {createLab} from './core.mjs';

const shellOrigin = 'http://127.0.0.1:4173';
const lab = createLab();
const mime = {'.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml'};
const playerPolicy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors " + shellOrigin;

function serveFiles(root, port) {
  const base = resolve(root);
  http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://local');
      const path = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
      let file = resolve(base, '.' + path);
      if (!file.startsWith(base + '/')) throw Error('File outside root');
      if (root === 'cdn' && url.searchParams.has('lab-fail')) {
        res.writeHead(503, {'Cache-Control':'no-store'}).end('Simulated CDN failure');
        return;
      }
      if (root === 'cdn' && path === '/runtimes/phaser/3.90.0/phaser.min.js') {
        file = resolve('node_modules/phaser/dist/phaser.min.js');
      }
      const data = await readFile(file);
      res.writeHead(200, {
        'Content-Type': mime[extname(file)] ?? 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': file.endsWith('/phaser.min.js') ? 'public, max-age=31536000, immutable' : 'no-cache',
        ...(root === 'cdn' ? {'Content-Security-Policy': playerPolicy} : {}),
      }).end(data);
    } catch {
      res.writeHead(404).end('Not found');
    }
  }).listen(port, '127.0.0.1', () => console.log('Serving ' + root + ' on ' + port));
}

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (Buffer.byteLength(raw) > 2048) throw Error('Request too large');
  }
  const body = JSON.parse(raw || '{}');
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error('Expected a JSON object');
  return body;
}

function dispatch(method, url, body) {
  const path = url.pathname;
  if (method === 'GET') {
    if (path === '/api/catalog') return lab.catalog;
    if (path === '/api/archive') return lab.archive();
    if (path === '/api/today') {
      const today = lab.today();
      return {...today, remaining: lab.remaining(today.id, url.searchParams.get('guest'))};
    }
    if (path === '/api/leaderboard') return lab.leaderboard(url.searchParams.get('editionId'));
  }
  if (method === 'POST') {
    if (path === '/api/dev/select') return lab.select(body.id);
    if (path === '/api/attempts') return lab.reserve(body);
    const attempt = /^\/api\/attempts\/([a-f0-9-]+)\/(complete|abort)$/.exec(path);
    if (attempt) return attempt[2] === 'complete' ? lab.complete(attempt[1], body) : lab.abort(attempt[1], body.guest);
  }
}

serveFiles('dist', 4173);
serveFiles('cdn', 4175);
http.createServer(async (req, res) => {
  if (req.headers.origin && req.headers.origin !== shellOrigin) {
    res.writeHead(403).end();
    return;
  }
  res.setHeader('Access-Control-Allow-Origin', shellOrigin);
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') {
    res.writeHead(204).end();
    return;
  }
  try {
    const url = new URL(req.url, 'http://local');
    const result = dispatch(req.method, url, req.method === 'POST' ? await readBody(req) : {});
    if (result === undefined) res.writeHead(404).end(JSON.stringify({error:'Route not found'}));
    else res.end(JSON.stringify(result));
  } catch (error) {
    res.writeHead(400).end(JSON.stringify({error:error.message}));
  }
}).listen(4174, '127.0.0.1', () => console.log('API on 4174'));
