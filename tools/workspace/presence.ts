import type postgres from 'postgres';
import { validSlug } from '../../site/lib/playground/document.ts';
import { fail, validId } from './validation.ts';
import type { Heartbeat, Activity } from '../../site/lib/playground/collaboration.ts';

type Visit = Heartbeat & { identity: string; expires: number; design: string; membership: string };
type Access = { identity: string; workspaceId: string };

// Presence belongs to this running service. Nothing here is part of a
// workspace revision, a backup, a client grant or a shared browser draft.
export function localPresence(now = Date.now) {
  const visits = new Map<string, Visit>();
  const expire = () => {
    for (const [key, item] of visits) if (item.expires <= now()) visits.delete(key);
  };
  const timer = setInterval(expire, 12000).unref();
  async function update(tx: postgres.TransactionSql, access: Access, feature: string, id: string, input: Heartbeat): Promise<Activity> {
    if (!validSlug(feature) || !validSlug(id) || !validId(input?.tab) ||
        !['editing', 'viewing', 'leave'].includes(input.mode) ||
        Object.keys(input).some(k => k !== 'tab' && k !== 'mode'))
      fail(400, 'Check the open design and tab.');
    const [latest] = await tx<{ revision: string; number: number; author: string }[]>`
      select revision, number, author from aura_workspace.revision
      where feature = ${feature} and design = ${id} order by number desc limit 1`;
    if (!latest) fail(404, 'Choose a saved design.');
    const members = await tx<{ identity: string; stamp: string }[]>`
      select identity, xmin::text as stamp from aura_workspace.membership
      where workspace_id = ${access.workspaceId} and member_role = 'author'`;
    const authors = new Map(members.map(m => [m.identity, m.stamp]));
    const { identity } = access;
    const membership = authors.get(identity);
    if (!membership) fail(403, 'Author access required.');
    expire();
    const design = feature + '/' + id;
    const key = JSON.stringify([identity, input.tab]);
    if (input.mode === 'leave') {
      if (visits.get(key)?.design === design) visits.delete(key);
    } else {
      if (visits.size >= 256 && !visits.has(key)) fail(429, 'Too many tabs are open.');
      visits.set(key, { identity, ...input, design, membership, expires: now() + 12000 });
    }
    const others: Activity['others'] = [];
    for (const [k, visit] of visits) {
      if (authors.get(visit.identity) !== visit.membership) visits.delete(k);
      else if (k !== key && visit.design === design)
        others.push({ identity: visit.identity, editing: visit.mode === 'editing' });
    }
    return { ...latest, others };
  }
  return { update, close() { clearInterval(timer); visits.clear(); } };
}
