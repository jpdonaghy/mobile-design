import { components, type Layer } from './catalog.ts';
import { bindingTable, entries, layouts, isSplit, type Entry, type Design, type Field } from './model.ts';
import { outsideSource } from './compositions.ts';
import type { Finding } from './checks.ts';

export type Source = {
  meaning: string;
  grain: string;
  seen: Partial<Record<string, string>>;
  note?: string;
  inputs?: string[];
  how?: string;
  revision: string;
};
export type Operation = {
  name: string;
  facts: string[];
  required?: string[];
  timeRange?: { start: string; end: string };
  answers?: string[];
  selection?: { id: string; label: string; details?: (string | string[])[] };
  confirmation?: { title: string; message: string };
  rules: string[];
  revision: string;
};
export type Context = Record<string, string>;
export type Subject = {
  key: string;
  values: Record<string, string>;
  choices?: Context[];
  lookup?(id: string): Context | undefined;
};
export type Submission = { selected?: number[]; fields?: Record<string, string> };
export type Inputs = { choices: Context[]; answers: Context };
type Snapshot = {
  requirements?: Record<string, string[]>;
  eventLabel?: string;
  events?: { label: string; apply(): string }[];
  controls?: Record<
    string,
    { selection?: string; confirmation?: string; explanation?: string; cancelLabel?: string; toast?: string }
  >;
  onVisit?(operations: string[]): void;
  projectRow?(values: Context): Context;
  status: string;
  start: string | null;
  actor: string;
  initials?: string;
  service: string;
  path: string;
  conflict: string;
  blocked: Record<string, string | null>;
  missing: Record<string, string>;
  display(fact: string, sample: string): string;
  apply(operation: string, inputs: Inputs): { ok: boolean; message: string };
};
export type Simulation = Omit<Snapshot, 'apply'> & {
  accepted: boolean;
  execute(operation: string, submission?: Submission): string;
};
export type Domain = {
  name: string;
  sources: Record<string, Source>;
  operations: Record<string, Operation>;
  options: { key: string; label: string; values: Record<string, string> }[];
  participants: { id: string; name: string }[];
  prepare(context: Context, subject: Subject): (participant: string) => Snapshot;
  journey?: {
    triggers: string[];
    identity: string;
    participants: Domain['participants'];
    options: Domain['options'];
    open: NonNullable<Domain['open']>;
  };
  open?(context: Context): (subject: Subject, participant: string) => Snapshot;
};
// A change detector for reviewed text, never an authentication token.
export function revision(definition: unknown) {
  let value = 2166136261;
  for (const char of JSON.stringify(definition)) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return (value >>> 0).toString(16).padStart(8, '0');
}
export function availableSources(domain: Domain, field?: Field) {
  return Object.keys(domain.sources).filter((id) => {
    const grain = domain.sources[id]!.grain;
    if (field?.type === 'number') return ['quantity', 'instant'].includes(grain);
    if (field?.type === 'date') return grain === 'instant';
    return !['flag', 'quantity'].includes(grain);
  });
}
export function mapSource(domain: Domain, field: Field, id: string) {
  if (id) {
    field.fact = id;
    field.reviewed = domain.sources[id]!.revision;
  } else {
    delete field.fact;
    delete field.reviewed;
  }
}
// Resolve the same column overrides as Flutter's _linkedComposition. A
// repeated row or an unrelated table cannot supply a screen prerequisite.
function instanceEntries(entry: Entry, design: Design) {
  const source = entries(design.layers).find((e) => e.item.id === entry.item.template);
  if (!source || !['card', 'layout'].includes(source.item.type)) return [];
  const external = !!outsideSource(design)[entry.item.id];
  return entries([source.item], [...entry.parents, entry.item]).map((e) => {
    const n = { ...e.item };
    const arg = entry.item.children?.find((a) => a.input === n.id);
    if (external && !e.parents.some((p) => p.repeat)) n.column = n.termColumn = n.until = '';
    if (arg?.column) n.column = arg.column;
    else if (arg && (arg.value || arg.answer || (arg.label && ['text', 'badge', 'avatar'].includes(n.type))))
      n.column = '';
    if (arg?.label && n.type === 'definition-row') n.termColumn = '';
    return { ...e, item: n };
  });
}

export function bindings(
  entry: Entry,
  design: Design,
): { field: Field; key: string; table: string; property: string }[] {
  if (entry.item.type === 'instance')
    return instanceEntries(entry, design).flatMap((e) => directBindings(e, design));
  return directBindings(entry, design);
}
function directBindings(entry: Entry, design: Design) {
  const result: { field: Field; key: string; table: string; property: string }[] = [];
  for (const { binding, key, name } of components[entry.item.type]!.props) {
    if (!binding || ['table', 'record'].includes(binding) || !entry.item[key]) continue;
    const table = bindingTable(entry, binding, design, key);
    const field = table?.fields.find((f) => f.id === entry.item[key]);
    if (field && table) result.push({ field, key, table: table.id, property: name });
  }
  return result;
}
export function consumers(design: Design, domain: Domain, fact: string) {
  return layouts(design).flatMap((layout) =>
    entries(layout.layers).flatMap((entry) => {
      const { item } = entry;
      const facts = [
        ...bindings(entry, { ...layout, tables: design.tables }).map((b) => b.field.fact),
        ...(domain.operations[String(item.operation)]?.facts ?? []),
      ];
      if (!facts.some((id) => id && (id === fact || domain.sources[id]?.inputs?.includes(fact)))) return [];
      return [{ id: item.id, split: isSplit(layout), name: item.label || components[item.type]!.name }];
    }),
  );
}
export function sourceFindings(design: Design, domain: Domain): Finding[] {
  const result: Finding[] = [];
  for (const layout of layouts(design))
    for (const entry of entries(layout.layers)) {
      const { item } = entry;
      const report = (id: string, revision?: string, reviewed?: unknown) => {
        if (revision && reviewed === revision) return;
        result.push({
          id: item.id,
          split: isSplit(layout),
          key: 'domain',
          path: (isSplit(layout) ? 'Duo' : 'Phone') + ' / ' + item.label,
          message:
            id + (revision ? ' changed. Review the source.' : ' is unavailable. Reconnect this source.'),
        });
      };
      for (const { field } of bindings(entry, { ...layout, tables: design.tables }))
        if (field.fact) report(field.fact, domain.sources[field.fact]?.revision, field.reviewed);
      if (item.operation)
        report(String(item.operation), domain.operations[String(item.operation)]?.revision, item.reviewed);
    }
  return result;
}

// Adding the initiating operation turns a prepared example into a live flow.
// Names, layout IDs and workspace paths never select a business workflow.
export function domainFor(base: Domain, design: Design): Domain {
  const journey = base.journey;
  if (
    !journey ||
    !(
      design.tables.some((t) => t.fields.some((f) => f.fact === journey.identity)) ||
      entries(design.layers).some((e) => journey.triggers.includes(String(e.item.operation)))
    )
  )
    return base;
  return { ...base, ...journey };
}

function facts(fields: Field[], row?: Context) {
  return Object.fromEntries(fields.filter((f) => f.fact).map((f) => [f.fact!, row?.[f.id] ?? '']));
}

// A Preview owns its records. Screens and participants only borrow views.
// Closing a run invalidates callbacks retained by an outgoing frame.
export function previewRun(domain: Domain, context: Context) {
  const conditions = { ...context };
  const shared = domain.open?.(conditions);
  const records = new Map<string, ReturnType<Domain['prepare']>>();
  let closed = false,
    changed = false;
  function screen(
    design: Design,
    page: Layer,
    person = domain.participants[0]!.id,
    selected?: number[],
  ): Simulation {
    if (closed || !domain.participants.some((p) => p.id === person)) throw Error('Unavailable participant.');
    const table = design.tables.find((t) => t.id === page.source);
    const index = Number(page.record) - 1;
    const row = table?.rows[index];
    const id = table?.rowIds?.[index];
    const key = id && row ? table!.id + '/' + id : '';
    const nodes = entries([page]);
    const reviewLists = nodes.filter(
      (e) => e.item.type === 'collection' && e.item.interaction === 'selected',
    );
    const sources = new Set(reviewLists.map((e) => e.item.source));
    const selectedTable = sources.size === 1 ? design.tables.find((t) => sources.has(t.id)) : undefined;
    // The review preview and its submission must refer to the same ordered selection.
    const indices = selected?.slice();
    const choices =
      selectedTable &&
      indices?.flatMap((i) =>
        Number.isInteger(i) && selectedTable.rows[i]
          ? [facts(selectedTable.fields, selectedTable.rows[i])]
          : [],
      );
    // A transaction may affect another record (for example the other side of a trade).
    // Track only rows the provider reads, including from a screen without a bound row.
    const referenced = new Set<string>();
    function linked(id: string) {
      const identity = domain.journey?.identity;
      if (!identity) return;
      const matches = design.tables.flatMap((t) =>
        t.fields.filter((f) => f.fact === identity).map((f) => ({ t, f })),
      );
      if (matches.length !== 1) return;
      const { t, f } = matches[0]!;
      const rows = t.rows.filter((r) => r[f.id] === id);
      return rows.length === 1 ? facts(t.fields, rows[0]) : undefined;
    }
    const subject = {
      key,
      values: facts(table?.fields ?? [], row),
      choices,
      lookup(id: string) {
        referenced.add(id);
        return linked(id);
      },
    };
    const prepare = () => domain.prepare(conditions, subject);
    if (!shared && key && !records.has(key)) records.set(key, prepare());
    const { apply, ...snapshot } = shared ? shared(subject, person) : (records.get(key) ?? prepare())(person);
    const sim: Simulation = { ...snapshot, accepted: false, execute };
    const identity = domain.journey?.identity;
    const identifiers = table?.fields.filter((f) => f.fact === identity) ?? [];
    const ambiguous =
      shared &&
      identity &&
      table &&
      (identifiers.length !== 1 ||
        table.rows.filter((r) => r[identifiers[0]!.id] === subject.values[identity]).length !== 1);
    sim.controls ??= {};
    if (sim.events)
      for (const event of sim.events) {
        const apply = event.apply;
        event.apply = () => {
          if (closed) return 'Operation unavailable.';
          if (currentRecord() !== observed) return 'The record changed. Review it again.';
          const result = apply();
          changed = true;
          return result;
        };
      }
    // A conditional block can satisfy a prerequisite only when its data
    // is actually visible for this participant and record in Preview.
    const projected = sim.projectRow?.(subject.values);
    function hiddenByRecord(layer: Layer) {
      if (!layer.showWith) return false;
      const field = table?.fields.find((f) => f.id === layer.showWith);
      if (!field) return true;
      return !(field.fact && projected ? projected[field.fact] : row?.[field.id])?.trim();
    }
    const visible = new Set<Field>();
    const ranges: { start?: string; end?: string }[] = [];
    for (const node of nodes) {
      const content = node.item.type === 'instance' ? instanceEntries(node, design) : [node];
      for (const e of content) {
        if (
          hiddenByRecord(e.item) ||
          e.item.showIf ||
          e.parents.some((p) => p.repeat || hiddenByRecord(p) || p.showIf || p.type === 'collection')
        )
          continue;
        const links = directBindings(e, design);
        const range =
          e.item.type === 'full-page'
            ? ['subStart', 'subEnd']
            : e.item.format === 'span'
              ? ['column', 'until']
              : undefined;
        if (range && range.some((key) => e.item[key]))
          ranges.push({
            start: links.find((l) => l.key === range[0])?.field.fact,
            end: links.find((l) => l.key === range[1])?.field.fact,
          });
        for (const link of links) {
          const n = e.item;
          if (n.type === 'avatar' || n.format === 'duration') continue;
          if (link.key === 'until' && (!n.column || n.format !== 'span')) continue;
          if (['column', 'until', 'termColumn'].includes(link.key)) visible.add(link.field);
          if (
            n.type === 'full-page' &&
            (link.key === 'subtitleColumn' ||
              (n.subStart && n.subEnd && ['subStart', 'subEnd'].includes(link.key)))
          )
            visible.add(link.field);
        }
      }
    }
    const templates = new Set(nodes.map((e) => e.item.template).filter(Boolean));
    const offered = new Set<string>();
    const questions = nodes.filter((e) => e.item.type === 'question' && e.item.writeField);
    const reviewed = (field: Field) =>
      !!field.fact && field.reviewed === domain.sources[field.fact]?.revision && !!field.reviewed;
    for (const { item } of nodes) {
      if (!item.operation) continue;
      const op = String(item.operation);
      offered.add(op);
      const definition = domain.operations[op];
      const selection = definition?.selection;
      const confirmation = definition?.confirmation;
      sim.controls[op] = {
        selection: selection ? selectedTable?.id : undefined,
        confirmation: confirmation?.title,
        explanation: confirmation?.message,
        ...sim.controls[op],
      };
      if (sim.blocked[op] !== null) continue;
      if (ambiguous) {
        sim.blocked[op] = 'Connect one unique ' + identity + ' per row.';
        continue;
      }
      if (shared && table?.fields.some((f) => f.fact && !reviewed(f))) {
        sim.blocked[op] = 'Review the changed record sources.';
        continue;
      }
      if (
        questions.some(({ item }) => {
          const field = table?.fields.find((f) => f.id === item.writeField);
          return !field || !reviewed(field) || !definition?.answers?.includes(field.fact!);
        })
      ) {
        sim.blocked[op] = 'Connect each answer to an input of this operation.';
        continue;
      }
      const interval = definition?.timeRange;
      if (interval && ranges.some((r) => r.start === interval.end || r.end === interval.start)) {
        sim.blocked[op] = 'Connect the start and end of the time range in order.';
        continue;
      }
      if (selection) {
        const summary = reviewLists.find((e) => e.item.presentation === 'names') ?? reviewLists[0];
        const list = summary?.item;
        const connected = (entry: Entry) =>
          (!indices ||
            (entry.item.choiceCount === 'one'
              ? indices.length === 1
              : entry.item.choiceCount !== 'many' || indices.length > 1)) &&
          !entry.item.where &&
          !entry.item.relation &&
          !entry.item.showIf &&
          !hiddenByRecord(entry.item) &&
          entry.item.scenario === 'ready' &&
          !entry.parents.some((p) => p.showIf || hiddenByRecord(p) || p.repeat || p.type === 'collection') &&
          !entry.item.children?.some((c) => c.type === 'filters');
        const details = selection.details ?? [];
        const showsDetails = details.every((detail) =>
          reviewLists.some(
            (e) =>
              connected(e) &&
              e.item.presentation !== 'names' &&
              entries([e.item]).some(
                ({ item, parents }) =>
                  ['text', 'date-block'].includes(item.type) &&
                  !item.showWith &&
                  !item.showIf &&
                  !parents.some((p) => p.showWith || p.showIf || p.repeat) &&
                  selectedTable?.fields.some(
                    (f) => f.id === item.column && f.fact && [detail].flat().includes(f.fact) && reviewed(f),
                  ),
              ),
          ),
        );
        const keyField = selectedTable?.fields.find((f) => f.fact === selection.id);
        const ids = selectedTable?.rows.map((r) => r[keyField?.id ?? '']?.trim()).filter(Boolean) ?? [];
        if (new Set(ids).size !== ids.length) {
          sim.blocked[op] = 'Connect a unique ' + selection.id + ' for each choice.';
          continue;
        }
        const valid =
          selectedTable &&
          list &&
          connected(summary!) &&
          showsDetails &&
          [selection.id, selection.label].every((id) => {
            const fields = selectedTable.fields.filter((f) => f.fact === id);
            return fields.length === 1 && reviewed(fields[0]!);
          }) &&
          (list.presentation === 'names'
            ? selectedTable.fields.some((f) => f.id === list.nameColumn && f.fact === selection.label)
            : entries([list]).some(
                (e) =>
                  e.item.type === 'text' &&
                  selectedTable.fields.some((f) => f.id === e.item.column && f.fact === selection.label),
              ));
        if (!valid) {
          sim.blocked[op] =
            'Connect a Show selected rows collection with ' +
            selection.id +
            ' and a visible ' +
            selection.label +
            (details.length
              ? ' plus visible ' + details.map((d) => [d].flat().join(' or ')).join(', ')
              : '') +
            '.';
          continue;
        }
      }
      if (!key) sim.blocked[op] = 'Connect this screen to an existing record.';
      else if (item.reviewed !== domain.operations[op]?.revision)
        sim.blocked[op] = 'Review the changed operation.';
      else
        for (const input of [...(domain.operations[op]?.required ?? []), ...(sim.requirements?.[op] ?? [])]) {
          const matched = [...visible].some((f) => {
            const value = (projected && f.fact ? projected[f.fact] : row?.[f.id])?.trim();
            return (
              f.fact === input &&
              value &&
              (f.type !== 'number' || Number.isFinite(Number(value))) &&
              f.reviewed === domain.sources[input]?.revision &&
              !sim.missing[input]
            );
          });
          if (!matched) {
            sim.blocked[op] = 'Connect ' + input + ' to a visible value on this request.';
            break;
          }
        }
    }
    // A canvas event can arrive after the data editor has replaced a row
    // or remapped a field. Resolve the current target again before writing.
    const currentRecord = () => {
      const source = design.tables.find((t) => t.id === page.source);
      const position = Number(page.record) - 1;
      return JSON.stringify([
        source?.id,
        source?.rowIds?.[position],
        source?.rows[position],
        source?.fields,
        Array.from(referenced, linked),
        selectedTable && design.tables.find((t) => t.id === selectedTable.id),
        templates.size &&
          entries(design.layers)
            .filter((e) => templates.has(e.item.id))
            .map((e) => e.item),
        page,
      ]);
    };
    const observed = offered.size || sim.events?.length ? currentRecord() : '';
    function execute(op: string, submission: Submission = {}) {
      sim.accepted = false;
      if (closed || !offered.has(op)) return 'Operation unavailable.';
      if (currentRecord() !== observed) return 'The record changed. Review it again.';
      if (sim.blocked[op] !== null) return sim.blocked[op] ?? 'Operation unavailable.';
      const choices: Context[] = [];
      if (domain.operations[op]?.selection) {
        if (!selectedTable || !Array.isArray(submission.selected) || !submission.selected.length)
          return 'Select at least one row first.';
        if (
          indices &&
          (indices.length !== submission.selected.length ||
            submission.selected.some((i, pos) => i !== indices[pos]))
        )
          return 'The selection changed. Review it again.';
        for (const i of submission.selected) {
          const r = selectedTable.rows[i];
          if (!Number.isInteger(i) || !r) return 'Review the selected rows.';
          choices.push(facts(selectedTable.fields, r));
        }
      }
      const answers: Context = {};
      for (const { item } of questions) {
        const field = table?.fields.find((f) => f.id === item.writeField);
        if (!field || !reviewed(field)) return 'Connect the answer to a reviewed source.';
        const value = submission.fields?.[field.id] ?? '';
        if (typeof value !== 'string' || (item.required && !value.trim()))
          return 'Check the answers before continuing.';
        answers[field.fact!] = value;
      }
      const result = apply(op, { choices, answers });
      sim.accepted = result.ok;
      changed ||= result.ok;
      return result.message;
    }
    return sim;
  }
  return {
    screen,
    get changed() {
      return changed;
    },
    close() {
      closed = true;
      records.clear();
    },
  };
}

export function forScreen(domain: Domain, context: Context, design: Design, page: Layer): Simulation {
  return previewRun(domainFor(domain, design), context).screen(design, page);
}

// Project onto a disposable view. The authored layers, hidden controls and
// synthetic values remain selectable and survive a round trip unchanged.
export function project(
  design: Design,
  simulation: Simulation,
  preview: boolean,
  pageId?: string,
  ticket?: number,
) {
  const view = structuredClone({ layers: design.layers, selected: design.selected, tables: design.tables });
  for (const table of view.tables)
    for (const row of table.rows) {
      const projected = simulation.projectRow?.(facts(table.fields, row));
      for (const field of table.fields) {
        if (!field.fact) continue;
        row[field.id] = projected
          ? (projected[field.fact] ?? '')
          : simulation.missing[field.fact]
            ? ''
            : simulation.display(field.fact, row[field.id] ?? '');
      }
    }
  const hidden = new Set<Layer>();
  for (const entry of entries(view.layers)) {
    const n = entry.item;
    if (n.operation) {
      if ((pageId && entry.parents[0]?.id !== pageId) || simulation.blocked[String(n.operation)] !== null)
        hidden.add(n);
      else if (preview && ticket !== undefined)
        Object.assign(n, simulation.controls?.[String(n.operation)], { ticket });
    }
    // A projected table already scopes missing facts by record. Blanking a
    // whole Timeline here would also erase the reader's own shifts.
    if (simulation.projectRow) continue;
    // The original's individual layers supply fallbacks inside a linked card.
    if (n.type === 'instance') continue;
    const unavailable = bindings(entry, view).find((b) => b.field.fact && simulation.missing[b.field.fact]);
    if (!unavailable) continue;
    if (n.type === 'text' || n.type === 'definition-row') {
      n.column = '';
      n.label = n.type === 'text' ? String(n.fallback || 'Unavailable') : n.label;
      n.value = 'Unavailable';
    } else hidden.add(n);
  }
  for (const { item } of entries(view.layers)) {
    if (!item.children) continue;
    const hasOperation = item.children.some((c) => c.operation);
    const actionable = item.children.some((c) => c.operation && !hidden.has(c));
    item.children = item.children.filter(
      (c) => !hidden.has(c) && !(hasOperation && !actionable && c.type === 'question' && c.writeField),
    );
  }
  return view;
}
