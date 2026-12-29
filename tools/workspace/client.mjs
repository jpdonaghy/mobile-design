// Operator-managed local test identities. A profile gets its own credential,
// never a workspace key. Registration alone does not grant a design read.
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { closeSync, constants, existsSync, fstatSync, openSync, readFileSync, realpathSync,
  renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const checkout = realpathSync(resolve(import.meta.dirname, '../..')) + sep;
const slug = s => typeof s === 'string' && /^[a-z][a-z0-9-]{0,62}$/.test(s);
const label = s => typeof s === 'string' && /^[ -~]{1,100}$/.test(s) && s.trim() === s;
const error = () => { throw Error('Check the private client registration and profile files.'); };

function outside(path) {
  if (!path || !isAbsolute(path)) error();
  const target = join(realpathSync(dirname(path)), basename(path));
  if (target.startsWith(checkout)) error();
  return target;
}

export function readPrivateFile(path) {
  try {
    const fd = openSync(outside(path), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const info = fstatSync(fd);
      if (!info.isFile() || info.uid !== process.getuid?.() || info.nlink !== 1 ||
          (info.mode & 0o077) || info.size > 128 * 1024) error();
      return JSON.parse(readFileSync(fd, 'utf8'));
    } finally {
      closeSync(fd);
    }
  } catch {
    error();
  }
}

export function clientDigest(token) {
  return createHash('sha256').update(token).digest('hex');
}

function validate(entries) {
  if (!Array.isArray(entries) || entries.length > 128) error();
  const ids = new Set(), digests = new Set();
  for (const e of entries) {
    if (!e || Object.keys(e).length !== (e.proposals === true ? 6 : 5) || !slug(e.id) || ids.has(e.id) ||
        !['local', 'reviewer', 'collaborator'].includes(e.identity) || !label(e.organization) || !label(e.client) ||
        typeof e.digest !== 'string' || !/^[a-f0-9]{64}$/.test(e.digest) || digests.has(e.digest)) error();
    ids.add(e.id);
    digests.add(e.digest);
  }
  return entries;
}

export function registrations(file) {
  return file ? validate(readPrivateFile(file)) : [];
}

const writeNew = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n',
  { flag: 'wx', mode: 0o600, flush: true });

function manage() {
  const file = outside(process.env.AURA_WORKSPACE_CLIENTS);
  const { positionals, values } = parseArgs({
    allowPositionals: true, options: { port: { type: 'string', multiple: true }, proposals: { type: 'boolean' } },
  });
  if (values.port?.length > 1) error();
  const [task, id, identity, organization, client, profile] = positionals;
  const lock = file + '.lock';
  writeNew(lock, {});
  try {
    const entries = existsSync(file) ? registrations(file) : [];
    const index = entries.findIndex(e => e.id === id);
    if (task === 'remove' && positionals.length === 2 && index !== -1 && !values.port && !values.proposals) {
      entries.splice(index, 1);
    } else if (task === 'register' && positionals.length === 6 && index < 0) {
      const port = Number(values.port?.[0] ?? process.env.AURA_WORKSPACE_PORT ?? (process.env.AURA_WORKSPACE_COPY ? 4331 : 4330));
      const target = outside(profile);
      if (!Number.isInteger(port) || port < 1 || port > 65535 || target === file) error();
      const token = randomBytes(32).toString('base64url');
      const scope = values.proposals ? { proposals: true } : {};
      entries.push({ id, identity, organization, client, digest: clientDigest(token), ...scope });
      validate(entries);
      writeNew(target, { id, client, token, port, ...scope });
    } else error();
    const temp = file + '.' + randomUUID();
    writeNew(temp, entries);
    try {
      renameSync(temp, file);
    } finally {
      if (existsSync(temp)) unlinkSync(temp);
    }
  } finally {
    unlinkSync(lock);
  }
  console.log(task === 'remove' ? 'Local client registration removed.' :
    'Local profile created. An author must preview and approve every share in Playground.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    manage();
  } catch {
    console.error('Check AURA_WORKSPACE_CLIENTS, the registration, and the absolute file paths outside the checkout. Use an existing private directory and a new profile filename.');
    process.exitCode = 1;
  }
}
