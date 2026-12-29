// Exercise the published protocol from a different working directory with
// no inherited workspace credentials or host-specific integrations.
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

export async function connectReader(t, profile, name = 'demo-mcp') {
  const client = new Client({ name, version: '1.0' }, { capabilities: {} });
  const transport = new StdioClientTransport({
    command: process.execPath, args: [resolve(import.meta.dirname, 'server.ts')], cwd: tmpdir(),
    env: profile ? { AURA_MCP_PROFILE: profile } : {}, stderr: 'pipe',
  });
  let log = '';
  transport.stderr.on('data', chunk => { log += chunk; });
  t.after(() => client.close());
  await client.connect(transport);
  return {
    client, log: () => log, call: (name, args = {}) => client.callTool({ name, arguments: args }),
    read: async uri => JSON.parse((await client.readResource({ uri })).contents[0].text),
  };
}
