import { applyStateNames, stateUses, values } from './states.ts';
import type { Layer } from './catalog.ts';
import type { Design, Field, Table } from './model.ts';

// Edit a draft of the names. Apply them to the Data transaction together,
// so swapping two names cannot merge the records in between.
export function editStates(dialog: HTMLDialogElement, draft: Design, table: Table, fields: Field[],
  id: () => string, parts: Layer[], refresh: () => void) {
  const select = dialog.querySelector('select')!;
  select.replaceChildren(...fields.map((f) => new Option(f.name, f.id)));
  select.value = (fields.find((f) => f.states) ?? fields.find((f) => /^status$/i.test(f.name)) ?? fields[0]!).id;
  const panel = dialog.querySelector<HTMLElement>('[data-state-names]')!;
  const notice = dialog.querySelector('small')!;
  const add = dialog.querySelector<HTMLButtonElement>('[data-add-state]')!;
  const close = () => dialog.close();
  dialog.querySelector<HTMLButtonElement>('header button')!.onclick = close;
  dialog.querySelector<HTMLButtonElement>('footer button')!.onclick = close;
  function draw() {
    const field = fields.find((f) => f.id === select.value)!;
    const uses = stateUses(draft, field, parts);
    const samples = table.rows.map((row) => row[field.id]?.trim());
    const inferred = new Set([field.defaultValue, ...samples,
      ...uses.flatMap(({layer, key}) => values(layer[key]))].filter((v): v is string => !!v));
    const states = field.states ?? [...inferred].map((name) => ({id: id(), name}));
    panel.replaceChildren();
    notice.textContent = '';
    function row(key: string, name = '') {
      const group = document.createElement('div');
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.value = name;
      input.name = key;
      input.maxLength = 80;
      input.required = true;
      label.append(name ? 'State · ' + name : 'New state', input);
      const refs = uses.filter(({layer, key}) => values(layer[key]).includes(name));
      const count = samples.filter((s) => s === name).length;
      const description = document.createElement('small');
      const details = [...new Set(refs.map((u) => u.label))];
      if (count) details.unshift(count + (count === 1 ? ' record' : ' records'));
      if (field.defaultValue === name) details.unshift('New row default');
      description.textContent = details.join(' · ');
      description.id = 'uses-' + key;
      input.setAttribute('aria-describedby', description.id);
      group.append(label, description);
      if (!details.length) {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = 'Remove';
        remove.ariaLabel = 'Remove ' + (name || 'new state');
        remove.onclick = () => group.remove();
        group.append(remove);
      }
      panel.append(group);
      return input;
    }
    for (const state of states) row(state.id, state.name);
    if (!states.length) row(id());
    add.onclick = () => row(id()).focus();
    dialog.querySelector('form')!.onsubmit = (event) => {
      event.preventDefault();
      const next = [...panel.querySelectorAll('input')].map((input) => ({id: input.name, name: input.value.trim()}));
      const names = new Set(next.map((s) => s.name.toLowerCase()));
      if (names.size !== next.length || next.some((s) => !s.name || s.name.includes('|') || s.name.startsWith('@state:'))) {
        notice.textContent = 'Use distinct names without | or the reserved @state: prefix.';
        return;
      }
      applyStateNames(draft, field, states, next, parts);
      close();
      refresh();
    };
  }
  select.onchange = draw;
  draw();
  dialog.showModal();
}
