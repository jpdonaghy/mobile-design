// Grants belong to this service instance, never the DB, a backup or a design.
// A preview freezes the actual result. Approval can only accept its opaque ID,
// and the reader has no parameters with which to change the selection.
import { randomUUID, timingSafeEqual } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import type postgres from 'postgres';
import type { Document } from '../../site/lib/playground/document.ts';
import type { Grant, Payload, Recipient, SharePreview, ShareRequest, Sharing } from '../../site/lib/playground/context-contract.ts';
import { proposalAccess } from './proposal-access.ts';
import { actionContext, checkScope } from './action-context.ts';
import { clientDigest, registrations } from './client.mjs';
import { fail, fingerprint, validId } from './validation.ts';

type Tx = postgres.TransactionSql;
type Author = { workspaceId: string; identity: string };
type Member = Author & { role: string; version: string };
export type Entry = Recipient & { digest: string; proposals?: true };
type Share = {
  grant: Grant; payload: Payload; author: Author; binding: string;
  expires: number; timer: NodeJS.Timeout;
};
export type Snapshot = (tx: Tx, feature: string, id: string, revision: string) =>
  Promise<{ document: Document; domain: string | null; number: number }>;

function recipient({ id, identity, organization, client }: Entry): Recipient {
  return { id, identity, organization, client };
}

export function clientAccess(file: string | undefined, snapshot: Snapshot, password: string) {
  const pending = new Map<string, Share>(), active = new Map<string, Share>();
  const reserved = [password, process.env.AURA_WORKSPACE_AUTHOR_KEY, process.env.AURA_WORKSPACE_REVIEWER_KEY,
    process.env.AURA_WORKSPACE_COLLABORATOR_KEY]
    .filter(Boolean).map(clientDigest);

  function discard(map: Map<string, Share>, id: string) {
    const share = map.get(id);
    if (share) clearTimeout(share.timer);
    map.delete(id);
  }

  const proposals = proposalAccess(snapshot, current);
  function close() {
    proposals.close();
    for (const map of [pending, active]) for (const id of map.keys()) discard(map, id);
  }

  async function current(tx: Tx) {
    // Lock both current memberships through the operation. xmin distinguishes
    // a fresh or changed membership even if a removed identity is added back.
    const members = await tx<Member[]>`
      select workspace_id as "workspaceId", identity, member_role as role, xmin::text as version
      from aura_workspace.membership order by identity for share`;
    const member = (identity: string) => members.find(m => m.identity === identity);
    let entries: Entry[];
    try {
      entries = registrations(file);
      if (entries.some(e => reserved.includes(e.digest))) throw Error();
    } catch {
      close();
      fail(503, 'Check the private client registrations with the local operator.');
    }
    function binding(author: Author, id: string) {
      const entry = entries.find(e => e.id === id);
      const owner = member(author.identity), reader = entry && member(entry.identity);
      if (entry && owner?.role === 'author' && owner.workspaceId === author.workspaceId &&
          reader?.workspaceId === author.workspaceId) return fingerprint([owner, reader, entry]);
    }
    for (const map of [pending, active]) {
      for (const [id, share] of map)
        if (share.expires <= Date.now() || share.binding !== binding(share.author, id)) discard(map, id);
    }
    proposals.check(binding);
    function authenticate(headers: IncomingHttpHeaders) {
      const token = /^Bearer ([\w-]{43})$/.exec(headers.authorization ?? '')?.[1];
      const entry = entries.find(e => e.id === headers['x-aura-client-id']);
      if (file && token && entry && entry.client === headers['x-aura-client'] &&
          timingSafeEqual(Buffer.from(entry.digest), Buffer.from(clientDigest(token)))) return entry;
    }
    return { entries, binding, authenticate };
  }

  async function list(tx: Tx, author: Author): Promise<Sharing> {
    if (!file) return { recipients: [], grants: [] };
    const { entries, binding } = await current(tx);
    return {
      recipients: entries.filter(e => !e.proposals && binding(author, e.id)).map(recipient),
      grants: structuredClone([...active.values()].filter(s => s.author.identity === author.identity).map(s => s.grant)),
    };
  }

  async function preview(tx: Tx, author: Author, input: ShareRequest): Promise<SharePreview> {
    if (!file || ![5, 15, 30].includes(input?.minutes) || typeof input.recipient !== 'string')
      fail(400, 'Choose a registered recipient and a duration.');
    const { recipient: id, minutes, ...scope } = structuredClone(input);
    checkScope(scope);
    const { feature, id: design, revision } = scope.side;
    const { document, domain, number } = await snapshot(tx, feature, design, revision);
    const { payload, label } = await actionContext(scope, document, domain, number);
    const { entries, binding } = await current(tx);
    const entry = entries.find(e => e.id === id);
    const stamp = binding(author, id);
    if (!entry || entry.proposals || !stamp) fail(403, 'This recipient is unavailable.');
    if (active.has(id)) fail(409, 'Revoke the current share for this recipient first.');
    discard(pending, id);
    const expires = Date.now() + minutes * 60000;
    const grant = { id: randomUUID(), label, recipient: recipient(entry), expiresAt: new Date(expires).toISOString(), scope };
    const timer = setTimeout(() => {
      for (const map of [pending, active]) if (map.get(id)?.grant === grant) discard(map, id);
    }, minutes * 60000).unref();
    pending.set(id, { grant, payload, author, binding: stamp, expires, timer });
    return structuredClone({ preview: grant.id, label, recipient: grant.recipient, expiresAt: grant.expiresAt, payload });
  }

  async function approve(tx: Tx, author: Author, input: { preview: string }) {
    if (!file || !validId(input?.preview) || Object.keys(input).length !== 1) fail(400, 'Choose an exact preview.');
    await current(tx);
    const share = [...pending.values()].find(s => s.grant.id === input.preview && s.author.identity === author.identity);
    if (!share) fail(409, 'That preview is no longer current. Preview again.');
    const id = share.grant.recipient.id;
    pending.delete(id);
    active.set(id, share);
    return structuredClone(share.grant);
  }

  async function revoke(tx: Tx, author: Author, input: { id: string }) {
    if (!file || !validId(input?.id) || Object.keys(input).length !== 1) fail(400, 'Choose an active share.');
    await current(tx);
    const share = [...active.values()].find(s => s.grant.id === input.id && s.author.identity === author.identity);
    if (!share) fail(409, 'That share is no longer active.');
    discard(active, share.grant.recipient.id);
    return { revoked: true };
  }

  async function read(tx: Tx, headers: IncomingHttpHeaders) {
    const { authenticate } = await current(tx);
    const entry = authenticate(headers);
    const share = entry && !entry.proposals && active.get(entry.id);
    if (share) return structuredClone(share.payload);
    fail(403, 'No active share.');
  }

  return { enabled: Boolean(file), list, preview, approve, revoke, read, close, ...proposals.api };
}
