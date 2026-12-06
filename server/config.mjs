import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));

export function config(env = process.env, checkout = root) {
  const slot = createHash('sha256').update(realpathSync(checkout)).digest().readUInt32BE() % 10_000;
  const base = Number(env.RUCKUS_BASE_PORT ?? 20_000 + slot * 3);
  const ports = ['SHELL', 'API', 'CDN'].map((name, index) =>
    Number(env[`RUCKUS_${name}_PORT`] ?? base + index));
  if (new Set(ports).size !== 3 || ports.some(port => !Number.isInteger(port) || port < 1024 || port > 65_535)) {
    throw new Error('Ruckus needs three distinct ports between 1024 and 65535.');
  }
  const origins = ['SHELL', 'API', 'CDN'].map((name, index) => {
    const value = new URL(env[`RUCKUS_${name}_ORIGIN`] ?? `http://127.0.0.1:${ports[index]}`);
    if (!['https:', 'http:'].includes(value.protocol) || value.href !== value.origin + '/') {
      throw new Error(`RUCKUS_${name}_ORIGIN must be an HTTP(S) origin without a path.`);
    }
    return value.origin;
  });
  if (new Set(origins).size !== 3 || origins.some(origin => origin.split(':')[0] !== origins[0].split(':')[0])) {
    throw new Error('Use three separate origins with the same scheme.');
  }
  const dataset = env.RUCKUS_DATASET ?? 'live';
  if (!['live', 'sample'].includes(dataset)) throw new Error('RUCKUS_DATASET must be live or sample.');
  const host = env.RUCKUS_HOST ?? '127.0.0.1';
  const isLocal = host === '127.0.0.1' && origins.every(origin => new URL(origin).hostname === '127.0.0.1');
  return { host, ports, dataset, shellOrigin: origins[0], apiOrigin: origins[1], cdnOrigin: origins[2],
    allowSelection: isLocal && env.RUCKUS_DEV_SELECT !== '0', logEvents: isLocal && env.RUCKUS_TRACE === '1' };
}
