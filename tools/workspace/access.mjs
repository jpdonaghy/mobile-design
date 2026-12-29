// Local development identities. The store alone decides what each may do.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { commandOptions, validName, workspaceFolder } from './settings.mjs';

function provision(folder, identity) {
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const path = join(folder, identity + '.key');
  try {
    writeFileSync(path, randomBytes(32).toString('base64url'), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  return readFileSync(path, 'utf8').trim();
}

export function localKeys(name) {
  const nativeCopy = !name && process.env.AURA_WORKSPACE_COPY;
  if (nativeCopy && !validName(nativeCopy)) throw Error('Use a short lowercase name for the restored workspace.');
  const folder = nativeCopy ? join(workspaceFolder(), 'native', nativeCopy) : workspaceFolder(name);
  // A restored copy shares the source workspace ID. Always give it its
  // own browser credentials, even in a shell configured for the original.
  if (name && !existsSync(join(folder, 'pg17.volume')))
    throw Error('No completed restore with that name. Check --name.');
  const env = name || nativeCopy ? {} : process.env;
  return {
    AURA_WORKSPACE_AUTHOR_KEY: env.AURA_WORKSPACE_AUTHOR_KEY ?? provision(folder, 'author'),
    AURA_WORKSPACE_REVIEWER_KEY: env.AURA_WORKSPACE_REVIEWER_KEY ?? provision(folder, 'reviewer'),
    AURA_WORKSPACE_COLLABORATOR_KEY: env.AURA_WORKSPACE_COLLABORATOR_KEY ?? provision(folder, 'collaborator'),
  };
}

export function identifyLocal({ AURA_WORKSPACE_AUTHOR_KEY: author, AURA_WORKSPACE_REVIEWER_KEY: reviewer,
  AURA_WORKSPACE_COLLABORATOR_KEY: collaborator }) {
  const keys = collaborator === undefined ? [author, reviewer] : [author, reviewer, collaborator];
  if (new Set(keys).size !== keys.length || !keys.every(key => key && /^[\w-]{32,128}$/.test(key)))
    throw Error('Provide distinct, randomly generated local workspace keys.');
  const identities = [['local', Buffer.from('Bearer ' + author)], ['reviewer', Buffer.from('Bearer ' + reviewer)]];
  if (collaborator) identities.push(['collaborator', Buffer.from('Bearer ' + collaborator)]);
  return authorization => {
    const supplied = Buffer.from(authorization ?? '');
    return identities.find(([, key]) => supplied.length === key.length && timingSafeEqual(supplied, key))?.[0];
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { name, positionals: [role] } = commandOptions(1, true);
  if (!['author', 'reviewer', 'collaborator'].includes(role)) throw Error('Choose author, collaborator or reviewer.');
  const keys = localKeys(name);
  identifyLocal(keys);
  console.log(keys['AURA_WORKSPACE_' + role.toUpperCase() + '_KEY']);
}
