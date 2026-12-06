import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { root } from './config.mjs';
import { httpHandler } from './http.mjs';
import { createShell, shellPolicy } from './static.mjs';

export function devShell(settings) {
  const { host, ports, shellOrigin } = settings;
  const origin = new URL(shellOrigin);
  const socket = new URL(shellOrigin);
  socket.protocol = origin.protocol === 'https:' ? 'wss:' : 'ws:';
  const nonce = randomBytes(18).toString('base64');
  const policy = shellPolicy(settings, { socketOrigin: socket.origin, nonce });
  const runtime = httpHandler(shellOrigin, createShell(settings));

  return createServer({
    configFile: false,
    cacheDir: join(root, 'node_modules', `.vite-${ports[0]}`),
    root: join(root, 'shell'),
    html: { cspNonce: nonce },
    server: {
      host, port: ports[0], strictPort: true, cors: false, allowedHosts: [origin.hostname],
      hmr: { protocol: socket.protocol.slice(0, -1), host: origin.hostname,
        clientPort: Number(origin.port || (origin.protocol === 'https:' ? 443 : 80)) },
      fs: { allow: ['shell', 'shared', 'node_modules'].map(directory => join(root, directory)) }
    },
    plugins: [react(), {
      name: 'ruckus-shell-runtime',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          const { pathname } = new URL(request.url, shellOrigin);
          if (pathname === '/config.json' || pathname === '/__lab/trace') return runtime(request, response);
          if (pathname === '/' || pathname === '/index.html') {
            response.setHeader('Content-Security-Policy', policy);
          }
          next();
        });
      }
    }]
  });
}
