// A proposal permit is intentionally distinct from an action share.
// Unsaved alternatives live only as bounded operations in the serving process.
// A client can never address a feature, saved design, decision or other permit.
import { randomUUID } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import type postgres from 'postgres';
import type { Recipient } from '../../site/lib/playground/context-contract.ts';
import type { ClientRequest, Permit, PermitPreview, PermitRequest, ProposalAccess, Submission } from '../../site/lib/playground/proposal-contract.ts';
import { applyProposal, operationNames } from '../../site/lib/playground/proposal-operations.ts';
import { deserialize, format, limit, validate, type Document } from '../../site/lib/playground/document.ts';
import { designFindings } from '../../site/lib/playground/findings.ts';
import type { Domain } from '../../site/lib/playground/provenance.ts';
import type { Entry, Snapshot } from './client-access.ts';
import { fail, fingerprint, loadDomain, rendererVersion, valid, validId } from './validation.ts';

type Tx = postgres.TransactionSql;
type Author = { workspaceId: string; identity: string };
type Binding = (author: Author, id: string) => string | undefined;
type Current = (tx: Tx) => Promise<{
  entries: Entry[]; binding: Binding; authenticate(headers: IncomingHttpHeaders): Entry | undefined;
}>;
type Session = {
  permit: Permit; author: Author; stamp: string; timer: NodeJS.Timeout;
  document: Document; domain: string | null; renderer: string; domainVersion: string;
  draft: string; operations: unknown[]; submitted?: string; busy?: boolean;
  receipts: Map<string, { digest: string; draft: string; length: number }>;
};
const who = ({ id, identity, client, organization }: Entry): Recipient => ({ id, identity, client, organization });
const exact = (input: object, keys: string[]) => input && Object.keys(input).length === keys.length &&
  keys.every(key => Object.hasOwn(input, key));
const active = (s: Session, author: Author) => s.author.workspaceId === author.workspaceId && s.author.identity === author.identity;
const invalid = () => fail(400, 'Check the operation, arguments and draft ID.');
const conflict = () => fail(409, 'Check the current draft and retry with its latest ID.');

function payload(document: Document, revision: string, provider?: Domain): PermitPreview['payload'] {
  const { design, scenarios } = deserialize(document);
  const findings = designFindings(design, scenarios, provider);
  // No provider internals, transient runtime or feedback. Bound the report
  // separately from the document so a large design stays inspectable.
  const items = findings.slice(0, 40).map(({ id, key, message, split, point }) =>
    ({ id: id.slice(0, 160), key, message: message.slice(0, 384), split, point }));
  return { document, revision, checks: { count: findings.length, items } };
}

export function proposalAccess(snapshot: Snapshot, current: Current) {
  const pending = new Map<string, Session>(), permitted = new Map<string, Session>();
  const maps = [pending, permitted];
  function discard(map: Map<string, Session>, id: string) {
    const session = map.get(id);
    if (session) clearTimeout(session.timer);
    map.delete(id);
  }
  function check(binding: Binding) {
    for (const map of maps) for (const [id, s] of map) {
      if (Date.parse(s.permit.expiresAt) <= Date.now() || s.stamp !== binding(s.author, id)) discard(map, id);
    }
  }
  function close() {
    for (const map of maps) for (const id of map.keys()) discard(map, id);
  }
  async function list(tx: Tx, author: Author): Promise<ProposalAccess> {
    const { entries, binding } = await current(tx);
    return {
      recipients: entries.filter(e => e.proposals && binding(author, e.id)).map(who),
      permits: structuredClone([...permitted.values()].filter(s => active(s, author)).map(s => s.permit)),
    };
  }
  async function preview(tx: Tx, author: Author, input: PermitRequest): Promise<PermitPreview> {
    if (!exact(input, ['recipient', 'minutes', 'feature', 'id', 'revision']) || !validId(input.revision) ||
        ![5, 15, 30].includes(input.minutes)) fail(400, 'Choose a saved revision, recipient and time.');
    const { recipient, minutes, ...base } = structuredClone(input);
    const { document, domain, number } = await snapshot(tx, base.feature, base.id, base.revision);
    const { provider, domainVersion } = await loadDomain(domain, true);
    const renderer = rendererVersion();
    if (!renderer) fail(409, 'Build the Gallery before proposing changes.');
    const data = payload(document, base.revision, provider);
    const { entries, binding } = await current(tx);
    const entry = entries.find(e => e.proposals && e.id === recipient);
    const stamp = binding(author, recipient);
    if (!entry || !stamp) fail(403, 'This proposal recipient is unavailable.');
    if (permitted.has(recipient)) fail(409, 'Revoke the existing proposal access first.');
    discard(pending, recipient);
    const expiresAt = new Date(Date.now() + minutes * 60000).toISOString();
    const permit: Permit = { id: randomUUID(), base, recipient: who(entry), expiresAt, name: document.name, number };
    const timer = setTimeout(() => {
      for (const map of maps) if (map.get(recipient)?.permit === permit) discard(map, recipient);
    }, minutes * 60000).unref();
    pending.set(recipient, { permit, author, stamp, timer, document, domain, domainVersion, renderer,
      draft: randomUUID(), operations: [], receipts: new Map() });
    return structuredClone({ preview: permit.id, permit, payload: data, operations: operationNames });
  }

  function find(map: Map<string, Session>, author: Author, id: string) {
    return [...map.values()].find(s => s.permit.id === id && active(s, author));
  }
  async function approve(tx: Tx, author: Author, input: { preview: string }) {
    if (!exact(input, ['preview']) || !validId(input.preview)) fail(400, 'Choose an exact proposal preview.');
    await current(tx);
    const s = find(pending, author, input.preview);
    if (!s) fail(409, 'Preview this access again.');
    pending.delete(s.permit.recipient.id);
    permitted.set(s.permit.recipient.id, s);
    return structuredClone(s.permit);
  }
  async function revoke(tx: Tx, author: Author, input: { id: string }) {
    if (!exact(input, ['id']) || !validId(input.id)) fail(400, 'Choose one proposal permit.');
    await current(tx);
    const s = find(permitted, author, input.id);
    if (!s) fail(409, 'This proposal permit is no longer active.');
    discard(permitted, s.permit.recipient.id);
    return { revoked: true };
  }
  async function canPropose(tx: Tx, author: Author, id: string) {
    await current(tx);
    return !!find(permitted, author, id);
  }

  async function propose(tx: Tx, headers: IncomingHttpHeaders, input: ClientRequest,
      submit: (submission: Submission) => Promise<void>) {
    const entry = (await current(tx)).authenticate(headers);
    const s = entry?.proposals && permitted.get(entry.id);
    if (!s) fail(403, 'No proposal access.');
    if (s.busy) return conflict();
    s.busy = true;
    try {
      const { permit, document, renderer, domainVersion } = s;
      const domain = await loadDomain(s.domain, true);
      if (domainVersion !== domain.domainVersion || renderer !== rendererVersion()) return conflict();
      if (!await canPropose(tx, s.author, permit.id)) fail(403, 'No proposal access.');
      const build = (ops: unknown[]) => {
        if (!ops.length) return document;
        if (ops.length > 64 || Buffer.byteLength(JSON.stringify(ops)) > 128 * 1024) return invalid();
        const candidate = validate(applyProposal(document, ops));
        if (Buffer.byteLength(format(candidate)) > limit) return invalid();
        return candidate;
      };
      const result = (doc: Document, draft: string, submitted = false) => structuredClone({ draft, submitted,
        ...payload(doc, permit.base.revision, domain.provider) });
      if (input?.action === 'inspect' && exact(input, ['action'])) return result(build(s.operations), s.draft, !!s.submitted);
      if (!input || input.action === 'inspect' || !validId(input.requestId) || !validId(input.draft)) return invalid();
      const key = input.requestId.toLowerCase();
      const digest = fingerprint([input]);
      const prior = s.receipts.get(key);
      if (prior) {
        if (prior.digest !== digest) return conflict();
        return result(build(s.operations.slice(0, prior.length)), prior.draft);
      }
      if (input.draft !== s.draft || (s.submitted && s.submitted !== digest)) return conflict();
      if (input.action === 'apply' && exact(input, ['action', 'requestId', 'draft', 'operations']) &&
          Array.isArray(input.operations) && input.operations.length) {
        const operations = s.operations.concat(structuredClone(input.operations));
        const draft = randomUUID();
        // Validate the complete replay and checks before advancing the draft.
        const output = result(build(operations), draft);
        s.operations = operations;
        s.draft = draft;
        s.receipts.set(key, { digest, draft, length: operations.length });
        return output;
      }
      if (input.action !== 'submit' || !exact(input, ['action', 'requestId', 'draft', 'title']) ||
          !valid(input.title, 120) || !s.operations.length) return invalid();
      // A lost commit acknowledgement retries the durable, idempotent insert.
      await submit(structuredClone({ permit, renderer, domainVersion, title: input.title.trim(),
        author: s.author.identity, workspaceId: s.author.workspaceId, requestId: key,
        operations: s.operations, document: build(s.operations) }));
      s.submitted = digest;
      return { submitted: true, proposal: permit.id };
    } finally { s.busy = false; }
  }

  return { check, close, api: {
    proposalAccess: list, previewProposal: preview, permitProposal: approve, revokeProposal: revoke, canPropose, propose,
  } };
}
