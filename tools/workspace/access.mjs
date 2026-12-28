// Local development identities. The store alone decides what each may do.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

function provision(identity) {
  const folder = join(homedir(), '.local', 'share', 'aura-playground');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const path = join(folder, identity + '.key');
  try {
    writeFileSync(path, randomBytes(32).toString('base64url'), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  return readFileSync(path, 'utf8').trim();
}

export function localKeys() {
  return {
    AURA_WORKSPACE_AUTHOR_KEY: process.env.AURA_WORKSPACE_AUTHOR_KEY ?? provision('author'),
    AURA_WORKSPACE_REVIEWER_KEY: process.env.AURA_WORKSPACE_REVIEWER_KEY ?? provision('reviewer'),
  };
}

export function identifyLocal({ AURA_WORKSPACE_AUTHOR_KEY: author, AURA_WORKSPACE_REVIEWER_KEY: reviewer }) {
  if (!author || !reviewer || author === reviewer || ![author, reviewer].every(key => /^[\w-]{32,128}$/.test(key)))
    throw Error('Provide two distinct, randomly generated local workspace keys.');
  const identities = [['local', Buffer.from('Bearer ' + author)], ['reviewer', Buffer.from('Bearer ' + reviewer)]];
  return authorization => {
    const supplied = Buffer.from(authorization ?? '');
    return identities.find(([, key]) => supplied.length === key.length && timingSafeEqual(supplied, key))?.[0];
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const role = process.argv[2];
  if (!['author', 'reviewer'].includes(role)) throw Error('Choose author or reviewer.');
  const keys = localKeys();
  identifyLocal(keys);
  console.log(role === 'author' ? keys.AURA_WORKSPACE_AUTHOR_KEY : keys.AURA_WORKSPACE_REVIEWER_KEY);
}
