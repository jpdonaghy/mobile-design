// Explicit pairing. A shared title or list position never selects a record on the other side.
import { decision, decisionOptions, type DecisionSide } from './decision.ts';
import { deserialize, type Document } from './document.ts';
import { loadDomain } from './domain-panel.ts';
import type { Design } from './model.ts';
import type { Comparison } from './review-contract.ts';
import type { workspaceSession } from './workspace-session.ts';

export type Connection = {
  request: ReturnType<typeof workspaceSession>['request'];
  features(): { id: string; name: string; designs: { id: string; name: string; invalid?: boolean }[] }[];
  writable(): boolean;
  current(): { feature: string; id: string } | undefined;
  resume(id?: string): void;
  target(side: DecisionSide): Promise<{ current: Design; inspect(draft?: Design): void }>;
};

export function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
}
export function button(text: string, click: () => void, className = '') {
  const b = node('button', text, className);
  b.type = 'button';
  b.onclick = click;
  return b;
}
export function control<T extends HTMLElement>(parent: HTMLElement, text: string, input: T) {
  const label = node('label', text);
  label.append(input);
  parent.append(label);
  return input;
}
export const errorText = (e: unknown) => e instanceof Error ? e.message : 'Unable to open this comparison.';
export const letter = (i: number) => i === 0 ? 'A' : 'B';
export function sideMark(i: number) {
  const mark = node('span', letter(i), 'dr-letter');
  mark.dataset.side = letter(i);
  mark.setAttribute('aria-hidden', 'true');
  return mark;
}
export const path = (side: { feature: string; id: string }) => side.feature + '/' + side.id;
export type Saved = DecisionSide & { document: Document; number: number; domain?: string };
export type Pair = Omit<Comparison, 'sides'> & { sides: [Saved, Saved] };

export function savedDesign(api: Pick<Connection, 'features'>, group: HTMLElement) {
  const designs = control(group, 'Saved design', node('select'));
  designs.add(new Option('Choose a design…', ''));
  for (const feature of api.features()) {
    const opt = node('optgroup');
    opt.label = feature.name;
    for (const d of feature.designs) if (!d.invalid) opt.append(new Option(d.name, feature.id + '/' + d.id));
    if (opt.childElementCount) designs.append(opt);
  }
  return designs;
}

export async function savedRevisions(api: Pick<Connection, 'request'>, base: string) {
  const { revisions } = await api.request<{ revisions: { revision: string; number: number; checkpoint: string | null }[] }>(
    'workspace', base + '/history');
  const options = revisions.map(({ number, checkpoint, revision }, i) =>
    new Option(['Revision ' + number, checkpoint, !i && 'Latest'].filter(Boolean).join(' · '), revision));
  return { revisions, options };
}

export function alternative(api: Pick<Connection, 'request' | 'features'>, initial?: string, selection?: {
  revision?: string; action?: string; change(saved?: Saved): void;
}) {
  const group = node('fieldset');
  const legend = node('legend');
  group.append(legend);
  const designs = savedDesign(api, group);
  const revisions = control(group, 'Revision', node('select'));
  const actions = control(group, 'Action', node('select'));
  const starts = control(group, 'Start from', node('select'));
  const preview = node('div', '', 'dr-record');
  preview.setAttribute('aria-live', 'polite');
  group.append(preview);
  let version = 0;
  let selected: Saved | undefined;
  const reset = (message: string, ...inputs: HTMLSelectElement[]) => {
    selected = undefined;
    selection?.change();
    preview.textContent = message;
    for (const input of inputs) {
      input.replaceChildren();
      input.disabled = true;
    }
  };
  async function load() {
    const serial = ++version;
    reset(designs.value ? 'Opening revisions…' : 'Choose the design to try.', revisions, actions, starts);
    if (!designs.value) return;
    const base = designs.value;
    const [feature, id] = base.split('/') as [string, string];
    try {
      const history = await savedRevisions(api, base);
      if (version !== serial) return;
      revisions.append(...history.options);
      revisions.disabled = false;
      if (selection && base === initial && selection.revision) revisions.value = selection.revision;
      async function loadActions() {
        const serial = ++version;
        const revision = revisions.value;
        if (!revision) return reset('Choose an available revision.', actions, starts);
        reset('Checking the available actions…', actions, starts);
        try {
          const saved = await api.request<Pick<Saved, 'document' | 'domain' | 'revision'>>('workspace', base + '/revisions/' + revision);
          if (saved.revision !== revision) throw Error('This revision is unavailable.');
          const domain = await loadDomain(saved.domain);
          if (version !== serial) return;
          const number = history.revisions.find(r => r.revision === revision)!.number;
          const design = deserialize(saved.document).design;
          const choices = decisionOptions(design, domain);
          if (!choices.length) return reset('No playable decisions. Add a single-record change or save a point with an available action.');
          if (selection) actions.add(new Option('Choose an action…', ''));
          for (const choice of choices) actions.add(new Option(choice.label + ' · ' + choice.page, choice.action));
          actions.disabled = false;
          if (selection && base === initial && revision === selection.revision && selection.action)
            actions.value = selection.action;
          function pickStart() {
            const choice = choices.find(c => c.action === actions.value);
            if (!choice) {
              actions.value = '';
              return reset('Choose one saved action to inspect.', starts);
            }
            starts.replaceChildren(...choice.starts.map(({ label }, i) => new Option(label, String(i))));
            const { starts: options, action } = choice;
            if (selection && options.length > 1) {
              starts.add(new Option('Choose a starting record or point…', ''), 0);
              starts.value = '';
            }
            starts.disabled = false;
            function describe() {
              selected = undefined;
              if (!starts.value) return reset('Choose the starting record or point for this action.');
              const { label, ...start } = options[Number(starts.value)]!;
              const side = { feature, id, action, revision, ...start };
              try {
                const model = decision(design, side, domain);
                preview.replaceChildren(node('strong', model.action.label + ' → ' + model.result),
                  node('span', model.details.join(' · ') || label));
                selected = { ...side, number, document: saved.document, domain: saved.domain };
              } catch (e) {
                preview.textContent = errorText(e);
              }
              selection?.change(selected);
            }
            starts.onchange = describe;
            describe();
          }
          actions.onchange = pickStart;
          pickStart();
        } catch (e) {
          if (version === serial) reset(errorText(e), actions, starts);
        }
      }
      revisions.onchange = loadActions;
      await loadActions();
    } catch (e) {
      if (version === serial) reset(errorText(e), revisions, actions, starts);
    }
  }
  designs.onchange = load;
  if (initial) designs.value = initial;
  void load();
  return { group, legend, read: () => selected };
}

export function builder(api: Connection, show: (pair: Pair) => void, note: (text: string) => void) {
  const form = node('form', '', 'dr-builder');
  const settings = node('div', '', 'dr-settings');
  const title = control(settings, 'What are you deciding?', node('input'));
  title.placeholder = 'Name the decision';
  title.maxLength = 120;
  title.required = true;
  const layout = control(settings, 'Layout', node('select'));
  layout.append(new Option('Phone', 'phone'), new Option('Tablet', 'tablet'));
  const scale = control(settings, 'Text size', node('select'));
  scale.append(new Option('100%', '1'), new Option('150%', '1.5'));
  const columns = node('div', '', 'dr-pair');
  const current = api.current();
  const choices = [alternative(api, current && path(current)), alternative(api)];
  function arrange() {
    choices.forEach(({ group, legend }, i) => {
      group.dataset.side = letter(i);
      legend.replaceChildren(sideMark(i), 'Alternative ' + letter(i));
      columns.append(group);
    });
  }
  arrange();
  const bar = node('div', '', 'dr-bar');
  const submit = node('button', 'Preview comparison', 'dr-primary');
  bar.append(button('Swap sides', () => { choices.reverse(); arrange(); }), submit);
  form.append(settings, columns, bar);
  form.onsubmit = e => {
    e.preventDefault();
    const a = choices[0]!.read(), b = choices[1]!.read();
    if (!title.value.trim() || !a || !b) return note('Name the decision and choose a playable action on each side.');
    if (a.revision === b.revision && a.action === b.action && a.point === b.point && a.row === b.row && a.person === b.person)
      return note('Choose a different revision, action or starting point for one side.');
    show({ title: title.value.trim(), layout: layout.value as Pair['layout'], scale: Number(scale.value) as Pair['scale'], sides: [a, b] });
  };
  return form;
}
