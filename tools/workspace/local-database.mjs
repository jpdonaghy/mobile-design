// Optional local runner. A native installation uses the same service and
// migrations without loading this module. No registry or remote daemon.
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

export function localDatabase(password, { persistent = false } = {}) {
  const docker = (...args) => execFileSync('docker', args, {
    encoding: 'utf8', env: { ...process.env, POSTGRES_PASSWORD: password },
  }).trim();
  const endpoint = process.env.DOCKER_HOST || docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}');
  if (!endpoint.startsWith('unix://') || (process.env.DOCKER_CONTEXT && process.env.DOCKER_HOST))
    throw Error('Choose a local Docker context for the workspace.');
  // Only the persistent runner names a volume. Docker retains that volume
  // across exits. A second instance cannot open the running cluster.
  const storage = persistent
    ? ['--name', 'aura-playground-local', '-v', 'aura-playground-pg17:/var/lib/postgresql/data']
    : [];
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
    return {
      AURA_PG_PORT: docker('port', container, '5432/tcp').split(':').at(-1),
      AURA_PG_USER: 'aura', AURA_PG_DATABASE: 'aura', AURA_PG_PASSWORD: password,
    };
  }
  return {
    ready,
    restart: () => docker('restart', container),
    stop: () => docker('stop', container),
  };
}
