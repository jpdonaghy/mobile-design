// A state belongs to one field. Follow bindings, never matching text in
// unrelated fields, headings, success messages or other interface copy.
import { disjoint } from './predicates.ts';
import { bindingTable, entries, layouts, sourceOf, type Design, type Entry, type Field } from './model.ts';
import type { Layer } from './catalog.ts';

export function stateSuggestions(input: HTMLInputElement, field?: Field) {
  const parent = input.parentElement!;
  let list = parent.querySelector('datalist');
  if (!field?.states) {
    list?.remove();
    input.removeAttribute('list');
    return;
  }
  if (!list) {
    list = document.createElement('datalist');
    list.id = 'states-' + crypto.randomUUID();
    parent.append(list);
    input.setAttribute('list', list.id);
  }
  const names = field.states.map((s) => s.name);
  if (list.dataset.names !== JSON.stringify(names)) {
    list.dataset.names = JSON.stringify(names);
    list.replaceChildren(...names.map((name) => new Option(name, name)));
  }
}

export const values = (value: unknown) => String(value ?? '').split('|').map((s) => s.trim()).filter(Boolean);
export function conflictingConditions(n: Layer) {
  if (!n.where || n.where !== n.andWhere) return false;
  const first = values(n.matches), second = values(n.andMatches);
  return first.length > 0 && second.length > 0 && disjoint(n.operator, n.matches, n.andOperator, n.andMatches);
}
export function requireStates(field: Field, ...inputs: string[]) {
  if (!field.states) return;
  const invalid = inputs.flatMap(values).find((name) => !field.states!.some((s) => s.name === name));
  if (invalid) throw Error('Choose a state for ' + field.name + ' or add “' + invalid + '” in Data → States.');
}

export function stateBindings(e: Entry, design: Design) {
  const n = e.item;
  const result = new Map<string, Field>();
  const source = sourceOf(e, design.tables);
  const bind = (key: string, keys: string[], table = source) => {
    if (!n[key]) return;
    const field = table?.fields.find((f) => f.id === n[key]);
    if (field?.type === 'text') for (const k of keys) result.set(k, field);
  };
  const current = ['button', 'modal'].includes(n.type)
    ? bindingTable(e, 'current-field', design, 'where') : source;
  bind('where', ['matches'], current);
  bind('andWhere', ['andMatches'], current);
  if (n.type === 'record-action') {
    if (n.effect === 'set' || n.effect === 'exclusive')
      bind('property', n.effect === 'exclusive' ? ['setValue','otherValue'] : ['setValue']);
    if (n.checkOverlap) bind('statusField', ['reserved']);
    if (n.pair && n.pair !== 'none') bind('pairField', ['pairValue','pairSet']);
  }
  if (n.type === 'filters') bind('facet', ['firstGroup']);
  if (n.type === 'entry-badge') bind('column', ['match']);
  if (n.type === 'button') bind('writeStatus', ['statusLabel']);
  if (n.type === 'modal' && n.parentSource)
    bind('parentProperty', ['parentValue'], design.tables.find((t) => t.id === n.parentSource));
  if (n.type === 'question')
    bind('writeField', n.kind === 'choices' ? ['initial','options'] : ['initial'],
      bindingTable(e, 'form-field', design, 'writeField'));
  if (n.showIf) {
    const question = entries(design.layers).find((other) => other.item.id === n.showIf);
    if (question) {
      const field = bindingTable(question, 'form-field', design, 'writeField')?.fields
        .find((f) => f.id === question.item.writeField);
      if (field) result.set('equals', field);
    }
  }
  return result;
}

export function stateUses(design: Design, field: Field, parts: Layer[] = []) {
  const uses = layouts(design).flatMap((layout) => entries(layout.layers).flatMap((entry) =>
    [...stateBindings(entry, { ...layout, tables: design.tables })].flatMap(([key, target]) => {
      if (target !== field || !entry.item[key]) return [];
      const page = entry.parents[0] ?? entry.item;
      return [{ layer: entry.item, key, label: [page.label, page !== entry.item && entry.item.label].filter(Boolean).join(' / ') }];
    })));
  if (parts.length) {
    const shelf = { layers: parts, selected: '', tables: design.tables };
    for (const use of stateUses(shelf, field)) uses.push({ ...use, label: 'Saved copy · ' + use.label });
  }
  return uses;
}

// In the editor and renderer values are human-readable. Documents bind
// rows, defaults and rule operands to the same immutable IDs. Reuse this
// projection for simultaneous renames, including swaps, on a draft only.
export function mapStateLabels(design: Design, field: Field, map: Map<string, string>, parts: Layer[] = []) {
  const table = design.tables.find((t) => t.fields.includes(field))!;
  const translate = (value: string) => map.get(value.trim()) ?? value;
  for (const t of design.tables) for (const f of t.fields) {
    const rule = f.parentRule;
    if (rule?.table === table.id && rule.where === field.id && rule.matches)
      rule.matches = rule.matches.split('|').map(translate).join('|');
  }
  if (field.defaultValue) field.defaultValue = translate(field.defaultValue);
  for (const row of table.rows) if (row[field.id]) row[field.id] = translate(row[field.id]!);
  for (const { layer, key } of stateUses(design, field, parts)) {
    layer[key] = String(layer[key]).split('|').map(translate).join('|');
  }
}

// The first conversion can also be a rename. Its previous field is plain
// text, so keep the inferred names for the lifetime of the undo entry only.
type Names = NonNullable<Field['states']>;
const initialNames = new WeakMap<Field, Names>();

export function applyStateNames(draft: Design, field: Field, states: Names, next: Names, parts: Layer[]) {
  if (!field.states && next.length) initialNames.set(field, states);
  const byId = new Map(next.map((s) => [s.id, s.name]));
  const changes = new Map(states.map((s) => [s.name, byId.get(s.id) ?? s.name]));
  mapStateLabels(draft, field, changes, parts);
  if (next.length) field.states = next;
  else delete field.states;
}

// Saved copies live outside the canvas undo stack. Resolve each operand
// against its original field before a rename, Undo, Redo or Reset.
export function updateSavedStates(parts: Layer[], before: Design, after: Design) {
  if (!parts.length || before.tables === after.tables) return;
  const shelf = { layers: parts, selected: '', tables: before.tables };
  for (const table of before.tables) for (const field of table.fields) {
    const next = after.tables.find((t) => t.id === table.id)?.fields.find((f) => f.id === field.id);
    if (!next) continue;
    const from = field.states ?? initialNames.get(next);
    const to = next.states ?? initialNames.get(field);
    if (!from || !to) continue;
    const names = new Map(to.map((state) => [state.id, state.name]));
    const changes = new Map(from.map((state) => [state.name, names.get(state.id) ?? state.name]));
    for (const { layer, key } of stateUses(shelf, field))
      layer[key] = String(layer[key]).split('|').map((v) => changes.get(v.trim()) ?? v).join('|');
  }
}

export function projectStates(design: Design, parts: Layer[], storing: boolean) {
  for (const { fields } of design.tables) for (const field of fields) {
    if (!field.states) continue;
    const map = new Map(field.states.map(({id, name}) => storing ? [name, '@state:' + id] : ['@state:' + id, name]));
    mapStateLabels(design, field, map, parts);
  }
}
