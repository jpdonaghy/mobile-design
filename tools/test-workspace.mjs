// Real, disposable PostgreSQL. Never read the developer's database settings,
// pull an image, expose a non-loopback port or reuse a named data volume.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { localDatabase } from './workspace/local-database.mjs';

const database = localDatabase(randomUUID());
try {
  const settings = await database.ready();
  const env = {
    ...process.env, ...settings, AURA_TEST_PG_PORT: settings.AURA_PG_PORT,
    AURA_WORKSPACE_AUTHOR_KEY: randomUUID(), AURA_WORKSPACE_REVIEWER_KEY: randomUUID(),
    AURA_WORKSPACE: '1', ASTRO_TELEMETRY_DISABLED: '1', ASTRO_DISABLE_UPDATE_CHECK: 'true',
  };
  const test = file => execFileSync(process.execPath, ['--test', 'tools/' + file], { env, stdio: 'inherit' });
  env.AURA_TEST_PHASE = 'save';
  test('workspace/browser.mjs');
  database.restart();
  Object.assign(env, await database.ready());
  env.AURA_TEST_PG_PORT = env.AURA_PG_PORT;
  env.AURA_TEST_PHASE = 'reopen';
  test('workspace/browser.mjs');
  test('workspace/recovery.mjs');
  test('workspace/history.mjs');
  test('playground-workspace-store.test.mjs');
  test('workspace/publication.mjs');
} finally {
  database.stop();
}
