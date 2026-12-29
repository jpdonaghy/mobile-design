// Two ordinary Preview sessions. Each owns its Flutter surface, visit, participants and records.
import { profiles } from '../preview/profiles.js';
import { decision } from './decision.ts';
import { domainPanel, loadDomain } from './domain-panel.ts';
import { deserialize } from './document.ts';
import { outsideSource } from './compositions.ts';
import type { CapturedVisit } from './record-review.ts';
import { targetEntry } from './operations.ts';
import { button, letter, node, type Pair } from './review-builder.ts';

export async function preview(pair: Pair, i: number, signal: AbortSignal) {
  const side = pair.sides[i]!;
  const design = deserialize(side.document).design;
  const model = decision(design, side, await loadDomain(side.domain));
  const entry = targetEntry(design, side.action);
  const name = letter(i);
  const column = node('section', '', 'dr-side');
  column.setAttribute('aria-label', 'Alternative ' + name);
  const title = node('h3', name + ' · ' + side.document.name);
  const journey = node('ol', '', 'dr-path');
  journey.setAttribute('aria-label', 'Reviewed journey ' + name);
  const stop = (step: string, text: string) => {
    const line = node('li');
    line.append(node('small', step), node('strong', text));
    journey.append(line);
  };
  stop('Start', model.details.slice(0, 2).join(' · '));
  stop('Action', model.action.label);
  stop(model.action.operation ? 'Operation' : 'Result', model.result);
  const caption = node('div', 'Revision ' + side.number + ' · ' + model.page.label, 'dr-caption');
  const controls = node('div', '', 'dr-bar');
  const summary = node('div', '', 'dr-sim');
  summary.dataset.simControls = '';
  const people = node('label', 'Current participant');
  people.dataset.people = '';
  const picker = node('select');
  picker.dataset.rolePicker = '';
  picker.setAttribute('aria-label', 'Participant ' + name);
  const participants = node('span');
  participants.dataset.participants = '';
  people.append(picker, participants);
  const status = node('span');
  status.dataset.simStatus = '';
  status.role = 'status';
  const events = node('div', '', 'dr-bar');
  events.dataset.simEvents = '';
  summary.append(people, status, events);

  const frame = node('div', '', 'dr-frame');
  const host = node('div');
  const { width, height } = pair.layout === 'phone' ? profiles.iphone : profiles.ipad;
  frame.style.aspectRatio = width + '/' + height;
  Object.assign(host.dataset, { auraView: '', scene: 'playground', mode: 'tile', material: 'glass',
    screen: width + 'x' + height, textScale: String(pair.scale), playground: '' });
  frame.append(host);
  const context = node('div', model.details.slice(2).join(' · '), 'dr-caption');
  const next = node('div', model.next.length ? 'Then try ' + model.next.join(' or ') : '', 'dr-caption');
  const commands = node('ol', '', 'dr-actions');
  commands.setAttribute('aria-label', 'Available actions ' + name);
  const live = node('div', 'Loading available actions…', 'dr-caption');
  live.role = 'status';
  const tip = node('div', model.point.hint ?? '', 'dr-caption');
  const current = node('strong', '', 'dr-outcome');
  current.role = 'status';
  // Ask Preview for its real overlay. A blocked, cancelled or failed change
  // must never be described as the outcome just because a button was pressed.
  const record = side.row ?? model.point.start.record?.row;
  const table = design.tables.find(t => t.id === model.action.source);
  const field = table?.fields.find(f => f.id === model.action.property);
  const rowIndex = table?.rowIds?.indexOf(record ?? '') ?? -1;
  host.addEventListener('aura:current-point', e => {
    const visit: CapturedVisit = JSON.parse((e as CustomEvent<string>).detail);
    if (!field || !record || visit.error) return;
    const change = visit.changes.find(c => c.table === table?.id && c.row === record);
    const value = change && !change.cells ? 'Removed' : change?.cells?.[field.id] ?? table?.rows[rowIndex]?.[field.id];
    current.textContent = 'Now · ' + field.name + ' · ' + (value || 'Empty');
  }, { signal });
  let ready!: (offered: boolean) => void;
  const offered = new Promise<boolean>(resolve => { ready = resolve; });
  column.append(title, caption, journey, context, next, tip, controls, summary, current, live, commands, frame);

  // These are the actual enabled callbacks Flutter offered for this visit.
  // A repeat is identified by its stable row, even if the labels are identical.
  type Command = { id: string; row?: string; label: string; token: string };
  host.addEventListener('aura:preview-actions', event => {
    const data: { run: number; page: string; person?: string; dialog?: string; actions: Command[] } =
      JSON.parse((event as CustomEvent<string>).detail);
    const session = panel.session;
    if (!('run' in session) || data.run !== session.run) return;
    const focused = commands.contains(document.activeElement);
    const actions = data.actions;
    live.textContent = data.dialog || (actions.length ? 'Available now' : 'No actions on this screen. Explore the preview or reset.');
    commands.replaceChildren();
    for (const action of actions) {
      const start = model.point.start;
      const targetRow = start.record?.collection && 'pointRow' in session
        ? 'sample:' + session.pointRow : (side.row ?? start.record?.row);
      const reviewed = data.page === start.page && (data.person ?? '') === (start.person ?? '') &&
        action.id === side.action && (!action.row || action.row === targetRow);
      const repeated = action.row && actions.some(a => a !== action && a.id === action.id);
      const table = repeated ? design.tables.find(t => t.rowIds?.includes(action.row!)) : undefined;
      const index = table?.rowIds?.indexOf(action.row!) ?? -1;
      const row = table?.rows[index];
      const suffix = repeated ? ' · ' + (row && table
        ? [row[table.fields[0]!.id], 'Row ' + (index + 1)].filter(Boolean).join(' · ')
        : reviewed ? model.details[0] : 'Item ' + (actions.indexOf(action) + 1)) : '';
      const item = node('li');
      const invoke = button(action.label + suffix, () => {
        const stale = host.dispatchEvent(new CustomEvent('aura:invoke-preview-action', {
          detail: action.token, cancelable: true,
        }));
        if (stale) live.textContent = 'This action changed. Check the preview or reset this side.';
      });
      if (reviewed) {
        invoke.dataset.reviewed = '';
        item.append(node('small', 'Reviewed action'));
      }
      item.append(invoke);
      if (reviewed) commands.prepend(item);
      else commands.append(item);
    }
    ready(!!commands.querySelector('[data-reviewed]'));
    if (field && !data.dialog) host.dispatchEvent(new Event('aura:request-point'));
    if (focused) (commands.querySelector('button') ?? expand).focus({ preventScroll: true });
  }, { signal });

  let started = false;
  const panel = domainPanel(column, signal, { refresh });
  function refresh() {
    if (signal.aborted) return;
    const view = panel.display(design, design, entry, 'preview', false);
    if (!started) return;
    const wire = JSON.stringify({
      outsideSource: outsideSource(design), layers: view.layers, tables: view.tables,
      page: design.layers.findIndex(p => p.id === model.page.id), ...panel.session,
      selected: side.action, step: 0, preview: true, actionBridge: true, compact: false, state: '', focus: '',
    });
    if (host.dataset.playground !== wire) host.dataset.playground = wire;
  }
  function reset() {
    current.textContent = '';
    panel.play(model.point);
    started = true;
    refresh();
  }
  const expand = button('Expand ' + name, () => {
    const expanded = column.classList.toggle('dr-expanded');
    expand.textContent = (expanded ? 'Shrink ' : 'Expand ') + name;
    expand.ariaPressed = String(expanded);
    expand.scrollIntoView({ block: 'nearest' });
  });
  controls.append(button('Reset ' + name, reset), expand);
  panel.scope(side.domain ?? '', 'review/' + name);
  refresh();
  await panel.ready;
  if (!signal.aborted) reset();
  return { column, host, controls, model, design, offered };
}
