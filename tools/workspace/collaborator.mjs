// Explicit operator action. Never add or reinstate an author at startup.
import { commandOptions, databaseSettings } from './settings.mjs';
import { workspaceDatabase } from '../workspace-store.ts';

const { local, name, positionals: [action] } = commandOptions(1);
if (!['enable', 'disable'].includes(action))
  throw Error('Choose enable or disable for the second local author.');
const env = local ? (await import('./local-database.mjs')).runningDatabase(name) : process.env;
const sql = workspaceDatabase(databaseSettings(env));
try {
  if (action === 'enable') {
    const [granted] = await sql`insert into aura_workspace.membership (workspace_id, identity, member_role)
      select id, 'collaborator', 'author' from aura_workspace.workspace
      on conflict do nothing returning identity`;
    if (!granted) throw Error('That identity already has a membership. Check the existing grant.');
    console.log('Second author enabled. Use npm run workspace:key -- collaborator' + (name ? ' --name ' + name : '') + ' in a separate browser profile.');
  } else {
    const [removed] = await sql`delete from aura_workspace.membership
      where identity = 'collaborator' and member_role = 'author' returning identity`;
    console.log(removed ? 'Second author access removed.' : 'No second author grant found.');
  }
} finally {
  await sql.end();
}
