// Real local workspaces, fresh identities and browser contexts. Tests create
// features and designs through the same controls as a designer.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dev } from 'astro';
import { open } from '../shot.mjs';
import { localDatabase } from './local-database.mjs';

export const button = (scope, name) => scope.getByRole('button', { name, exact: typeof name === 'string' });
export const field = (scope, name) => scope.getByRole('textbox', { name, exact: typeof name === 'string' });
export const check = (scope, name) => scope.getByRole('checkbox', { name, exact: true }).check();
export const choose = (scope, name, label) => scope.getByRole('combobox', { name, exact: true }).selectOption({ label });
const unlock = async (page, key) => {
  const input = page.locator('[data-workspace-key]');
  await input.fill(key);
  await input.press('Enter');
};

export const reviews = page => page.locator('[data-decision-dialog]');

export async function previewFrame(page, frame, layout, textSize = '1.5') {
  const host = frame.locator('[data-aura-ready]');
  await host.waitFor({ timeout: 25000 });
  assert.equal(await host.getAttribute('data-screen'), layout === 'tablet' ? '1152x864' : '360x720');
  assert.equal(await host.getAttribute('data-text-scale'), textSize);
  const role = async label => {
    await frame.getByRole('combobox', { name: 'Participant journey' }).selectOption({ label });
    await page.waitForTimeout(300);
  };
  return role;
}

export async function formPreview(page, scope) {
  await button(scope, 'Enable accessibility').press('Enter');
  const stage = scope.getByRole('group', { name: 'Playground', exact: true });
  const snapshot = () => stage.ariaSnapshot();
  const press = async name => {
    await button(stage, name).click();
    await page.waitForTimeout(200);
  };
  const type = async (name, value, replace = false) => {
    const answer = field(stage, name);
    await answer.click();
    await page.waitForTimeout(210);
    if (replace) await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type(value);
    assert.equal(await answer.inputValue(), value);
  };
  // The Gallery calendar is anchored at Persona.today, December 11, 2026.
  const setDate = async (day, label = 'Date') => {
    await press(new RegExp('^' + label + ' '));
    await button(stage, new RegExp('December ' + day + ', 2026')).press('Enter');
    await press('Use Dec ' + day);
    await button(stage, label + ' Dec ' + day + ', 2026').waitFor();
  };
  return { stage, snapshot, press, type, setDate };
}

export async function startRecording(page, layout, name, textSize = '1.5') {
  await button(page, 'Feature designs').click();
  await button(page, 'Compare & review').click();
  const panel = reviews(page);
  await button(panel, 'Record journey').click();
  await field(panel, 'Journey name').fill(name);
  await panel.getByLabel('Layout').selectOption(layout);
  await panel.getByLabel('Text size').selectOption(textSize);
  await button(panel, 'Start recording').click();
  return panel;
}

export async function authorWorkspace(t) {
  const runtime = mkdtempSync(join(tmpdir(), 'aura-author-'));
  const database = localDatabase(randomUUID());
  let server, browser;
  t.after(async () => {
    try {
      await browser?.close();
      await server?.stop();
    } finally {
      database.stop();
      rmSync(runtime, { recursive: true, force: true });
    }
  });
  const author = randomUUID(), reviewer = randomUUID();
  Object.assign(process.env, await database.ready(), {
    AURA_WORKSPACE: '1', AURA_WORKSPACE_AUTHOR_KEY: author, AURA_WORKSPACE_REVIEWER_KEY: reviewer,
    AURA_WORKSPACE_COPY: '', AURA_WORKSPACE_CLIENTS: '', AURA_MCP_PROFILE: '', AURA_WORKSPACE_RUNTIME: runtime,
    ASTRO_DISABLE_UPDATE_CHECK: 'true', ASTRO_TELEMETRY_DISABLED: '1',
  });
  server = await dev({ vite: { server: { hmr: false } }, server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  const origin = 'http://127.0.0.1:' + server.address.port;
  const { page, instance, context } = await open({ media: 'reduced-motion', dpr: 1 });
  browser = instance;
  await context.grantPermissions(['clipboard-write', 'clipboard-read'], { origin });
  const errors = [];
  const monitor = async target => {
    target.on('pageerror', error => errors.push(error.message));
    target.setDefaultTimeout(9000);
    await target.route('**/*', route => {
      const url = new URL(route.request().url());
      if (!['http:', 'https:'].includes(url.protocol) || url.origin === origin) return route.continue();
      errors.push('External request ' + url.origin);
      return route.abort();
    });
  };
  await monitor(page);
  await page.goto(origin + '/sub/path/playground/index.html');
  await page.locator('[data-open-library]').click();
  await unlock(page, author);
  const newParticipant = async (link, key) => {
    const fresh = await instance.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
    await fresh.grantPermissions(['clipboard-write', 'clipboard-read'], { origin });
    const participant = await fresh.newPage();
    await monitor(participant);
    assert.equal(new URL(link).origin, origin);
    await participant.goto(link);
    await unlock(participant, key);
    return participant;
  };
  return { page, newParticipant, author, reviewer, errors };
}
