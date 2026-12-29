import '../../styles/playground-flow-actions.css';
import { decision, decisionOptions } from './decision.ts';
import { flowActions, followUps, type FlowAction } from './flow-actions.ts';
import { isSplit, type Design } from './model.ts';
import type { Finding } from './checks.ts';
import type { Domain } from './provenance.ts';
import type { ReviewPoint } from './points.ts';
import { button, control, node } from './review-builder.ts';

export type FlowTools = {
  domain?: Domain;
  inspect(finding: Finding): void;
  edit(id: string): void;
  preview(point?: ReviewPoint): void;
};

export function actionPanel(root: HTMLElement, draft: Design, selected: string, current: string,
  pending: boolean, tools: FlowTools, remember: (id: string) => void) {
  const actions = flowActions(draft, tools.domain);
  if (!actions.length) {
    root.append(node('p', 'Connect a screen or add an action in Build a flow to see how the feature works.'));
    return;
  }
  const starts = isSplit(draft) || pending ? [] : decisionOptions(draft, tools.domain);
  const panel = node('div', '', 'pg-flow-index');
  const search = node('input');
  search.type = 'search';
  search.placeholder = 'Find an action, role or state';
  search.ariaLabel = search.placeholder;
  const list = node('div');
  const detail = node('section', '', 'pg-flow-detail');
  detail.ariaLabel = 'Selected action';
  panel.append(search, list);
  root.append(panel, detail);
  const rows = new Map<FlowAction, HTMLButtonElement>();
  const empty = node('p', 'No matching actions.');
  empty.role = 'status';
  const names = (a: FlowAction) => [a.page.label, a.role].filter(Boolean).join(' · ');
  const first = actions.find(a => a.item.id === selected) ?? actions.find(a => a.form?.id === selected) ??
    actions.find(a => a.page.id === current) ?? actions[0]!;
  let selectedRow: HTMLButtonElement | undefined;
  for (const page of draft.layers) {
    const group = node('section');
    const heading = node('h3', page.label);
    group.append(heading);
    for (const action of actions.filter(a => a.page === page)) {
      const row = button('', () => show(action));
      row.dataset.actionId = action.item.id;
      row.append(node('strong', action.label));
      if (action.role) row.append(node('small', action.role));
      if (action.issues.length) row.append(node('small', 'Check settings', 'pg-flow-warning'));
      row.ariaPressed = 'false';
      group.append(row);
      rows.set(action, row);
    }
    if (group.children.length > 1) list.append(group);
  }
  list.append(empty);
  empty.hidden = true;
  function filter() {
    const words = search.value.toLocaleLowerCase().trim().split(/\s+/);
    let match: FlowAction | undefined;
    for (const [action, row] of rows) {
      const text = [names(action), action.label, action.context, ...action.conditions,
        ...action.effects, ...action.behavior].join(' ').toLocaleLowerCase();
      row.hidden = !words.every(w => text.includes(w));
      if (!row.hidden) match ??= action;
    }
    for (const group of list.querySelectorAll('section'))
      group.hidden = !group.querySelector('button:not([hidden])');
    empty.hidden = !!match;
    detail.hidden = !match;
    if (match && selectedRow?.hidden) show(match);
    list.scrollTop = 0;
  }
  search.oninput = filter;
  search.onkeydown = event => {
    if (event.key === 'Escape' && search.value && !event.isComposing) {
      event.preventDefault();
      event.stopPropagation();
      search.value = '';
      filter();
    }
    if (event.key === 'Enter' && !event.isComposing && empty.hidden) {
      event.preventDefault();
      selectedRow?.focus();
    }
  };

  function show(action: FlowAction, next = false) {
    if (next && search.value) {
      search.value = '';
      filter();
    }
    if (selectedRow) selectedRow.ariaPressed = 'false';
    remember(action.item.id);
    selectedRow = rows.get(action)!;
    selectedRow.ariaPressed = 'true';
    const title = node('h3', action.label);
    title.tabIndex = -1;
    const bar = node('div', '', 'pg-flow-lead');
    const identity = node('div');
    identity.append(node('small', names(action)), title);
    bar.append(identity);
    const addEdit = (text: string, id: string) => {
      const edit = button(text, () => tools.edit(id));
      edit.disabled = pending;
      bar.append(edit);
    };
    addEdit('Edit action', action.item.id);
    if (action.form && action.form !== action.item) addEdit('Edit form', action.form.id);
    detail.replaceChildren(bar);
    for (const issue of action.issues) {
      const repair = button(issue.message + ' →', () => tools.inspect(issue), 'pg-flow-warning');
      repair.disabled = pending;
      detail.append(repair);
    }
    const cues = node('dl');
    function line(label: string, lines: string[]) {
      if (!lines.length) return;
      const values = node('dd');
      for (const value of lines) values.append(node('div', value));
      cues.append(node('dt', label), values);
    }
    if (action.context) line('Records', [action.context]);
    line('Requires', action.conditions);
    line('Result', action.effects);
    line('Interaction', action.behavior);
    detail.append(cues);
    const options = starts.find(s => s.action === action.item.id)?.starts;
    const launch = node('div', '', 'pg-flow-launch');
    if (pending) launch.append(node('small', 'Apply or cancel the map changes before editing or trying this flow.'));
    else if (options?.length) {
      const picker = control(launch, 'Start from', node('select'));
      options.forEach((start, i) => picker.add(new Option(start.label, String(i))));
      launch.append(button('Preview action', () => {
        const start = options[picker.selectedIndex]!;
        tools.preview(decision(draft, { action: action.item.id, ...start }, tools.domain).point);
      }));
    } else launch.append(button('Preview from start', () => tools.preview()));
    detail.append(launch);
    const follow = followUps(action, actions);
    if (follow.length) {
      const group = node('section');
      group.append(node('h4', 'Possible next actions'));
      for (const following of follow) {
        const go = button('', () => show(following, true));
        go.append(node('strong', following.label), node('small', names(following)));
        group.append(go);
      }
      detail.append(group);
    }
    detail.scrollTop = 0;
    if (next) {
      selectedRow.scrollIntoView({ block: 'nearest' });
      title.focus({ preventScroll: true });
    }
  }
  show(first);
  rows.get(first)!.scrollIntoView({ block: 'nearest' });
  search.focus({ preventScroll: true });
}
