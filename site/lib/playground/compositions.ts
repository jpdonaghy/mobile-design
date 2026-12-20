import { components, layer, type Layer } from './catalog.ts';
import { entries, inputFields, linkable, sourceOf, type Design, type Entry } from './model.ts';

export type Input = {
  item: Layer;
  name: string;
  kind: string;
  inherited: string;
  used: boolean;
  source?: string;
  field?: string;
  localRepeat: boolean;
};

const normalize = (v: string) =>
  v
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
export function inputs(design: Design, original: Layer): Input[] {
  if (!linkable(original)) return [];
  const all = entries(design.layers);
  const used = new Set(all.filter((e) => e.item.type === 'argument').map((e) => e.item.input));
  const parts = all.filter(({ item, parents }) => parents.includes(original) && 'port' in item);
  const names = new Set(parts.map((e) => normalize(String(e.item.port))));
  return parts.map((entry) => {
    const { item, parents } = entry;
    const kind = components[item.type]!.name;
    const table = sourceOf(entry, design.tables);
    const field = table?.fields.find((f) => f.id === item.column)?.name;
    const answer = all.find((e) => e.item.id === item.answer)?.item.label;
    const fallback = item.type === 'definition-row' ? item.value : item.label;
    const base = (item.type === 'avatar' ? 'Initials' : field || item.label || kind).trim().slice(0, 64) || kind;
    let name = String(item.port || base);
    if (!item.port) {
      for (let i = 2; names.has(normalize(name)); i++) name = base + ' ' + i;
      names.add(normalize(name));
    }
    return {
      item,
      name,
      kind,
      used: used.has(item.id),
      source: table?.id,
      field,
      inherited: field ? table!.name + ' / ' + field : answer || String(fallback || 'Empty'),
      localRepeat: parents.slice(parents.indexOf(original)).some((n) => !!n.repeat),
    };
  });
}

export type Choice = { key: string; label: string; kind: 'column' | 'answer'; id: string; local: boolean };
export type Override = { input: string; label: string; value: string; column: string; answer: string };
export function inputOptions(design: Design, instance: Entry, input: Input) {
  const table = sourceOf(instance, design.tables);
  const page = instance.parents[0];
  const choices: Choice[] = [];
  const numeric = input.item.type === 'text' && input.item.format !== 'plain';
  for (const f of inputFields(table, input.item, input.localRepeat, input.source))
    choices.push({ kind: 'column', key: 'column:' + f.id, id: f.id, label: f.name, local: true });
  for (const { item, parents } of entries(design.layers)) {
    if (item.type !== 'question' || (numeric && item.kind !== 'number')) continue;
    choices.push({
      kind: 'answer',
      key: 'answer:' + item.id,
      id: item.id,
      label: item.label,
      local: parents[0] === page,
    });
  }
  const names = [input.name, input.field].filter(Boolean).map((s) => normalize(String(s)));
  const matches = choices.filter((c) => c.local && names.includes(normalize(c.label)));
  const suggestion = matches.length === 1 ? matches[0] : undefined;
  const arg = instance.item.children?.find((a) => a.input === input.item.id);
  const unchanged =
    suggestion?.id === (suggestion?.kind === 'answer' ? input.item.answer : input.item.column) &&
    (suggestion?.kind !== 'column' || table?.id === input.source);
  return { choices, arg, suggestion: !arg && !unchanged ? suggestion : undefined, table };
}

// Create only changed arguments. Keeping the original IDs preserves the
// layer selection and hand-edited overrides when a source input is renamed.
export function applyInputs(instance: Layer, updates: Override[], newId: () => string) {
  const children = instance.children!;
  for (const update of updates) {
    const index = children.findIndex((n) => n.input === update.input);
    if (!update.label && !update.value && !update.answer && !update.column) {
      if (index >= 0) children.splice(index, 1);
    } else if (index < 0) children.push(layer('argument', newId(), { ...update }));
    else Object.assign(children[index]!, update);
  }
}

// A field ID has meaning only in its own table. When a link leaves that
// table, renderer and diagnostics must agree on which defaults are missing.
export function outsideSource(design: Design, all = entries(design.layers)) {
  const originals = new Map(
    all.filter(({ item }) => item.type === 'layout' || item.type === 'card').map((e) => [e.item.id, e]),
  );
  const result: Record<string, string> = {};
  for (const e of all) {
    if (e.item.type !== 'instance') continue;
    const original = originals.get(String(e.item.template));
    if (!original || original.item.repeat) continue;
    const table = sourceOf(original, design.tables);
    if (table && table !== sourceOf(e, design.tables)) result[e.item.id] = table.name;
  }
  return result;
}

export function linkedSources(design: Design, parent: Entry) {
  const ancestors = new Set([...parent.parents, parent.item]);
  return entries(design.layers).filter(({ item }) => item.reusable && !ancestors.has(item) && linkable(item));
}
