import { access } from 'node:fs/promises';
import { once } from 'node:events';
import { join } from 'node:path';
import { config, root } from './config.mjs';
import { createApi } from './api.mjs';
import { createShell, createCdn } from './static.mjs';
import { http } from './http.mjs';

const settings = config();
const { host, ports, shellOrigin, apiOrigin, cdnOrigin } = settings;
if (process.argv.includes('--ports')) {
  console.log(JSON.stringify(settings, null, 2));
} else {
  const dev = process.argv.includes('--dev');
  const services = [
    ['Shell', shellOrigin, createShell(settings)],
    ['API', apiOrigin, createApi(settings)],
    ['CDN', cdnOrigin, createCdn({ ...settings, dev })]
  ];
  const bound = [];
  let vite;
  async function stop() {
    for (const server of bound) server.close();
    await vite?.close();
  }

  try {
    if (dev) {
      const { devShell } = await import('./dev-shell.mjs');
      vite = await devShell(settings);
    } else {
      await access(join(root, 'dist/index.html')).catch(() => {
        throw new Error('Shell build missing. Run npm start to build and serve it.');
      });
    }
    for (const [index, [name, origin, handler]] of services.entries()) {
      if (name === 'Shell' && vite) {
        await vite.listen();
      } else {
        const server = http(origin, handler, { shellOrigin, api: name === 'API' });
        server.listen(ports[index], host);
        await once(server, 'listening');
        bound.push(server);
      }
    }
    for (const [index, [name, origin]] of services.entries()) {
      console.log(`${name.padEnd(5)} ${origin} (bound to ${host}:${ports[index]})`);
    }
    console.log(`Data  ${settings.dataset}`);
    if (settings.logEvents) console.log('Browser event logging is enabled.');
    process.once('SIGINT', () => void stop());
    process.once('SIGTERM', () => void stop());
  } catch (error) {
    await stop();
    if (error.code === 'EADDRINUSE') {
      console.error(`Port ${error.port} is already in use. Run npm run ports to see this checkout's ports, or set RUCKUS_BASE_PORT to a free slot.`);
    } else {
      console.error(error.message);
    }
    process.exitCode = 1;
  }
}
