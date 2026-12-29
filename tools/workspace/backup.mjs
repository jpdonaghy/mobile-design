// Local operator commands. No web route exposes a workspace backup.
import { closeSync, constants, existsSync, fstatSync, fsyncSync, linkSync, lstatSync, openSync,
  readFileSync, realpathSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BackupError, exportWorkspace, importWorkspace, validateBackup } from './portability.ts';
import { commandOptions, databaseSettings } from './settings.mjs';

const usage = `npm run workspace:backup -- /absolute/file.aura-workspace [--local-db [--name copy]]
npm run workspace:restore -- /absolute/file.aura-workspace [--local-db --name copy]
Use an existing private folder outside the checkout. For native PostgreSQL, set the AURA_PG settings.
Backups contain private design data in plain text. Restore only trusted files into a fresh database.`;

function outsideCheckout(folder) {
  const root = realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
  for (;;) {
    if (folder === root || existsSync(join(folder, '.git')))
      throw new BackupError('Keep private backup files outside the checkout.');
    const parent = dirname(folder);
    if (parent === folder) return;
    folder = parent;
  }
}

function archivePath(file) {
  if (!isAbsolute(file) || !file.endsWith('.aura-workspace'))
    throw new BackupError('Use an absolute file path ending in .aura-workspace.');
  outsideCheckout(resolve(dirname(file)));
  const parent = realpathSync(dirname(file));
  outsideCheckout(parent);
  return join(parent, basename(file));
}

export function saveArchive(path, text) {
  const file = archivePath(path);
  // Only publish a complete, flushed file. A concurrent backup cannot
  // replace an earlier copy, even when the requested path is a symlink.
  const temp = join(dirname(file), '.' + randomUUID() + '.tmp');
  const fd = openSync(temp, 'wx', 0o600);
  try {
    try {
      writeFileSync(fd, text);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    linkSync(temp, file);
  } finally {
    unlinkSync(temp);
  }
}

export function readArchive(path) {
  const file = archivePath(path);
  const badFile = 'Choose a regular backup file in a private folder.';
  if (!lstatSync(file).isFile()) throw new BackupError(badFile);
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    if (!fstatSync(fd).isFile()) throw new BackupError(badFile);
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(fd));
  } finally {
    closeSync(fd);
  }
}

async function main() {
  if (process.argv.includes('--help')) return console.log(usage);
  let options;
  try { options = commandOptions(2); } catch { throw new BackupError(usage); }
  const { local, name, positionals: [action, path] } = options;
  if (!['backup', 'restore'].includes(action)) throw new BackupError(usage);
  if (action === 'restore' && local && !name)
    throw new BackupError('Choose a new name with --local-db --name copy.');
  if (!local && (!process.env.AURA_PG_PASSWORD || (action === 'restore' && !process.env.AURA_PG_DATABASE)))
    throw new BackupError('Set AURA_PG_PASSWORD and the target AURA_PG_DATABASE, or choose --local-db.');
  if (action === 'backup') {
    let env = process.env;
    if (local) {
      try { env = (await import('./local-database.mjs')).runningDatabase(name); }
      catch { throw new BackupError('Start the source workspace locally and check its name and Docker context.'); }
    }
    const text = await exportWorkspace(databaseSettings(env));
    saveArchive(path, text);
    console.log('Saved confirmed workspace data in plain text. Keep the file private. Browser drafts and keys stay here.');
    return;
  }
  const text = readArchive(path);
  const restore = env => importWorkspace(databaseSettings(env), text);
  if (local) {
    validateBackup(text);
    const { restoreDatabase } = await import('./local-database.mjs');
    await restoreDatabase(name, restore);
    console.log('Restored a separate copy. Start it with npm run workspace:local -- --name ' + name);
  } else {
    await restore(process.env);
    console.log('Restored the workspace. Keep the target database settings and run AURA_WORKSPACE_COPY=drill npm run workspace with a unique copy name.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    const messages = {
      EEXIST: 'That file or recovery name already exists. Choose a new one.',
      ENOENT: 'Check the backup file and its parent folder.',
      EACCES: 'Check permissions on the private backup folder and file.',
      ENOSPC: 'Insufficient local space to save this backup.',
      ERR_ENCODING_INVALID_ENCODED_DATA: 'Invalid or damaged Playground backup.',
    };
    console.error(error instanceof BackupError ? error.message :
      messages[error.code] ?? 'Workspace maintenance failed. Check local storage and PostgreSQL or the local Docker runner.');
    process.exitCode = 1;
  });
}
