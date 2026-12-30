import { panelDialog } from './panel-dialog.ts';
import { labelNewList } from './table-setup.ts';
import { editCalculation, fieldRules } from './calculation-panel.ts';
import { calculatedRows, effectiveTables, relatedFields } from './calculations.ts';
import { type Domain, availableSources, mapSource } from './provenance.ts';
import type { Layer } from './catalog.ts';
import { editRoles, editStates } from './states-panel.ts';
import { stateSuggestions } from './states.ts';
import { editTimeRange, timeBound } from './time-ranges.ts';
import type { Cell } from './checks.ts';
import { newRow, type Design, type Table, type Field } from './model.ts';
import { editData } from './data-operations.ts';

const element = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};
function control(title: string, run: () => void, mark = title) {
  const button = element('button', mark);
  button.type = 'button';
  button.ariaLabel = title;
  button.title = title;
  button.onclick = run;
  return button;
}
function input(name: string, value: string, update: (value: string) => void) {
  const box = element('input');
  box.ariaLabel = name;
  box.value = value;
  box.autocomplete = 'off';
  box.oninput = () => update(box.value);
  return box;
}
// A table edit is a transaction. IDs survive renames, moves and undo.
export function editTables(
  dialog: HTMLDialogElement,
  design: Design,
  selected: string | undefined,
  id: () => string,
  apply: (next: Design) => void,
  cell?: Cell,
  domain?: Domain,
  persistent = false,
  creating = false,
  saved: Layer[] = [],
  allowRoles = false,
) {
  const edit = editData(design, id, persistent);
  const { draft, parents, references, identity } = edit;
  const parts = structuredClone(saved);
  const roles = dialog.querySelector<HTMLButtonElement>('[data-edit-roles]')!;
  roles.hidden = !allowRoles;
  const showRoles = () => {
    roles.textContent = 'Preview roles' + (draft.roles?.length ? ' · ' + draft.roles.length : '');
  };
  showRoles();
  roles.onclick = () => {
    const panel = document.querySelector<HTMLDialogElement>('[data-workflow-states]')!;
    panel.addEventListener('close', showRoles, { once: true });
    editRoles(panel, draft, id, parts);
  };
  const tables = draft.tables;
  // Hold the dialog steady while typing, adding rows and changing tables.
  dialog.style.setProperty('--rows', String(Math.max(0, ...tables.map((t) => t.rows.length))));
  let resize: ResizeObserver | undefined;
  dialog.onclose = () => resize?.disconnect();
  let current = tables.find((t) => t.id === selected) ?? tables[0];
  const list = dialog.querySelector<HTMLElement>('[data-tables]')!;
  const body = dialog.querySelector<HTMLElement>('[data-grid]')!;
  const save = dialog.querySelector<HTMLButtonElement>('[data-apply]')!;
  const notice = dialog.querySelector<HTMLElement>('[data-message]')!;
  const note = dialog.querySelector<HTMLElement>('[data-uses]')!;
  let impact = '';
  let conflict = '';
  function validate() {
    const message = conflict || edit.problem();
    save.disabled = !!message;
    notice.textContent =
      message || impact || 'Save your design to keep these edits. Undo restores the previous tables and bindings.';
    notice.toggleAttribute('data-invalid', !!message);
  }
  function changeTable(table: Table | undefined) {
    current = table;
    draw();
    body.scrollTop = 0;
  }
  function add() {
    const table: Table = { id: id(), name: 'Table ' + (tables.length + 1), fields: [], rows: [] };
    tables.push(table);
    changeTable(table);
    body.querySelector<HTMLInputElement>('[data-table-name]')?.select();
  }
  function nav() {
    list.replaceChildren();
    for (const t of tables) {
      const b = control(t.name, () => changeTable(t));
      const count = element('small', String(t.rows.length));
      b.removeAttribute('aria-label');
      b.append(count);
      b.dataset.table = t.id;
      b.ariaPressed = String(t === current);
      list.append(b);
    }
    list.append(control('New table', add, '＋ New table'));
  }
  function draw() {
    resize?.disconnect();
    const old = body.querySelector<HTMLElement>('.pg-grid-scroll');
    const preserve =
      old && old.dataset.gridId === current?.id ? { left: old.scrollLeft, top: old.scrollTop } : null;
    nav();
    ({ conflict, impact } = edit.connections());
    validate();
    body.replaceChildren();
    note.textContent = '';
    const t = current;
    if (!t) {
      const e = element('section');
      e.className = 'pg-no-data';
      e.append(
        element('h3', 'Create your first table'),
        element('p', 'Give your design its own fields and records. Reuse them across screens.'),
        control('Create table', add, '＋ Create table'),
      );
      body.append(e);
      return;
    }
    const linked = [
      ...new Set(references.filter((r) => r.table === t.id && r.binding === 'table').map((r) => r.name)),
    ];
    note.textContent = linked.length
      ? 'Used by ' +
        linked.slice(0, 3).join(', ') +
        (linked.length > 3 ? ' and ' + (linked.length - 3) + ' more' : '')
      : 'No connections yet';
    note.title = linked.join(', ');
    const tools = element('div');
    tools.className = 'pg-table-tools';
    const title = input('Table name', t.name, (value) => {
      t.name = value;
      nav();
      validate();
    });
    title.dataset.tableName = '';
    title.maxLength = 100;
    const addField = () => {
      const f: Field = { id: id(), name: 'Field ' + (t.fields.length + 1), type: 'text' };
      t.fields.push(f);
      draw();
      body.querySelector<HTMLInputElement>('[data-field-name="' + f.id + '"]')?.select();
    };
    const addRow = () => {
      t.rows.push(newRow(t));
      draw();
      body.querySelector<HTMLInputElement>('tbody tr:last-child input')?.focus();
    };
    const plus = control('Add row', addRow, '＋ Row');
    plus.disabled = !t.fields.length;
    const remove = control(
      'Delete table',
      () => {
        tables.splice(tables.indexOf(t), 1);
        changeTable(tables[0]);
      },
      'Delete table',
    );
    remove.className = 'pg-danger';
    const addColumn = control('Add field', addField, '＋ Field');
    addColumn.className = plus.className = 'pg-table-add';
    tools.append(title, addColumn, plus);
    const calculate = (field?: Field) => editCalculation(panelDialog(dialog.parentElement!, 'calculation'), draft, t, id, column => {
      draw();
      body.querySelector<HTMLInputElement>('[data-field-name="' + column.id + '"]')?.focus();
    }, field);
    if (relatedFields(draft, t).length)
      tools.append(control('Add calculation', () => calculate(), '＋ Calculation'));
    const eligible = t.fields.filter((f) => f.type === 'text' && !f.fact && !f.timeRange && !parents.has(f));
    if (eligible.length) {
      const states = control('States', () => editStates(
        document.querySelector<HTMLDialogElement>('[data-workflow-states]')!, draft, t, eligible, id, parts,
        () => {
          draw();
          body.querySelector<HTMLButtonElement>('[data-define-states]')?.focus();
        },
      ));
      states.dataset.defineStates = '';
      tools.append(states);
    }
    const displays = t.fields.filter((f) => f.timeRange || (eligible.includes(f) && !f.states));
    if (t.fields.some((f) => f.timeRange) || (t.fields.filter(timeBound).length >= 2 && displays.length)) {
      const ranges = control('Time ranges', () =>
        editTimeRange(document.querySelector<HTMLDialogElement>('[data-time-ranges]')!, t, displays, () => {
          draw();
          body.querySelector<HTMLButtonElement>('[data-ranges]')?.focus();
        }));
      ranges.dataset.ranges = '';
      tools.append(ranges);
    }
    // Cancel discards the proposed table together with its new layers.
    // Once applied, the table can be removed independently as usual.
    if (!creating || t.id !== selected) tools.append(remove);
    body.append(tools);
    if (!t.fields.length) {
      const e = element('section');
      e.className = 'pg-no-data';
      e.append(
        element('h3', 'Define the fields'),
        element(
          'p',
          'Choose text, number, date or time for each field. Then enter rows or paste cells from a spreadsheet.',
        ),
        control('Add first field', addField, '＋ Add field'),
      );
      body.append(e);
      return;
    }
    const wrap = element('div');
    wrap.className = 'pg-grid-scroll';
    wrap.dataset.gridId = t.id;
    const info = element('p', 'Select a cell to see its connections or paste rows from a spreadsheet.');
    info.dataset.impact = '';
    const explain = (f: Field) => {
      const links = references.filter((r) => r.table === t.id && r.field === f.id);
      const names = t.fields.filter((other) => other.timeRange &&
        [other.timeRange.start, other.timeRange.end].includes(f.id)).map((other) => other.name);
      const usages = [...names.map((name) => name + ' · Time range'), ...links.map((r) => r.usage)];
      info.replaceChildren(
        element('strong', f.fact ? f.name + ' · ' + f.fact : f.timeRange ? f.name + ' · Time range' : f.name),
        document.createTextNode(usages.length ? ' → ' + usages.join('   /   ') : ' · No bindings yet'),
      );
    };
    const grid = element('table');
    grid.ariaLabel = t.name;
    // Size columns from the draft once per structural edit, never as a
    // side effect of typing in a cell. Keep the cursor and viewport stable.
    const measure = document.createElement('canvas').getContext('2d');
    if (measure) measure.font = '14px ' + getComputedStyle(dialog).fontFamily;
    const header = grid.createTHead().insertRow();
    header.append(element('th', '#'));
    t.fields.forEach((f, i) => {
      const th = element('th');
      const measureWidth = (s: string) => measure?.measureText(s).width ?? s.length * 8;
      let width = Math.max(124, measureWidth(f.name) + 56, measureWidth(f.defaultValue ?? '') + 30);
      if (f.timeRange) width = Math.max(width, measureWidth('Text + time range') + 48);
      if (f.states) for (const state of f.states) width = Math.max(width, measureWidth(state.name) + 44);
      if (parents.has(f)) width = Math.max(width, 216);
      for (const row of t.rows) {
        width = Math.max(width, measureWidth(row[f.id] ?? '') + 30);
        if (width >= 252) break;
      }
      th.style.setProperty('--field-width', Math.min(252, Math.ceil(width)) + 'px');
      const name = input('Field ' + (i + 1) + ' name', f.name, (v) => {
        f.name = v;
        initial.ariaLabel = 'New row default for ' + v;
        const source = th.querySelector<HTMLSelectElement>('[data-column-source]');
        if (source) source.ariaLabel = 'Domain source for ' + v;
        grid.querySelectorAll<HTMLInputElement>('tbody [data-cell$="-' + i + '"]').forEach((cell, j) => {
          cell.ariaLabel = v + ' · Row ' + (j + 1);
        });
        validate();
      });
      name.maxLength = 100;
      name.dataset.fieldName = f.id;
      name.onfocus = () => explain(f);
      const type = element('select');
      type.ariaLabel = 'Field ' + (i + 1) + ' type';
      for (const k of ['text', 'number', 'date', 'time']) type.add(new Option(k[0]!.toUpperCase() + k.slice(1), k));
      type.add(new Option('Dollars', 'usd'));
      type.value = f.money ? 'usd' : f.type;
      type.disabled = !!f.states || !!f.timeRange;
      if (f.states) type.options[0]!.textContent = 'States';
      if (f.timeRange) type.options[0]!.textContent = 'Text + time range';
      type.onfocus = () => explain(f);
      type.onchange = () => {
        if (type.value === 'usd') { f.type = 'number'; f.money = true; }
        else {
          delete f.money;
          f.type = type.value as Field['type'];
        }
        if (f.type !== 'date') delete f.notBefore;
        draw();
      };
      type.disabled ||= parents.has(f);
      const del = control(
        'Remove field ' + (i + 1),
        () => {
          t.fields.splice(i, 1);
          for (const r of t.rows) delete r[f.id];
          draw();
        },
        '×',
      );
      del.className = 'pg-field-remove';
      th.append(name, del);
      if (f.derived) {
        const label = { count: 'Count', sum: 'Sum', remaining: 'Remaining' }[f.derived.kind];
        const button = control('Edit calculation ' + f.name, () => calculate(f), label + '…');
        button.className = 'pg-calculation';
        th.append(button);
      } else th.append(type);
      if (domain && !f.derived) {
        const source = element('select');
        source.ariaLabel = 'Domain source for ' + f.name;
        const available = availableSources(domain, f);
        source.replaceChildren(new Option('Sample only', ''), ...available.map((id) => new Option(id, id)));
        if (f.fact && !available.includes(f.fact)) source.add(new Option(f.fact + ' · review', f.fact));
        source.value = f.fact ?? '';
        source.dataset.columnSource = f.id;
        source.disabled = !!f.states || !!f.timeRange;
        source.onfocus = () => explain(f);
        source.onchange = () => {
          mapSource(domain, f, source.value);
          explain(f);
          validate();
        };
        th.append(source);
      }
      const initial = input('New row default for ' + f.name, f.defaultValue ?? '', (value) => {
        if (value.trim()) f.defaultValue = value;
        else delete f.defaultValue;
        validate();
      });
      initial.placeholder = 'New row default';
      if (parents.has(f)) {
        initial.disabled = true;
        initial.placeholder = 'From parent record';
      }
      initial.dataset.defaultValue = f.id;
      initial.title = 'Used for new rows and for fields left out of a new record form. Existing rows stay the same.';
      initial.onfocus = () => (info.textContent = initial.title);
      if (f.type === 'number') initial.inputMode = 'decimal';
      if (!f.derived && !parents.has(f)) th.append(initial);
      fieldRules(th, t, f, parents.get(f), draw, validate);
      if (initial.parentElement) stateSuggestions(initial, f);
      header.append(th);
    });
    header.append(element('th'));
    const rows = grid.createTBody();
    const projections = () => {
      const resolved = effectiveTables(draft);
      const source = resolved.find(other => other.id === t.id)!;
      return calculatedRows(resolved, { ...source, rowIds: t.rows.map(identity) });
    };
    const hasDerived = t.fields.some(f => f.derived);
    const calculated = hasDerived ? projections() : [];
    function refresh() {
      if (!hasDerived) return;
      const values = projections();
      for (const box of rows.querySelectorAll<HTMLInputElement>('[readonly][data-cell]')) {
        const [i, j] = box.dataset.cell!.split('-').map(Number);
        box.value = box.title = values[i!]![t!.fields[j!]!.id] ?? '';
      }
    }
    t.rows.forEach((r, i) => {
      const row = rows.insertRow();
      row.insertCell().textContent = String(i + 1);
      t.fields.forEach((f, j) => {
        const parent = parents.get(f);
        if (parent) {
          const cell = element('select');
          cell.ariaLabel = f.name + ' · Row ' + (i + 1);
          cell.dataset.cell = i + '-' + j;
          cell.add(new Option('Choose from ' + parent.name, ''));
          parent.rows.forEach((record, k) => {
            const label = parent.fields.filter((col) => !parents.has(col)).slice(0, 2)
              .map((col) => record[col.id]).filter(Boolean).join(' · ');
            cell.add(new Option((k + 1) + ' · ' + label, identity(record)));
          });
          cell.value = r[f.id] ?? '';
          if (cell.selectedIndex < 0) cell.add(new Option('Missing record', r[f.id], false, true));
          cell.onfocus = () => explain(f);
          cell.onchange = () => {
            r[f.id] = cell.value;
            validate();
          };
          row.insertCell().append(cell);
          return;
        }
        const value = f.derived ? calculated[i]?.[f.id] : r[f.id];
        const cell = input(f.name + ' · Row ' + (i + 1), value ?? '', (v) => {
          if (f.derived) return;
          r[f.id] = v;
          refresh();
          validate();
        });
        cell.dataset.cell = i + '-' + j;
        cell.readOnly = !!f.derived;
        cell.title = cell.value;
        cell.addEventListener('change', () => (cell.title = cell.value));
        cell.onfocus = () => explain(f);
        if (f.type === 'number') cell.inputMode = 'decimal';
        if (f.type === 'date') cell.placeholder = 'YYYY-MM-DD';
        if (f.type === 'time') cell.placeholder = 'HH:mm';
        cell.onpaste = (event) => {
          const raw = event.clipboardData?.getData('text/plain')?.replace(/\r?\n$/, '');
          if (!raw || !/[\t\n]/.test(raw)) return;
          event.preventDefault();
          const cells = raw.split(/\r?\n/).map((line) => line.split('\t'));
          if (cells.some((values) => values.length + j > t.fields.length)) {
            notice.textContent = 'Add enough fields for every column before pasting.';
            return;
          }
          if (cells.some(values => values.some((_, offset) => {
            const target = t.fields[j + offset]!;
            return target.derived || parents.has(target);
          }))) {
            notice.textContent = 'Paste into editable fields only. Choose record links in their own cells.';
            return;
          }
          cells.forEach((values, k) => {
            const target = t.rows[i + k] ?? (t.rows[i + k] = newRow(t));
            values.forEach((v, index) => (target[t.fields[j + index]!.id] = v));
          });
          draw();
        };
        row.insertCell().append(cell);
        stateSuggestions(cell, f);
      });
      const actions = row.insertCell();
      actions.className = 'pg-row-edit';
      const up = control(
        'Move row ' + (i + 1) + ' up',
        () => {
          t.rows.splice(i, 1);
          t.rows.splice(i - 1, 0, r);
          draw();
        },
        '↑',
      );
      up.disabled = i === 0;
      actions.append(
        up,
        control(
          'Remove row ' + (i + 1),
          () => {
            t.rows.splice(i, 1);
            draw();
          },
          '×',
        ),
      );
    });
    wrap.append(grid);
    const detail = element('div');
    detail.className = 'pg-grid-summary';
    detail.append(
      element(
        'span',
        t.rows.length +
          (t.rows.length === 1 ? ' row' : ' rows') +
          ' · ' +
          t.fields.length +
          (t.fields.length === 1 ? ' field' : ' fields'),
      ),
      info,
    );
    const arrows = element('div');
    arrows.className = 'pg-scroll-fields';
    const scroll = (direction: number) => {
      const calm =
        matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.dataset.motion === 'reduced';
      wrap.scrollBy({
        left: direction * Math.max(110, wrap.clientWidth - 180),
        behavior: calm ? 'instant' : 'smooth',
      });
    };
    const prev = control('Previous columns', () => scroll(-1), '‹');
    const next = control('Next columns', () => scroll(1), '›');
    arrows.append(prev, next);
    detail.append(arrows);
    body.append(wrap, detail);
    if (preserve) {
      wrap.scrollLeft = preserve.left;
      wrap.scrollTop = preserve.top;
    }
    function sync() {
      arrows.hidden = wrap.scrollWidth <= wrap.clientWidth + 1;
      prev.disabled = wrap.scrollLeft < 1;
      next.disabled = wrap.scrollLeft + wrap.clientWidth >= wrap.scrollWidth - 1;
    }
    wrap.style.scrollPaddingTop = header.offsetHeight + 'px';
    resize = new ResizeObserver(() => {
      wrap.style.scrollPaddingTop = header.offsetHeight + 'px';
      sync();
    });
    resize.observe(wrap);
    wrap.onscroll = sync;
    sync();
  }
  save.onclick = () => {
    if (conflict || edit.problem()) return;
    const next = edit.commit();
    if (creating && selected) labelNewList(next, selected);
    if (creating || JSON.stringify(tables) !== JSON.stringify(design.tables) ||
      JSON.stringify(next.roles) !== JSON.stringify(design.roles)) apply(next);
    dialog.close();
  };
  dialog.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick = () => dialog.close();
  draw();
  const active = list.querySelector<HTMLButtonElement>('[aria-pressed=true]');
  active?.focus({ preventScroll: true });
  if (cell && current?.id === cell.table) {
    const column = current.fields.findIndex((f) => f.id === cell.field);
    const target = cell.row === -1
      ? body.querySelector<HTMLInputElement>('[data-default-value="' + CSS.escape(cell.field) + '"]')
      : body.querySelector<HTMLInputElement>('[data-cell="' + cell.row + '-' + column + '"]');
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'center', inline: 'center' });
    target?.select?.();
  }
}
