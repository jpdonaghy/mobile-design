import { prepareEdit } from './operations.ts';
import { type Finding } from './checks.ts';
import { layoutFindings } from './findings.ts';
import type { Scenario } from './document.ts';
import { components } from './catalog.ts';
import type { Design } from './model.ts';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, label: string) {
  const element = document.createElement(tag);
  element.textContent = label;
  return element;
}

export function designReview(root: HTMLElement, visit: (issue: Finding) => void) {
  const button = root.querySelector<HTMLButtonElement>('[data-do=checks]')!;
  const dialog = root.querySelector<HTMLDialogElement>('[data-review]')!;
  const heading = dialog.querySelector('h2 span')!;
  const help = dialog.querySelector('p')!;
  const list = dialog.querySelector<HTMLElement>('[data-findings]')!;
  const footer = dialog.querySelector('footer')!;
  const note = footer.querySelector('small')!;
  const apply = dialog.querySelector<HTMLButtonElement>('[data-apply-review]')!;
  const next = dialog.querySelector<HTMLButtonElement>('[data-next-review]')!;
  const close = () => dialog.close();
  dialog.querySelector<HTMLButtonElement>('[data-close-review]')!.onclick = close;
  dialog.querySelector<HTMLButtonElement>('[data-cancel-review]')!.onclick = close;
  dialog.onclose = () => {
    if (dialog.open) return;
    list.replaceChildren();
    apply.onclick = next.onclick = null;
  };
  let last: Design | undefined;
  let findings: Finding[] = [];
  let issues = new Map<string, Finding[]>();

  // Selection, folds, zoom and Preview share the immutable layer and table trees.
  let prior: Finding[] | undefined;
  let priorScenarios = '';
  function refresh(design: Design, extra: Finding[], scenarios: Scenario[]) {
    const stamp = JSON.stringify(scenarios);
    if (
      last?.layers === design.layers &&
      last.tables === design.tables &&
      last.points === design.points &&
      last.alternate?.layers === design.alternate?.layers &&
      extra === prior &&
      stamp === priorScenarios
    )
      return;
    prior = extra;
    last = design;
    priorScenarios = stamp;
    findings = layoutFindings(design, scenarios, extra);
    issues = new Map();
    for (const f of findings)
      if (!f.standalone) {
        if (!issues.has(f.id)) issues.set(f.id, []);
        issues.get(f.id)!.push(f);
      }
    const count = findings.filter((f) => !f.standalone).length;
    button.toggleAttribute('data-alert', count > 0);
    button.toggleAttribute('data-info', !count && !!findings.length);
    button.querySelector('span')!.textContent = count
      ? count + (count === 1 ? ' issue' : ' issues')
      : 'Checks';
    button.ariaLabel = 'Design checks, ' + count + (count === 1 ? ' issue' : ' issues');
  }
  // Keep any existing field help when checks refresh or the Inspector switches layers.
  const annotations: Array<() => void> = [];
  function annotate(id: string, form: HTMLElement, rows: Map<string, HTMLElement>) {
    for (const [key, row] of rows) row.toggleAttribute('data-problem', issues.has(key));
    while (annotations.length) annotations.pop()!();
    for (const finding of issues.get(id) ?? []) {
      const prop = form.querySelector<HTMLElement>('[data-prop="' + finding.key + '"]');
      if (!prop || prop.hidden) continue;
      prop.dataset.concern = '';
      const hint = el('small', finding.message);
      hint.dataset.checkHint = '';
      hint.id = 'pg-check-' + annotations.length;
      prop.append(hint);
      const target = prop.querySelector<HTMLElement>('[role=group], input, select, textarea');
      const help = target?.getAttribute('aria-describedby');
      target?.setAttribute('aria-describedby', help ? help + ' ' + hint.id : hint.id);
      annotations.push(() => {
        prop.removeAttribute('data-concern');
        hint.remove();
        if (help) target?.setAttribute('aria-describedby', help);
        else target?.removeAttribute('aria-describedby');
      });
    }
  }

  function show() {
    list.replaceChildren();
    const total = findings.filter((f) => !f.standalone).length;
    dialog.dataset.result = total ? 'issues' : 'clear';
    heading.textContent = total ? 'Design checks' : 'No issues found';
    const screens = last!.layers.length;
    help.textContent = total
      ? (total === 1 ? '1 issue needs' : total + ' issues need') +
        ' attention. Select an issue to go to its source.'
      : 'Checked data, compositions, actions and navigation across ' +
        screens +
        (screens === 1 ? ' screen.' : ' screens.');
    footer.hidden = true;
    for (const standalone of [false, true]) {
      const group = findings.filter((f) => !!f.standalone === standalone);
      if (!group.length) continue;
      if (standalone) list.append(el('h3', 'Standalone screens'));
      for (const f of group) {
        const go = el('button', '');
        go.dataset.finding = f.id;
        const body = el('span', '');
        body.append(el('strong', f.path), el('small', f.message));
        go.append(
          body,
          el(
            'em',
            f.key === 'scenario' || f.key === 'point'
              ? 'Repair'
              : f.cell
                ? 'Data'
                : standalone
                  ? 'View'
                  : 'Inspect',
          ),
        );
        go.onclick = () => {
          close();
          visit(f);
        };
        list.append(go);
      }
    }
    dialog.showModal();
  }

  function propose(before: Design, draft: Design, commit: (next: Design) => void) {
    const edit = prepareEdit(before, draft);
    const affected = edit.changes;
    if (!affected.length) {
      commit(edit.apply());
      return;
    }
    list.replaceChildren();
    dialog.dataset.result = 'review';
    heading.textContent = 'Review connections';
    const first = affected[0]!;
    const change =
      first.from &&
      first.to &&
      first.from !== first.to &&
      affected.every((c) => c.from === first.from && c.to === first.to)
        ? 'Changing from ' + first.from + ' to ' + first.to
        : 'This edit';
    help.textContent =
      change +
      ' affects ' +
      affected.length +
      (affected.length === 1 ? ' connection' : ' connections') +
      '. Choose a replacement or disconnect each one.';
    footer.hidden = false;
    function options(select: HTMLSelectElement, change: (typeof affected)[number], waiting = false) {
      select.disabled = waiting;
      select.replaceChildren(new Option(waiting ? 'Choose original first' : 'Choose replacement', ''));
      select.options[0]!.disabled = true;
      for (const field of change.choices()) select.add(new Option(field.name, field.id));
      select.add(new Option(change.fallback ? 'Disconnect · ' + change.fallback : 'Disconnect', ''));
      select.selectedIndex = 0;
    }
    // An override belongs with its instance. Different screens can reuse the
    // same layer name, so group by identity and display the screen as context.
    const groups = new Map<string, HTMLElement>();
    const replacing = new Set(affected.filter((c) => c.key === 'template').map((c) => c.entry.item));
    let current = -1;
    const selects = affected.map((change, index) => {
      const { entry, key, label, previous } = change;
      const parent = entry.parents.at(-1);
      const owner = entry.item.type === 'argument' && parent ? parent : entry.item;
      let group = groups.get(owner.id);
      if (!group) {
        group = el('section', '');
        const screen = entry.parents[0];
        const title = el('h3', '');
        title.id = 'pg-connection-' + groups.size;
        if (screen && screen !== owner)
          title.append(el('span', screen.label || components[screen.type]!.name));
        const name = owner.label || components[owner.type]!.name;
        title.append(el('strong', change.copy ? 'Copy of ' + name : name));
        title.title = [...title.children].map((part) => part.textContent).join(' / ');
        group.setAttribute('aria-labelledby', title.id);
        group.append(title);
        list.append(group);
        groups.set(owner.id, group);
      }
      const row = el('label', '');
      const detail = el('span', '');
      const alias = owner !== entry.item && entry.item.label;
      detail.append(el('strong', alias || label), el('small', alias ? label + ' · ' + previous : previous));
      const select = el('select', '');
      select.dataset.reconnect = key;
      options(select, change, key === 'input' && replacing.has(owner));
      select.onfocus = () => {
        current = index;
      };
      select.onchange = () => {
        for (const reset of edit.choose(index, select.value))
          options(selects[reset]!, affected[reset]!);
        validate();
      };
      row.append(detail, select);
      group.append(row);
      return select;
    });
    next.onclick = () => {
      for (let offset = 1; offset <= selects.length; offset++) {
        const target = selects[(current + offset) % selects.length]!;
        if (target.disabled || (target.selectedIndex && target.ariaInvalid !== 'true')) continue;
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'center' });
        return;
      }
    };
    function validate() {
      let open = 0,
        removed = 0,
        conflict = false;
      for (const [index, select] of selects.entries()) {
        const invalid = edit.invalid(index);
        select.setAttribute('aria-invalid', String(invalid));
        select.toggleAttribute('data-disconnect', !!select.selectedIndex && !select.value);
        select.title = select.selectedOptions[0]!.text;
        if (invalid) conflict = true;
        if (!select.selectedIndex) open++;
        else if (!select.value) removed++;
      }
      apply.disabled = !!open || conflict;
      next.hidden = !apply.disabled || selects.length === 1;
      note.textContent = conflict
        ? 'Choose a distinct, compatible target for each connection.'
        : open
          ? open + ' left to review'
          : removed
            ? removed + (removed === 1 ? ' connection will be removed.' : ' connections will be removed.')
            : 'All connections mapped';
      note.toggleAttribute('data-loss', removed > 0 || conflict);
    }
    validate();
    apply.onclick = () => {
      validate();
      if (!apply.disabled) {
        close();
        commit(edit.apply());
      }
    };
    dialog.showModal();
  }
  return { refresh, annotate, show, propose, firstIssue: (id: string) => issues.get(id)?.[0], visit };
}
