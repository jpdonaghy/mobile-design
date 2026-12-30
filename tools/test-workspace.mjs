// Real, disposable PostgreSQL. Never read the developer's database settings,
// pull an image, expose a non-loopback port or use an operator's data volume.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { localDatabase } from './workspace/local-database.mjs';

const runtime = mkdtempSync(join(tmpdir(), 'aura-test-runtime-'));
const database = localDatabase(randomUUID());
try {
  const settings = await database.ready();
  const env = {
    ...process.env, ...settings, AURA_WORKSPACE_RUNTIME: runtime, AURA_TEST_PG_PORT: settings.AURA_PG_PORT,
    AURA_WORKSPACE_AUTHOR_KEY: randomUUID(), AURA_WORKSPACE_REVIEWER_KEY: randomUUID(),
    AURA_WORKSPACE: '1', AURA_WORKSPACE_COPY: '', AURA_WORKSPACE_CLIENTS: '', AURA_MCP_PROFILE: '', ASTRO_TELEMETRY_DISABLED: '1', ASTRO_DISABLE_UPDATE_CHECK: 'true',
  };
  const test = file => execFileSync(process.execPath, ['--test', 'tools/' + file], { env, stdio: 'inherit' });
  test('workspace/archive.test.mjs');
  env.AURA_TEST_PHASE = 'save';
  test('workspace/browser.mjs');
  database.restart();
  Object.assign(env, await database.ready());
  env.AURA_TEST_PG_PORT = env.AURA_PG_PORT;
  env.AURA_TEST_PHASE = 'reopen';
  test('workspace/browser.mjs');
  test('workspace/recovery.mjs');
  test('workspace/history.mjs');
  test('workspace/portability-browser.mjs');
  test('workspace/portability-local.mjs');
  test('playground-workspace-store.test.mjs');
  test('workspace/publication.mjs');
  test('workspace/portability.test.mjs');
  test('workspace/reviews.test.mjs');
  test('workspace/journey-comparisons.test.mjs');
  test('workspace/decisions.mjs');
  test('workspace/client-access.test.mjs');
  test('workspace/sharing.mjs');
  test('workspace/proposals.test.mjs');
  test('workspace/proposal-browser.mjs');
  test('workspace/wording.mjs');
  test('workspace/visitors.mjs');
  test('workspace/journey-failures.mjs');
  test('workspace/expenses.mjs');
  test('workspace/expense-comparison.mjs');
  test('workspace/travel.mjs');
  test('workspace/training.mjs');
  test('workspace/collaboration.mjs');
  test('playground-adaptive.browser.mjs');
  test('workspace/independent.mjs');
} finally {
  database.stop();
  rmSync(runtime, { recursive: true, force: true });
}
