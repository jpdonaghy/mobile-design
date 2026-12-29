import { deserialize, documentVersion, format, limit, validate, type Document } from './document.ts';
import { designFindings } from './findings.ts';
import type { Finding } from './checks.ts';
import type { Domain } from './provenance.ts';
import type { Layer } from './catalog.ts';
import { entries, placementProblem, screenLimit } from './model.ts';

export type Heartbeat = { tab: string; mode: 'viewing' | 'editing' | 'leave' };
export type Activity = {
  revision: string; number: number; author: string; others: { identity: string; editing: boolean }[];
};
export type Conflict = { path: string; base: unknown; mine: unknown; latest: unknown };
export type PickSide = 'mine' | 'latest';

export function sameContent(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) &&
    sameContent((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

type Entity = { id: string; label?: string; name?: string };
const label = (v: Entity) => v.label || v.name || v.id;
const byId = <T extends Entity>(items: T[]) => new Map(items.map(item => [item.id, item]));
const ids = (items: Entity[]) => items.map(item => item.id);

// An item changed order if it crossed an existing sibling. New insertions
// and simple index shifts caused by removals are not moves.
function reordered(base: Entity[], items: Entity[]) {
  const position = new Map(base.map((v, i) => [v.id, i]));
  const kept = ids(items).filter(id => position.has(id));
  const moved = new Set<string>();
  let max = -1, min = base.length;
  for (const id of kept) {
    const n = position.get(id)!;
    if (n < max) moved.add(id);
    max = Math.max(max, n);
  }
  for (const id of kept.reverse()) {
    const n = position.get(id)!;
    if (n > min) moved.add(id);
    min = Math.min(min, n);
  }
  return moved;
}

function tree(doc: Document) {
  return new Map(entries([...doc.layouts.phone, ...doc.layouts.split]).map(e =>
    [e.item.id, { parent: e.parents.at(-1)?.id, item: e.item }]));
}

// A move appears as a removal and an insertion under different parents.
// Resolving only one end can resurrect a deletion or duplicate a subtree.
function movedConflict(base: Document, mine: Document, latest: Document) {
  const own = tree(mine), saved = tree(latest);
  for (const [id, original] of tree(base)) {
    const m = own.get(id), l = saved.get(id);
    if (m?.parent === l?.parent) continue;
    if ((m && l && m.parent !== original.parent && l.parent !== original.parent) ||
        (m && m.parent !== original.parent && !sameContent(l?.item, original.item)) ||
        (l && l.parent !== original.parent && !sameContent(m?.item, original.item)))
      return '“' + label(original.item) + '” moved while another editor changed or removed it.';
  }
}

function problems(doc: Document) {
  const issues = new Map<string, string>();
  for (const page of [...doc.layouts.phone, ...doc.layouts.split]) {
    const nodes = entries([page]);
    if (nodes.length > screenLimit) issues.set(page.id, 'A screen supports up to ' + screenLimit + ' layers.');
    for (const parent of nodes) {
      const { type, children } = parent.item;
      if ((type === 'milestones' || type === 'steps') && (children?.length ?? 0) > 7)
        issues.set(parent.item.id, 'A list or form supports up to seven steps.');
      for (const child of children ?? []) {
        const issue = placementProblem(parent, child);
        if (issue) issues.set(parent.item.id + '/' + child.id, issue);
      }
    }
  }
  return issues;
}

// Three saved-format documents, never live Preview state. The caller must
// review the result and use an ordinary conditional save against latest.
export function combineEdits(base: Document, mine: Document, latest: Document, choices: PickSide[] = [], domain?: Domain):
    { conflicts: Conflict[]; unresolved: number; document?: Document; blocked?: string; findings?: Finding[] } {
  const conflicts: Conflict[] = [];
  let unresolved = 0;
  const moved = movedConflict(base, mine, latest);
  if (moved) return { conflicts, unresolved, blocked: moved };
  function decide<T>(path: string, b: T, m: T, l: T): T {
    const choice = choices[conflicts.length];
    conflicts.push({ path, base: b, mine: m, latest: l });
    if (!choice) unresolved++;
    return choice === 'mine' ? m : l;
  }
  function merge<T>(path: string, b: T, m: T, l: T, both?: () => T): T {
    if (sameContent(b, m) || sameContent(m, l)) return l;
    if (sameContent(b, l)) return m;
    return both ? both() : decide(path, b, m, l);
  }

  function list<T extends Entity>(path: string, b: T[], m: T[], l: T[],
      edit?: (path: string, b: T, m: T, l: T) => T): T[] {
    return merge(path, b, m, l, () => {
      const original = byId(b), local = byId(m), saved = byId(l);
      // Only compare the order of items retained on both sides. Insertions
      // follow their own preceding sibling, even if the other editor sorted.
      const common = (items: T[]) => ids(items).filter(k => original.has(k) && local.has(k) && saved.has(k));
      const localMoves = reordered(b, m), otherMoves = reordered(b, l);
      const order = merge(path + ' · order', common(b), common(m), common(l));
      const labels = new Map<string, number>();
      for (const item of b) labels.set(label(item), (labels.get(label(item)) ?? 0) + 1);
      const items = new Map<string, T>();
      for (const key of new Set([...original.keys(), ...saved.keys(), ...local.keys()])) {
        const old = original.get(key), own = local.get(key), other = saved.get(key);
        const location = old && labels.get(label(old))! > 1 ? ' · item ' + (b.indexOf(old) + 1) : '';
        const name = path + ' / ' + label(old ?? own ?? other!) + location;
        const movedAndRemoved = (!other && localMoves.has(key)) || (!own && otherMoves.has(key));
        const next = movedAndRemoved ? decide(name + ' · moved or removed', old, own, other)
          : merge(name, old, own, other, old && own && other && edit ? () => edit(name, old, own, other) : undefined);
        if (next) items.set(key, next);
      }
      const extra = new Map<string, string[]>();
      const commonIds = new Set(order), placed = new Set(order);
      for (const seq of [l, m]) {
        let anchor = '';
        for (const key of ids(seq)) {
          if (!items.has(key)) continue;
          if (commonIds.has(key)) anchor = key;
          else if (!placed.has(key)) {
            if (!extra.has(anchor)) extra.set(anchor, []);
            extra.get(anchor)!.push(key);
            placed.add(key);
          }
        }
      }
      return ['', ...order].flatMap(k => [...(k ? [k] : []), ...extra.get(k) ?? []]).map(k => items.get(k)!);
    });
  }

  function layer(path: string, b: Layer, m: Layer, l: Layer): Layer {
    const { children: bc, ...start } = b;
    const { children: mc, ...own } = m;
    const { children: lc, ...saved } = l;
    // An action's trigger, guard, target, effects and text form one decision.
    // Do not splice a different author's effect onto a changed guard.
    const settings = merge(path, start, own, saved);
    if (!bc && !mc && !lc) return settings;
    const children = list(path, bc ?? [], mc ?? [], lc ?? [], layer);
    return { ...settings, children };
  }
  const pages = (layout: 'phone' | 'split', path: string) =>
    list(path, base.layouts[layout], mine.layouts[layout], latest.layouts[layout], layer);

  const result: Document = {
    version: 1,
    name: merge('Design name', base.name, mine.name, latest.name),
    layouts: { phone: pages('phone', 'Phone'), split: pages('split', 'Duo') },
    tables: list('Data', base.tables, mine.tables, latest.tables, (path, b, m, l) => {
      const fields = list(path + ' / Fields', b.fields, m.fields, l.fields);
      const rows = list(path, b.rows, m.rows, l.rows, (row, old, own, saved) => {
        const keys = new Set([...Object.keys(old.cells), ...Object.keys(own.cells), ...Object.keys(saved.cells)]);
        const cells = Object.fromEntries([...keys].flatMap(k => {
          const text = merge(row + ' / ' + (fields.find(f => f.id === k)?.name ?? k),
            old.cells[k], own.cells[k], saved.cells[k]);
          return text === undefined ? [] : [[k, text]];
        }));
        return { id: old.id, cells };
      });
      return { id: b.id, name: merge(path + ' / Name', b.name, m.name, l.name), fields, rows };
    }),
    // Saved copies have no distinct identity. Repeated IDs are legitimate.
    parts: merge('Saved copies', base.parts, mine.parts, latest.parts),
    scenarios: merge('Scenarios', base.scenarios, mine.scenarios, latest.scenarios),
  };
  const roles = list('Roles', base.roles ?? [], mine.roles ?? [], latest.roles ?? []);
  if (roles.length) result.roles = roles;
  const points = list('Review points', base.points ?? [], mine.points ?? [], latest.points ?? []);
  if (points.length) result.points = points;
  result.version = documentVersion(result);
  const review = { conflicts, unresolved };
  if (unresolved) return review;
  try {
    const document = validate(structuredClone(result));
    if (new TextEncoder().encode(format(document)).length > limit) throw Error('This design exceeds 1 MiB.');
    const localIssues = problems(mine), savedIssues = problems(latest);
    for (const [id, issue] of problems(document)) {
      if (localIssues.get(id) !== issue && savedIssues.get(id) !== issue) throw Error(issue);
    }
    const checks = (doc: Document) => {
      const { design, scenarios } = deserialize(doc);
      return designFindings(design, scenarios, domain);
    };
    const findings = checks(document);
    if (findings.some(f => !f.standalone)) {
      const fingerprint = (f: Finding) => JSON.stringify([!!f.split, f.id, f.key, f.cell, f.point, f.message]);
      const known = new Set([...checks(latest), ...checks(mine)].map(fingerprint));
      const introduced = findings.find(f => !f.standalone && !known.has(fingerprint(f)));
      if (introduced) return { ...review, blocked: introduced.path + ' · ' + introduced.message };
    }
    return { ...review, document, findings };
  } catch (error) {
    return { ...review, blocked: error instanceof Error ? error.message : 'These versions cannot be combined.' };
  }
}
