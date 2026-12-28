// npm run workspace uses a configured local PostgreSQL installation.
// npm run workspace:local runs PostgreSQL from an existing local image.
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { localKeys } from './access.mjs';

process.env.ASTRO_TELEMETRY_DISABLED = '1';
process.env.ASTRO_DISABLE_UPDATE_CHECK = 'true';
process.env.AURA_WORKSPACE = '1';
Object.assign(process.env, localKeys());
const port = Number(process.env.AURA_WORKSPACE_PORT ?? 4330);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Choose a valid local workspace port.');
let database;
let server;
let closing = false;
async function stop() {
  if (closing) return;
  closing = true;
  try {
    await server?.stop();
  } finally {
    database?.stop();
  }
}
try {
  if (process.argv.includes('--local-db')) {
    const { localDatabase } = await import('./local-database.mjs');
    const folder = join(homedir(), '.local', 'share', 'aura-playground');
    const file = join(folder, 'pg17.password');
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    try {
      writeFileSync(file, randomUUID(), { flag: 'wx', mode: 0o600 });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
    database = localDatabase(readFileSync(file, 'utf8').trim(), { persistent: true });
    Object.assign(process.env, await database.ready());
  } else if (!process.env.AURA_PG_PASSWORD) {
    throw Error('Set AURA_PG_PASSWORD for local PostgreSQL or use npm run workspace:local.');
  }
  const { dev } = await import('astro');
  server = await dev({ server: { host: '127.0.0.1', port } });
  console.log('Local Playground · http://127.0.0.1:' + server.address.port + '/sub/path/playground/index.html');
  console.log('Get your local access key in another terminal with npm run workspace:key -- author or reviewer.');
  // A Vite configuration reload can leave a watcher from the previous
  // server alive. End this command once the server and database are down.
  const quit = async () => {
    if (closing) return;
    await stop();
    process.exit(0);
  };
  process.on('SIGINT', quit);
  process.on('SIGTERM', quit);
} catch (error) {
  await stop();
  throw error;
}
