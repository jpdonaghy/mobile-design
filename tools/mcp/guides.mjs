// The local server release pins the portable instructions it may publish.
// A contributor can edit a skill privately without publishing it on restart.
import { createHash } from 'node:crypto';
import { closeSync, constants, openSync, readFileSync } from 'node:fs';
import approved from './guides.json' with { type: 'json' };

export function publishedGuide(folder, root = new URL('../../', import.meta.url)) {
  if (!Object.hasOwn(approved, folder)) return;
  const source = 'skills/' + folder + '/SKILL.md';
  try {
    const file = openSync(new URL(source, root), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const content = readFileSync(file, 'utf8');
      const hash = createHash('sha256').update(content).digest('hex');
      if (hash === approved[folder]) return { source, revision: 'sha256:' + hash, content };
    } finally { closeSync(file); }
  } catch { /* Missing or unsafe instructions are never returned. */ }
}
