import { effectiveTables } from './calculations.ts';
// Two ordinary Preview sessions. Each owns its Flutter surface, visit, participants and records.
import { profiles } from '../preview/profiles.js';
import { decisionConflicts } from './checks.ts';
import { decision } from './decision.ts';
import { domainPanel, loadDomain } from './domain-panel.ts';
import { deserialize, type Document } from './document.ts';
import { entries, sourceOf, type Design } from './model.ts';
import type { ReviewPoint } from './points.ts';
import { outsideSource } from './compositions.ts';
import type { CapturedVisit } from './record-review.ts';
import type { Checkpoint, JourneyView } from './journey-contract.ts';
import { targetEntry } from './operations.ts';
import { observeRecord, ruleGuide } from './review-handoff.ts';
import { domainFor } from './provenance.ts';
import { button, letter, node, sideMark, type Pair, type Saved } from './review-builder.ts';

export async function preview(pair: Pair, i: number, signal: AbortSignal) {
  const side = pair.sides[i]!;
  const design = deserialize(side.document).design;
  const domain = await loadDomain(side.domain);
  const model = decision(design, side, domain);
  const guide = ruleGuide(model, design, domain && domainFor(domain, design));
  const name = letter(i);
  const view = await playback({
    signal, design, name, domain: side.domain, point: model.point, decision: { model, side },
    title: side.document.name, layout: pair.layout, scale: pair.scale,
  });
  return { ...view, model, design, guide };
}

// A proposal may add a whole journey, including a first screen with no
// decision. Run it from the beginning or replay any captured review point.
export function playDesign(document: Document, domain: string | undefined, title: string,
  point: ReviewPoint | undefined, signal: AbortSignal) {
  return playback({ signal, design: deserialize(document).design, name: 'preview', domain, point, title,
    layout: 'phone', scale: 1 });
}

export async function playback(options: {
  signal: AbortSignal; design: Design; name: string; trace?: (step: Checkpoint | null) => void;
  view?: (view: JourneyView) => void; domain?: string; point?: ReviewPoint; title: string;
  layout: Pair['layout']; scale: Pair['scale']; decision?: { model: ReturnType<typeof decision>; side: Saved };
}) {
  const { signal, design, name, domain, point } = options;
  const { model, side } = options.decision ?? {};
  const page = model?.page.id ?? point?.start.page ?? design.layers[0]!.id;
  const selected = side?.action ?? page;
  const entry = targetEntry(design, selected);
  const sources = new Map(entries(design.layers).map(e => [e.item.id, sourceOf(e, design.tables)]));
  const column = node('section', '', 'dr-side');
  column.setAttribute('aria-label', side ? 'Alternative ' + name : options.title);
  const title = node('h3', options.title);
  const journey = node('ol', '', 'dr-path');
  journey.setAttribute('aria-label', 'Reviewed journey ' + name);
  const stop = (step: string, text: string) => {
    const line = node('li');
    line.append(node('small', step), node('strong', text));
    journey.append(line);
  };
  if (model) {
    stop('Start', model.details.slice(0, 2).join(' · '));
    stop('Action', model.action.label);
    stop(model.action.operation ? 'Operation' : 'Expected result', model.result);
  }
  const caption = node('div', side && model ? 'Revision ' + side.number + ' · ' + model.page.label : '', 'dr-caption');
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
  const { width, height } = options.layout === 'phone' ? profiles.iphone : profiles.ipad;
  frame.style.aspectRatio = width + '/' + height;
  Object.assign(host.dataset, { auraView: '', scene: 'playground', mode: 'tile', material: 'glass',
    screen: width + 'x' + height, textScale: String(options.scale), playground: '' });
  frame.append(host);
  const context = node('div', model?.details.slice(2).join(' · '), 'dr-caption');
  const next = node('div', model?.next.length ? 'Then try ' + model.next.join(' or ') : '', 'dr-caption');
  const commands = node('ol', '', 'dr-actions');
  commands.setAttribute('aria-label', 'Available actions ' + name);
  const live = node('div', 'Loading available actions…', 'dr-caption');
  live.role = 'status';
  const tip = node('div', point?.hint ?? '', 'dr-caption');
  const current = node('strong', '', 'dr-outcome');
  current.role = 'status';
  const observation = node('div', '', 'dr-outcome');
  observation.role = 'status';
  // Ask Preview for its real overlay. A blocked, cancelled or failed change
  // must never be described as the outcome just because a button was pressed.
  const record = side?.row ?? point?.start.record?.row;
  const table = design.tables.find(t => t.id === model?.action.source);
  const field = table?.fields.find(f => f.id === model?.action.property);
  const rowIndex = table?.rowIds?.indexOf(record ?? '') ?? -1;
  host.addEventListener('aura:current-point', e => {
    const visit: CapturedVisit = JSON.parse((e as CustomEvent<string>).detail);
    if (!field || !record || visit.error || !('run' in panel.session) || visit.run !== panel.session.run) return;
    if (model) observation.textContent = observeRecord(visit, model, record, !!commands.querySelector('[data-reviewed]'));
    const change = visit.changes.find(c => c.table === table?.id && c.row === record);
    const value = change && !change.cells ? 'Removed' : change?.cells?.[field.id] ?? table?.rows[rowIndex]?.[field.id];
    current.textContent = 'Now · ' + field.name + ' · ' + (value || 'Empty');
  }, { signal });
  let ready!: (offered: boolean) => void;
  const offered = new Promise<boolean>(resolve => { ready = resolve; });
  if (model) {
    column.dataset.side = name;
    const head = node('div', '', 'dr-version-title');
    head.append(sideMark(name === 'A' ? 0 : 1), title, caption);
    column.append(head, journey);
    if (context.textContent || next.textContent) {
      const detail = node('details', '', 'dr-context');
      detail.append(node('summary', 'Record and next actions'), context, next);
      column.append(detail);
    }
  } else column.append(title);
  column.append(tip, controls, summary);
  if (model) {
    const player = node('div', '', 'dr-play');
    const actions = node('div', '', 'dr-controls');
    actions.append(current, live, commands);
    player.append(frame, actions);
    column.append(player);
  } else column.append(current, live, commands, frame);

  // These are the actual enabled callbacks Flutter offered for this visit.
  // A repeat is identified by its stable row, even if the labels are identical.
  type Command = { id: string; row?: string; label: string; token: string };
  host.addEventListener('aura:preview-actions', event => {
    const data: { run: number; page: string; row?: string; person?: string; dialog?: string; actions: Command[] } =
      JSON.parse((event as CustomEvent<string>).detail);
    const session = panel.session;
    if (!('run' in session) || data.run !== session.run) return;
    const focused = commands.contains(document.activeElement);
    const actions = data.actions;
    options.view?.({ page: data.page, row: data.row, actor: data.person ?? '',
      offered: actions.map(({ id, row }) => ({ id, row })) });
    live.textContent = data.dialog || (actions.length ? 'Available now' : 'Explore the preview or reset to try again.');
    commands.replaceChildren();
    for (const action of actions) {
      const start = point?.start;
      const targetRow = start?.record?.collection && 'pointRow' in session
        ? 'sample:' + session.pointRow : record;
      const reviewed = start && data.page === start.page && (data.person ?? '') === (start.person ?? '') &&
        action.id === side?.action && (!action.row || action.row === targetRow);
      const repeated = action.row && actions.some(a => a !== action && a.id === action.id);
      const table = repeated ? sources.get(action.id) : undefined;
      const index = table?.rowIds?.indexOf(action.row!) ?? -1;
      const row = table?.rows[index];
      const suffix = repeated ? ' · ' + (row && table
        ? [row[table.fields[0]!.id], 'Row ' + (index + 1)].filter(Boolean).join(' · ')
        : reviewed ? model?.details[0] : 'Item ' + (actions.indexOf(action) + 1)) : '';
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
    if (field) {
      observation.textContent = '';
      if (!data.dialog) host.dispatchEvent(new Event('aura:request-point'));
    }
    if (focused) (commands.querySelector('button') ?? resetButton).focus({ preventScroll: true });
  }, { signal });

  if (options.trace) host.addEventListener('aura:journey-step', event => {
    const { run, ...step } = JSON.parse((event as CustomEvent<string>).detail);
    const session = panel.session;
    if ('run' in session && session.run === run) options.trace?.(step);
  }, { signal });
  let started = false;
  const panel = domainPanel(column, signal, {
    refresh,
    observed(id, accepted, message) {
      if (side?.action === id) observation.textContent = (accepted ? 'Simulation accepted' : 'Simulation stopped') + ' · ' + message;
    },
  });
  function refresh() {
    if (signal.aborted) return;
    const view = panel.display(design, design, entry, 'preview', false);
    if (!started) return;
    const wire = JSON.stringify({
      blockedWrites: decisionConflicts(design).map(f => f.id),
      outsideSource: outsideSource(design), layers: view.layers, tables: effectiveTables(view),
      page: design.layers.findIndex(p => p.id === page), ...panel.session,
      selected, step: 0, preview: true, actionBridge: true, traceJourney: options.trace ? true : undefined, compact: false, state: '', focus: '',
    });
    if (host.dataset.playground !== wire) host.dataset.playground = wire;
  }
  function reset() {
    if (started) options.trace?.(null);
    current.textContent = '';
    observation.textContent = '';
    // The next Flutter frame publishes fresh callbacks for this run. A
    // keyboard user may already be at the next walkthrough step.
    commands.replaceChildren();
    live.textContent = 'Loading available actions…';
    if (point) panel.play(point);
    else panel.restart();
    started = true;
    refresh();
  }
  const expand = button('Expand ' + name, () => {
    const expanded = column.classList.toggle('dr-expanded');
    expand.textContent = (expanded ? 'Shrink ' : 'Expand ') + name;
    expand.ariaPressed = String(expanded);
    expand.scrollIntoView({ block: 'nearest' });
  });
  const resetButton = button('Reset ' + name, reset);
  controls.append(resetButton);
  if (model) controls.append(expand);
  panel.scope(domain ?? '', 'review/' + name);
  refresh();
  await panel.ready;
  if (!signal.aborted) reset();
  return { column, host, controls, offered, observation, reset };
}
