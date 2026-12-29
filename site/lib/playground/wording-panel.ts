import type { Design } from './model.ts';
import { replaceWording, wordingIndex, wordingPreview } from './wording.ts';

function line(tag: 'small' | 'strong' | 'h3', text: string) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

export function showWording(dialog: HTMLDialogElement, current: () => Design, study: string,
  search: string, commit: (draft: Design) => void) {
  const input = (name: string) => dialog.querySelector<HTMLInputElement>('[data-' + name + ']')!;
  const find = input('find-text'), replace = input('new-text');
  const match = input('match-case'), whole = input('whole-word'), all = input('all-wording');
  const list = dialog.querySelector<HTMLElement>('[data-wording-list]')!;
  const status = dialog.querySelector<HTMLElement>('[role=status]')!;
  const apply = dialog.querySelector<HTMLButtonElement>('[data-apply-wording]')!;
  const base = current();
  const index = wordingIndex(base, study);
  const omitted = new Set<string>();
  const query = () => ({ find: find.value, replace: replace.value, matchCase: match.checked, wholeWord: whole.checked });
  let selected = new Set<string>();

  function show(clear: boolean) {
    const preview = wordingPreview(index, query());
    const ready = !!replace.value.trim();
    const rows = new Map<string, HTMLInputElement>();
    function update() {
      const changes = preview.filter(field => rows.get(field.id)?.checked);
      selected = new Set(changes.map(field => field.id));
      all.checked = !!rows.size && selected.size === rows.size;
      all.disabled = !rows.size;
      all.indeterminate = !!selected.size && !all.checked;
      const invalid = changes.filter(field => field.problem).length;
      apply.disabled = !ready || !selected.size || !!invalid;
      status.textContent = !find.value.trim() ? 'Enter text to find.' :
        !preview.length ? 'No matching display text.' :
        !rows.size ? 'No changes.' :
        ready && invalid ? 'Shorten or deselect highlighted text.' :
        selected.size + ' of ' + rows.size + ' selected';
    }
    const fragment = document.createDocumentFragment();
    let page = '';
    let headingId = '';
    for (const field of preview) {
      if (ready && field.before === field.after) continue;
      if (field.page !== page) {
        page = field.page;
        const heading = line('h3', page);
        headingId = heading.id = 'pg-wording-page-' + rows.size;
        fragment.append(heading);
      }
      const row = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = !omitted.has(field.id);
      rows.set(field.id, box);
      box.onchange = () => {
        if (box.checked) omitted.delete(field.id);
        else omitted.add(field.id);
        update();
      };
      const description = document.createElement('span');
      description.id = 'pg-wording-change-' + rows.size;
      box.setAttribute('aria-labelledby', headingId + ' ' + description.id);
      description.append(line('small', field.component + ' · ' + field.name));
      const text = (value: string) => field.question ? value + ' · ' + value + '?' : value;
      description.append(line('strong', text(field.before)));
      if (ready) {
        const next = line('small', field.problem || '→ ' + text(field.after));
        next.toggleAttribute('data-problem', !!field.problem);
        description.append(next);
      }
      row.append(box, description);
      fragment.append(row);
    }
    list.replaceChildren(fragment);
    if (clear) list.scrollTop = 0;
    all.onchange = () => {
      for (const [id, box] of rows) {
        box.checked = all.checked;
        if (all.checked) omitted.delete(id);
        else omitted.add(id);
      }
      update();
    };
    update();
  }

  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-close-wording]'))
    button.onclick = () => dialog.close();
  apply.onclick = () => {
    if (current() !== base) {
      apply.disabled = true;
      status.textContent = 'Design changed. Reopen Find and replace.';
      return;
    }
    let draft: Design;
    try {
      draft = replaceWording(base, study, query(), selected);
    } catch (e) {
      status.textContent = (e as Error).message;
      return;
    }
    dialog.close();
    commit(draft);
  };
  dialog.onclose = () => {
    find.value = replace.value = status.textContent = '';
    find.oninput = replace.oninput = match.onchange = whole.onchange = all.onchange = apply.onclick = null;
    list.replaceChildren();
    dialog.onclose = null;
  };
  match.checked = whole.checked = false;
  find.value = search;
  find.oninput = match.onchange = whole.onchange = () => show(true);
  replace.oninput = () => show(false);
  show(true);
  dialog.showModal();
  if (search) replace.focus();
}
