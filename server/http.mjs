import { createServer } from 'node:http';
import { Readable } from 'node:stream';

export function http(origin, handler, options) {
  return createServer(httpHandler(origin, handler, options));
}

export function httpHandler(origin, handler, { shellOrigin, api = false } = {}) {
  return async (incoming, outgoing) => {
    try {
      const headers = new Headers(incoming.headers);
      const sender = headers.get('origin');
      let response;
      if (api && sender && sender !== shellOrigin) {
        response = new Response('Origin forbidden', { status: 403 });
      } else if (api && incoming.method === 'OPTIONS') {
        response = new Response(null, { status: 204 });
      } else {
        const body = ['GET', 'HEAD'].includes(incoming.method) ? {} : {
          body: Readable.toWeb(incoming), duplex: 'half'
        };
        const url = new URL(origin + incoming.url);
        response = await handler(new Request(url, { method: incoming.method, headers, ...body }));
      }

      if (api) {
        response.headers.set('Cache-Control', 'no-store');
        response.headers.set('Vary', 'Origin');
        if (sender === shellOrigin) {
          response.headers.set('Access-Control-Allow-Origin', shellOrigin);
          response.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
          response.headers.set('Access-Control-Allow-Headers', 'Content-Type');
        }
      }
      response.headers.set('X-Content-Type-Options', 'nosniff');
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      if (!response.body || incoming.method === 'HEAD') return outgoing.end();
      Readable.fromWeb(response.body).on('error', () => outgoing.destroy()).pipe(outgoing);
    } catch (error) {
      console.error(error);
      if (!outgoing.headersSent) outgoing.writeHead(500);
      outgoing.end('Internal lab server error');
    }
  };
}

export async function readJson(request, limit = 4096) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Missing body');
  let size = 0;
  const chunks = [];
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      void reader.cancel();
      throw new Error('Body too large');
    }
    chunks.push(value);
  }
  const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Expected an object');
  return body;
}
