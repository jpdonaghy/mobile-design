import { applyStateNames, stateUses, values } from './states.ts';
import type { Layer } from './catalog.ts';
import { entries, layouts, type Design, type Field, type Table } from './model.ts';

type Name = { id: string; name: string };

// Both kinds of names have stable IDs. Keep used names editable, show the
// author where they are referenced and allow removal of unused names only.
function namesDialog(dialog: HTMLDialogElement, title: string, noun: string, description: string, id: () => string) {
  const select = dialog.querySelector('select')!;
  const panel = dialog.querySelector<HTMLElement>('[data-state-names]')!;
  const notice = dialog.querySelector('footer small')!;
  const add = dialog.querySelector<HTMLButtonElement>('[data-add-state]')!;
  const close = () => dialog.close();
  dialog.querySelector('h2')!.textContent = title;
  dialog.querySelector('p')!.textContent = description;
  const cancel = dialog.querySelector<HTMLButtonElement>('header button')!;
  cancel.ariaLabel = 'Close ' + title.toLowerCase();
  cancel.onclick = close;
  dialog.querySelector<HTMLButtonElement>('footer button')!.onclick = close;
  dialog.querySelector<HTMLButtonElement>('[type=submit]')!.textContent = 'Use ' + noun + 's';
  add.textContent = '＋ Add ' + noun;
  const label = noun[0]!.toUpperCase() + noun.slice(1);

  function draw(names: Name[], uses: (name: Name) => string[], apply: (next: Name[]) => string | void) {
    panel.replaceChildren();
    notice.textContent = '';
    function row(key: string, name = '') {
      const group = document.createElement('div');
      const field = document.createElement('label');
      const input = document.createElement('input');
      input.value = name;
      input.name = key;
      input.maxLength = noun === 'role' ? 48 : 80;
      input.required = true;
      field.append(name ? label + ' · ' + name : 'New ' + noun, input);
      const details = name ? uses({ id: key, name }) : [];
      const description = document.createElement('small');
      description.textContent = details.join(' · ');
      description.id = 'uses-' + key;
      input.setAttribute('aria-describedby', description.id);
      group.append(field, description);
      if (!details.length) {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = 'Remove';
        remove.ariaLabel = 'Remove ' + (name || 'new ' + noun);
        remove.onclick = () => group.remove();
        group.append(remove);
      }
      panel.append(group);
      return input;
    }
    for (const name of names) row(name.id, name.name);
    if (!names.length) row(id());
    add.onclick = () => row(id()).focus();
    dialog.querySelector('form')!.onsubmit = (event) => {
      event.preventDefault();
      const next = [...panel.querySelectorAll('input')].map((input) => ({ id: input.name, name: input.value.trim() }));
      const distinct = new Set(next.map((s) => s.name.toLowerCase()));
      if (distinct.size !== next.length || next.some((s) => !s.name)) {
        notice.textContent = 'Use a distinct name for each ' + noun + '.';
        return;
      }
      const message = apply(next);
      if (message) notice.textContent = message;
      else close();
    };
  }
  return { select, draw };
}

export function editStates(dialog: HTMLDialogElement, draft: Design, table: Table, fields: Field[],
  id: () => string, parts: Layer[], refresh: () => void) {
  const { select, draw } = namesDialog(dialog, 'States', 'state',
    'Use a name once across records, filters and actions. Renaming keeps their connections. Review any messages you wrote separately.', id);
  select.parentElement!.hidden = false;
  select.replaceChildren(...fields.map((f) => new Option(f.name, f.id)));
  select.value = (fields.find((f) => f.states) ?? fields.find((f) => /^status$/i.test(f.name)) ?? fields[0]!).id;
  function showField() {
    const field = fields.find((f) => f.id === select.value)!;
    const uses = stateUses(draft, field, parts);
    const samples = table.rows.map((row) => row[field.id]?.trim());
    const inferred = new Set([field.defaultValue, ...samples,
      ...uses.flatMap(({ layer, key }) => values(layer[key]))].filter((v): v is string => !!v));
    const states = field.states ?? [...inferred].map((name) => ({ id: id(), name }));
    draw(states, ({ name }) => {
      const refs = uses.filter(({ layer, key }) => values(layer[key]).includes(name));
      const count = samples.filter((s) => s === name).length;
      const details = [...new Set(refs.map((u) => u.label))];
      if (count) details.unshift(count + (count === 1 ? ' record' : ' records'));
      if (field.defaultValue === name) details.unshift('New row default');
      return details;
    }, (next) => {
      if (next.some((s) => s.name.includes('|') || s.name.startsWith('@state:')))
        return 'Use names without | or the reserved @state: prefix.';
      applyStateNames(draft, field, states, next, parts);
      refresh();
    });
  }
  select.onchange = showField;
  showField();
  dialog.showModal();
}

export function editRoles(dialog: HTMLDialogElement, draft: Design, id: () => string, parts: Layer[]) {
  const { select, draw } = namesDialog(dialog, 'Preview roles', 'role',
    'Start with the first role. Each role has its own screen and drafts. All share the same records. Set Available to on a button, record action or form in the Inspector. These roles simulate access in Preview only.', id);
  select.parentElement!.hidden = true;
  select.onchange = null;
  const layers = [...layouts(draft).flatMap((layout) => entries(layout.layers)), ...entries(parts)];
  draw(draft.roles ?? [{ id: id(), name: 'Requester' }, { id: id(), name: 'Reviewer' }], (role) => [
    ...layers.filter((e) => e.item.availableTo === role.id).map((e) => e.item.label || e.item.type),
    ...(draft.points ?? []).filter((p) => p.start.person === role.id).map((p) => 'Review point · ' + p.name),
  ], (next) => {
    if (next.length === 1) return 'Use at least two roles or remove both for a shared preview.';
    if (next.length) draft.roles = next;
    else delete draft.roles;
  });
  dialog.showModal();
}
