// Optional local runner. A native installation uses the same service and
// migrations without loading this module. No registry or remote daemon.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { workspaceFolder } from './settings.mjs';

function localDocker(password) {
  const docker = (...args) => execFileSync('docker', args, {
    encoding: 'utf8', stdio: 'pipe', env: { ...process.env, POSTGRES_PASSWORD: password },
  }).trim();
  const endpoint = process.env.DOCKER_HOST || docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}');
  if (!endpoint.startsWith('unix://') || (process.env.DOCKER_CONTEXT && process.env.DOCKER_HOST))
    throw Error('Choose a local Docker context for the workspace.');
  return docker;
}

const instance = name => name ? 'aura-playground-restore-' + name : 'aura-playground-local';
const data = '/var/lib/postgresql/data';
const passwordFile = name => join(workspaceFolder(name), 'pg17.password');
const volumeFile = name => join(workspaceFolder(name), 'pg17.volume');
const secret = path => readFileSync(path, 'utf8').trim();
const volumeId = /^[a-f0-9]{64}$/;

function volumeFor(name) {
  if (!name) return 'aura-playground-pg17';
  const volume = secret(volumeFile(name));
  if (!volumeId.test(volume) || localDocker()('volume', 'inspect', '--format',
      '{{index .Labels "aura.playground.restore"}}', volume) !== name)
    throw Error('Check the restored workspace volume.');
  return volume;
}

function settings(docker, container, password) {
  const port = docker('port', container, '5432/tcp').match(/^127\.0\.0\.1:(\d+)$/)?.[1];
  if (!port) throw Error('The database must listen only on loopback.');
  return { AURA_PG_PORT: port, AURA_PG_USER: 'aura', AURA_PG_DATABASE: 'aura', AURA_PG_PASSWORD: password };
}

// Backup can only observe a running instance. Never start or initialize a
// database just because the source name or Docker context was mistyped.
export function runningDatabase(name) {
  const docker = localDocker();
  const mount = docker('inspect', '--type', 'container', '--format',
    '{{range .Mounts}}{{if eq .Destination "' + data + '"}}{{.Name}}{{end}}{{end}}', instance(name));
  if (mount !== volumeFor(name)) throw Error('The running workspace volume does not match.');
  return settings(docker, instance(name), secret(passwordFile(name)));
}

export function persistentDatabase(name) {
  if (!name) {
    mkdirSync(workspaceFolder(), { recursive: true, mode: 0o700 });
    try {
      writeFileSync(passwordFile(), randomUUID(), { flag: 'wx', mode: 0o600 });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
  return localDatabase(secret(passwordFile(name)), { name, volume: volumeFor(name) });
}

// Reserve the name exclusively and allocate a Docker-generated volume.
// Only a committed restore publishes the volume ID for subsequent starts.
export async function restoreDatabase(name, restore) {
  const folder = workspaceFolder(name);
  const password = randomUUID();
  const docker = localDocker(password);
  mkdirSync(dirname(folder), { recursive: true, mode: 0o700 });
  mkdirSync(folder, { mode: 0o700 });
  let volume;
  try {
    writeFileSync(passwordFile(name), password, { flag: 'wx', mode: 0o600 });
    volume = docker('volume', 'create', '--label', 'aura.playground.restore=' + name);
    if (!volumeId.test(volume)) throw Error('Unexpected volume ID.');
    const database = localDatabase(password, { name, volume });
    try {
      await restore(await database.ready());
    } finally {
      database.stop();
    }
    writeFileSync(volumeFile(name), volume, { flag: 'wx', mode: 0o600, flush: true });
  } catch (error) {
    // Remove only resources allocated in this attempt. Never touch the
    // original instance or any previously completed recovery.
    if (volumeId.test(volume)) docker('volume', 'rm', volume);
    try { unlinkSync(passwordFile(name)); } catch {}
    try { rmdirSync(folder); } catch {}
    throw error;
  }
}

export function localDatabase(password, { name, volume } = {}) {
  const docker = localDocker(password);
  const storage = volume ? ['--name', instance(name), '-v', volume + ':' + data] : [];
  const container = docker('run', '--pull=never', '-d', '--rm', ...storage,
    '-p', '127.0.0.1::5432', '-e', 'POSTGRES_PASSWORD', '-e', 'POSTGRES_DB=aura',
    '-e', 'POSTGRES_USER=aura', 'postgres:17-alpine');
  async function ready() {
    for (let attempt = 0; ; attempt++) {
      try {
        docker('exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'aura');
        break;
      } catch (error) {
        if (attempt >= 45) throw error;
        await delay(300);
      }
    }
    return settings(docker, container, password);
  }
  return {
    ready,
    restart: () => docker('restart', container),
    stop: () => docker('stop', container),
  };
}
