import { applyInputs, inputOptions, inputs, outsideSource, type Override } from './compositions.ts';
import { entries, screenSize, screenLimit, sourceOf, type Design, type Entry } from './model.ts';
import type { Layer } from './catalog.ts';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, value = '') {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}
function textBox(label: string, value: string, prompt = '') {
  const box = el('input');
  box.type = 'text';
  box.value = value;
  box.placeholder = prompt;
  box.ariaLabel = label;
  box.maxLength = 100;
  box.autocomplete = 'off';
  return box;
}
function optionGroup(select: HTMLSelectElement, name: string, options: HTMLOptionElement[]) {
  if (!options.length) return;
  const group = el('optgroup');
  group.label = name;
  group.append(...options);
  select.add(group);
}

// Both editors stage local changes. The document receives a single command
// on Apply, and closing with Escape never mutates the original.
export function editInputs(
  dialog: HTMLDialogElement,
  design: Design,
  entry: Entry,
  newId: () => string,
  commit: (layers: Layer[], id: string) => void,
) {
  const item = entry.item;
  const linked = item.type === 'instance';
  const all = entries(design.layers);
  const original = linked ? all.find((e) => e.item.id === item.template)?.item : item;
  if (!original) return;
  const ports = inputs(design, original).filter((p) => !linked || p.item.port);
  const title = dialog.querySelector('h2 span')!;
  const help = dialog.querySelector('p')!;
  const content = dialog.querySelector<HTMLElement>('[data-input-list]')!;
  const apply = dialog.querySelector<HTMLButtonElement>('[data-save-inputs]')!;
  const note = dialog.querySelector<HTMLElement>('[role=status]')!;
  const match = dialog.querySelector<HTMLButtonElement>('[data-use-matches]')!;
  const dismiss = () => dialog.close();
  dialog.querySelectorAll<HTMLButtonElement>('[data-close-inputs]').forEach((b) => (b.onclick = dismiss));
  content.replaceChildren();
  note.textContent = '';
  note.removeAttribute('data-loss');
  apply.disabled = false;
  match.hidden = true;
  const save = (change: (node: Layer) => void) => {
    const layers = structuredClone(design.layers);
    const node = entries(layers).find((e) => e.item.id === item.id)!.item;
    change(node);
    dismiss();
    if (JSON.stringify(item) !== JSON.stringify(node)) commit(layers, item.id);
  };
  function state(message: string, problem = false) {
    note.textContent = message;
    note.toggleAttribute('data-loss', problem);
    apply.disabled = problem;
  }
  if (!linked) {
    title.textContent = 'Set up inputs';
    help.textContent = ports.some((p) => p.used)
      ? 'Rename inputs or choose which to share. Linked copies still use the locked inputs.'
      : 'Choose what can change in each copy. This composition supplies the defaults.';
    apply.textContent = item.reusable ? 'Save inputs' : 'Make reusable';
    const name = textBox('Composition name', item.label);
    name.dataset.compositionName = '';
    const heading = el('label', 'Composition name');
    heading.className = 'pg-input-name';
    heading.append(name);
    content.append(heading);
    const hasNames = ports.some((p) => !!p.item.port);
    const fields = ports.map((p) => {
      const wrap = el('div');
      const enable = el('input');
      enable.type = 'checkbox';
      enable.role = 'switch';
      enable.checked = hasNames ? !!p.item.port : true;
      enable.disabled = p.used;
      if (p.used) enable.title = 'In use by a linked composition';
      const label = el('label'),
        detail = el('span');
      label.className = 'pg-switch';
      detail.append(el('strong', p.kind), el('small', p.inherited));
      label.append(enable, detail);
      const box = textBox('Input name for ' + p.inherited, p.name);
      box.dataset.portName = p.item.id;
      box.disabled = !enable.checked;
      enable.onchange = () => {
        box.disabled = !enable.checked;
        validate();
      };
      wrap.append(label, box);
      content.append(wrap);
      return { enable, box, id: p.item.id };
    });
    function validate() {
      const seen = new Map<string, HTMLInputElement>();
      const unnamed = !name.value.trim();
      name.setAttribute('aria-invalid', String(unnamed));
      let duplicates = false,
        blank = false;
      for (const { box } of fields) {
        const key = box.value.trim().toLowerCase();
        const prior = seen.get(key);
        box.setAttribute('aria-invalid', String(!box.disabled && (!key || !!prior)));
        if (box.disabled) continue;
        if (!key) blank = true;
        else if (prior) {
          prior.setAttribute('aria-invalid', 'true');
          duplicates = true;
        } else seen.set(key, box);
      }
      if (unnamed) state('Name this composition.', true);
      else if (blank) state('Name each enabled input.', true);
      else if (duplicates) state('Input names must be unique.', true);
      else state(seen.size + ' of ' + fields.length + ' inputs enabled');
    }
    content.oninput = validate;
    validate();
    apply.onclick = () =>
      save((node) => {
        node.label = name.value.trim();
        node.reusable = true;
        const children = entries([node]);
        for (const f of fields)
          children.find((e) => e.item.id === f.id)!.item.port = f.enable.checked ? f.box.value.trim() : '';
      });
  } else {
    title.textContent = 'Connect inputs';
    help.textContent = 'Defaults come from ' + original.label + '. Changes apply to this instance only.';
    apply.textContent = 'Apply inputs';
    const suggestions: { select: HTMLSelectElement; value: string }[] = [];
    const restoreTemplate = dialog.querySelector<HTMLTemplateElement>('[data-restore-input]')!;
    const outside = outsideSource(design, all)[item.id];
    if (outside) {
      const local = sourceOf(entry, design.tables);
      help.textContent = local
        ? 'Match ' + outside + ' to ' + local.name + ', or use form answers or text.'
        : 'Replace fields from ' + outside + ' with form answers or text.';
    }
    const questions = new Map(
      all.filter((e) => e.item.type === 'question').map((e) => [e.item.id, e.parents[0]!]),
    );
    const changes = ports.map((p) => {
      const { arg, choices, suggestion, table } = inputOptions(design, entry, p);
      const wrap = el('div'),
        detail = el('span');
      const name = String(p.item.port);
      detail.append(el('strong', name), el('small', p.inherited));
      const select = el('select');
      select.ariaLabel = 'Value for ' + name;
      select.dataset.port = p.item.id;
      const missing = outside && !p.localRepeat && p.item.column;
      select.add(new Option(missing ? 'Choose a value' : 'Use original', ''));
      select.add(new Option('Custom text', 'text'));
      optionGroup(
        select,
        table?.name ?? 'Current row',
        choices.filter((c) => c.kind === 'column').map((c) => new Option(c.label, c.key)),
      );
      const groups = new Map<Layer, HTMLOptionElement[]>();
      for (const c of choices)
        if (c.kind === 'answer') {
          const page = questions.get(c.id)!;
          if (!groups.has(page)) groups.set(page, []);
          groups.get(page)!.push(new Option(c.label, c.key));
        }
      for (const [page, options] of groups) optionGroup(select, page.label + ' · Form answers', options);
      const term = p.item.type === 'definition-row';
      const label = textBox('Label for ' + name, String(arg?.label || ''), p.item.label);
      const value = textBox('Text for ' + name, String(arg?.value || (!term && arg?.label) || ''));
      const active = arg?.column
        ? 'column:' + arg.column
        : arg?.answer
          ? 'answer:' + arg.answer
          : value.value
            ? 'text'
            : '';
      if (active && ![...select.options].some((o) => o.value === active))
        select.add(new Option('Existing connection', active));
      select.value = active;
      wrap.append(detail, select);
      if (term) {
        const field = el('label', 'Label');
        field.append(label);
        wrap.append(field);
      }
      const hint = el('small');
      if (suggestion) {
        hint.className = 'pg-suggest';
        detail.append(hint);
        suggestions.push({ select, value: suggestion.key });
      }
      const needsLabel = term && outside && !p.localRepeat && p.item.termColumn;
      // Choosing "Use original" affects only the value. A full restore
      // also clears a replacement label and any hidden fallback text.
      const restore = restoreTemplate.content.firstElementChild!.cloneNode(true) as HTMLButtonElement;
      restore.title = restore.ariaLabel = 'Restore original ' + name;
      restore.onclick = () => {
        select.value = label.value = value.value = '';
        validate();
        select.focus({ preventScroll: true });
      };
      if (!missing && !needsLabel) detail.append(restore);
      const fallback = el('label');
      const caption = el('span');
      fallback.append(caption, value);
      fallback.className = 'pg-fallback';
      wrap.append(fallback);
      content.append(wrap);
      return () => {
        const choice = select.value;
        fallback.hidden = choice !== 'text' && !choice.startsWith('answer:');
        caption.textContent = choice === 'text' ? 'Text' : 'Fallback';
        select.title = select.selectedOptions[0]?.text ?? '';
        restore.hidden = !choice && !label.value;
        select.setAttribute('aria-invalid', String(!!missing && !choice));
        label.setAttribute('aria-invalid', String(!!needsLabel && !label.value.trim()));
        value.setAttribute('aria-invalid', String(choice === 'text' && !value.value.trim()));
        value.placeholder = choice === 'text' ? 'Enter text' : 'Fallback text';
        if (suggestion) {
          hint.textContent = (!choice ? 'Suggested · ' : 'Matched · ') + suggestion.label;
          hint.hidden = !!choice && choice !== suggestion.key;
        }
        return {
          input: p.item.id,
          label: term ? label.value.trim() : '',
          value: fallback.hidden ? '' : value.value.trim(),
          column: choice.startsWith('column:') ? choice.slice(7) : '',
          answer: choice.startsWith('answer:') ? choice.slice(7) : '',
        };
      };
    });
    const selects = content.querySelectorAll('select');
    const initial = changes.map((read) => read());
    const known = new Set(item.children!.map((a) => a.input));
    const changed = (u: Override, i: number) => JSON.stringify(u) !== JSON.stringify(initial[i]);
    let updates: Override[] = [];
    function validate() {
      updates = changes.map((read) => read());
      const active = updates.filter((u) => u.label || u.value || u.column || u.answer);
      const added = active.filter((u) => !known.has(u.input)).length;
      const removed = updates.filter(
        (u, i) => known.has(u.input) && !active.includes(u) && changed(u, i),
      ).length;
      const pending = suggestions.filter((s) => !s.select.value).length;
      match.hidden = !suggestions.length;
      match.disabled = pending === 0;
      match.textContent = pending
        ? 'Use ' + pending + (pending === 1 ? ' match' : ' matches')
        : 'Matches reviewed';
      const empty = updates.some((u, i) => selects[i]?.value === 'text' && !u.value);
      const unassigned = content.querySelectorAll('[aria-invalid=true]').length;
      if (empty) state('Enter text or choose a different value.', true);
      else if (screenSize(entry) + added - removed > screenLimit)
        state('Remove a layer to make room for these inputs.', true);
      else if (unassigned)
        state(unassigned + (unassigned === 1 ? ' field needs a value.' : ' fields need values.'));
      else state(active.length + ' of ' + ports.length + ' customized');
    }
    match.onclick = () => {
      for (const s of suggestions) if (!s.select.value) s.select.value = s.value;
      validate();
    };
    content.oninput = validate;
    content.onchange = validate;
    validate();
    apply.onclick = () => save((node) => applyInputs(node, updates.filter(changed), newId));
  }
  dialog.onclose = () => {
    if (dialog.open) return;
    content.replaceChildren();
    content.oninput = content.onchange = apply.onclick = match.onclick = null;
  };
  dialog.showModal();
}
