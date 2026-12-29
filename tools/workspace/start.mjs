// npm run workspace uses a configured local PostgreSQL installation.
// npm run workspace:local runs PostgreSQL from an existing local image.
import { commandOptions } from './settings.mjs';
import { localKeys } from './access.mjs';

process.env.ASTRO_TELEMETRY_DISABLED = '1';
process.env.ASTRO_DISABLE_UPDATE_CHECK = 'true';
process.env.AURA_WORKSPACE = '1';
const { local, name } = commandOptions(0);
const copy = local ? name : process.env.AURA_WORKSPACE_COPY;
process.env.AURA_WORKSPACE_COPY = copy ?? '';
Object.assign(process.env, localKeys(name));
const port = Number(process.env.AURA_WORKSPACE_PORT ?? (copy ? 4331 : 4330));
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
  if (local) {
    const { persistentDatabase } = await import('./local-database.mjs');
    database = persistentDatabase(name);
    Object.assign(process.env, await database.ready());
  } else if (!process.env.AURA_PG_PASSWORD) {
    throw Error('Set AURA_PG_PASSWORD for local PostgreSQL or use npm run workspace:local.');
  }
  const { dev } = await import('astro');
  server = await dev({ server: { host: '127.0.0.1', port } });
  console.log('Local Playground' + (copy ? ' · ' + copy : '') + ' · http://127.0.0.1:' + server.address.port + '/sub/path/playground/index.html?workspace=local');
  const prefix = copy && !local ? 'AURA_WORKSPACE_COPY=' + copy + ' ' : '';
  console.log('Get a key in another terminal with ' + prefix + 'npm run workspace:key -- author' +
    (name ? ' --name ' + name : ''));
  console.log('To review and comment, replace author with reviewer.');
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
