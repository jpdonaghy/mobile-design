// CLI and dev service share the same loopback PostgreSQL settings.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

export function databaseSettings(env = process.env) {
  return {
    port: Number(env.AURA_PG_PORT ?? 55432),
    database: env.AURA_PG_DATABASE ?? 'aura',
    username: env.AURA_PG_USER ?? 'aura',
    password: env.AURA_PG_PASSWORD,
  };
}

export function workspaceFolder(name) {
  const root = join(homedir(), '.local', 'share', 'aura-playground');
  return name ? join(root, 'restored', name) : root;
}

export const validName = name => /^[a-z][a-z0-9-]{0,31}$/.test(name);

// Reject ambiguous destinations, including repeated or empty --name flags.
export function commandOptions(count, key = false) {
  const options = { name: { type: 'string', multiple: true } };
  if (!key) options['local-db'] = { type: 'boolean' };
  const { values, positionals } = parseArgs({ allowPositionals: true, options });
  const local = values['local-db'] ?? false;
  const name = values.name?.[0];
  if (positionals.length !== count || (values.name && (values.name.length > 1 ||
      !validName(name) || (!local && !key))))
    throw Error('Check the arguments. Use a short lowercase name for a restored local database.');
  return { local, name, positionals };
}
