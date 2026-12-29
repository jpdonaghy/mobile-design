import { sliderStep, textLimit } from './inspector-controls.ts';
import { components, type Property } from './catalog.ts';
import { predicates } from './predicates.ts';
import { propertyGroups } from './workspace.ts';

// Spec content comes from Astro. The inspector and State studio share the
// same options, including for layers that have never been selected.
type Guide = {
  note?: string;
  use?: string;
  avoid?: string;
  href: string | null;
  states: { id: string; label: string }[];
};
export type Guides = Record<string, Guide>;

function node<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, text?: string) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  return el;
}

function makeGuide(template: HTMLTemplateElement, type: string, guide: Guide) {
  const panel = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
  panel.dataset.guide = type;
  const details = panel.querySelector('details')!;
  details.hidden = !guide.use && !guide.avoid && !guide.note && !guide.href;
  if (guide.note) details.append(node('p', guide.note));
  function advice(title: string, text?: string) {
    if (!text) return;
    const line = node('p');
    line.append(node('strong', title), ' ' + text);
    details.append(line);
  }
  advice('Use when', guide.use);
  advice('Avoid when', guide.avoid);
  if (guide.href) {
    const link = node('a', 'Component reference ↗');
    link.href = guide.href;
    link.target = '_blank';
    link.rel = 'noopener';
    details.append(link);
  }
  if (guide.states.length) {
    const label = node('label');
    label.className = 'pg-state';
    const select = node('select');
    select.dataset.statePreview = '';
    select.ariaLabel = 'Inspect state';
    select.add(new Option('Default state', ''));
    for (const state of guide.states) select.add(new Option(state.label, state.id));
    label.append(node('span', 'Inspect state'), select);
    panel.append(label);
  }
  return panel;
}

function control(type: string, p: Property) {
  const field = node('div');
  field.className = 'pg-prop';
  field.dataset.prop = p.key;
  const label = node('label', p.name);
  field.append(label);
  if (p.binding) {
    const select = node('select');
    select.dataset.bind = p.binding;
    if (p.placeholder !== undefined) select.dataset.placeholder = p.placeholder;
    const sample = node('small');
    sample.dataset.sample = '';
    sample.hidden = true;
    label.append(select, sample);
  } else if (p.choices) {
    const choices = Object.entries(p.choices);
    // Wide or wordy options would wrap the selection indicator across rows.
    if (choices.length > 3 || Object.values(p.choices).join('').length > 26) {
      const select = node('select');
      select.dataset.choice = '';
      for (const [id, name] of choices) select.add(new Option(name, id, id === p.initial, id === p.initial));
      label.append(select);
    } else {
      const group = document.createElement('aura-segments');
      group.className = 'pg-choice';
      group.role = 'group';
      group.ariaLabel = p.name;
      for (const [id, name] of choices) {
        const button = node('button', name);
        button.dataset.value = id;
        button.ariaPressed = String(p.initial === id);
        group.append(button);
      }
      field.replaceChildren(node('span', p.name), group);
    }
  } else {
    const input = node('input');
    if (typeof p.initial === 'boolean') {
      label.className = 'pg-switch';
      input.type = 'checkbox';
      input.role = 'switch';
      input.defaultChecked = p.initial;
    } else if (typeof p.initial === 'number') {
      // Output is itself labelable. Keep it outside the slider's label.
      input.type = 'range';
      input.id = 'pg-range-' + p.key;
      const output = node('output', String(p.initial));
      output.htmlFor.add(input.id);
      field.prepend(output);
      input.min = String(p.min ?? 0);
      if (p.max !== undefined) input.max = String(p.max);
      input.step = String(sliderStep(type));
      input.defaultValue = String(p.initial);
    } else {
      input.type = 'text';
      input.defaultValue = p.initial;
      input.placeholder = p.optional ? 'Optional' : p.initial;
      input.autocomplete = 'off';
      input.maxLength = textLimit(type);
    }
    label.append(input);
  }
  if (p.key === 'nameColumn' || (type === 'modal' && p.key === 'source')) {
    const help = node('small');
    help.className = 'pg-binding-help';
    if (p.key === 'nameColumn') {
      help.textContent = 'Names each row for selection and screen readers.';
    } else {
      help.dataset.defaultHelp = '';
      help.hidden = true;
      help.textContent = 'Omitted fields use defaults from Data.';
    }
    field.append(help);
  }
  return field;
}

function makeForm(template: HTMLTemplateElement, type: string) {
  const form = node('div');
  form.dataset.form = type;
  // A predicate is one editing unit. Its comparison and value follow the
  // bound field, even if their primitive controls would land in Content.
  const props = components[type]!.props;
  const conditions = new Map<string, Property[]>();
  const dependents = new Set<Property>();
  for (const [key, ...rest] of predicates) {
    const field = props.find(p => p.key === key);
    if (!field) continue;
    const inputs = props.filter(p => rest.some(key => p.key === key));
    conditions.set(key, [field, ...inputs]);
    for (const input of inputs) dependents.add(input);
  }
  for (const [name, fields] of propertyGroups(props)) {
    const independent = fields.filter(p => !dependents.has(p));
    if (!independent.length) continue;
    const group = template.content.firstElementChild!.cloneNode(true) as HTMLDetailsElement;
    group.dataset.section = name;
    group.querySelector('summary')!.prepend(name);
    for (const p of independent) {
      const condition = conditions.get(p.key);
      if (!condition) {
        group.append(control(type, p));
        continue;
      }
      const rule = node('div');
      rule.className = 'pg-condition';
      rule.role = 'group';
      rule.ariaLabel = p.name;
      for (const part of condition) rule.append(control(type, part));
      group.append(rule);
    }
    form.append(group);
  }
  return form;
}

export function inspectorPanels(root: HTMLElement) {
  const guideTemplate = root.querySelector<HTMLTemplateElement>('template[data-guides]')!;
  const groupTemplate = root.querySelector<HTMLTemplateElement>('template[data-property-group]')!;
  const guides: Guides = JSON.parse(guideTemplate.dataset.guides!);
  const expanded = new Set<string>();
  let active: { type: string; guide: HTMLElement; form: HTMLElement } | undefined;
  function show(type: string, populate: (guide: HTMLElement, form: HTMLElement) => void) {
    // Keep controls in place through edits, validation and preview changes.
    // On a type change retain just the disclosure preference, never old bindings.
    if (active?.type === type) return populate(active.guide, active.form);
    if (active) {
      if (active.guide.querySelector('details')!.open) expanded.add(active.type);
      else expanded.delete(active.type);
      active.guide.remove();
      active.form.remove();
    }
    const guide = makeGuide(guideTemplate, type, guides[type]!);
    guide.querySelector('details')!.open = expanded.has(type);
    const form = makeForm(groupTemplate, type);
    // Populate before connecting. Reveal the form in one step so segmented
    // controls measure their final selection together via ResizeObserver.
    populate(guide, form);
    form.hidden = true;
    guideTemplate.after(guide);
    groupTemplate.after(form);
    form.hidden = false;
    active = { type, guide, form };
  }
  // Edit the mounted property itself. This retains its normal validation,
  // binding scope, undo grouping and panel disclosure state.
  function edit(key?: string) {
    const form = active?.form;
    if (!form) return false;
    const editable = ':is(input,select,button):enabled:not([hidden])';
    const field = (property: string) => form.querySelector<HTMLElement>(
      `[data-prop="${CSS.escape(property)}"]:not([hidden]) ${editable}`,
    );
    const target = key ? field(key) : field('label') ??
      form.querySelector<HTMLElement>('[data-prop]:not([hidden]) ' + editable);
    if (!target) return false;
    const prop = target.closest<HTMLElement>('[data-prop]')!;
    prop.closest('details')!.open = true;
    target.focus({ preventScroll: true });
    prop.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const panel = form.closest('.pg-right')!;
    const stacked = panel.querySelector('.pg-inspector-nav')?.getClientRects().length;
    panel.scrollIntoView({ block: stacked ? 'start' : 'center', inline: 'nearest' });
    return true;
  }
  return { guides, show, edit };
}
