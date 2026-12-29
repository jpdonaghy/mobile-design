// A review point describes how to prepare a fresh Preview. Only authored
// identifiers, simulation conditions and submitted answers belong in a file.
import type { Layer } from './catalog.ts';
import type { Finding } from './checks.ts';
import { prepareRecords, type RecordReview } from './record-review.ts';
import { entries, orient, type Design, type Table } from './model.ts';
import {
  collectionFor,
  previewRun,
  reviewConditions,
  showsResult,
  type Context,
  type Domain,
  type Simulation,
  type Submission,
} from './provenance.ts';

export type Visit = {
  page: string;
  under?: string;
  person?: string;
  record?: { table: string; row: string; key?: string; collection?: string };
};
export type ReviewAction = { button: string; operation: string; target?: string };
export type ReviewStep = Visit &
  ReviewAction & {
    selection?: { table: string; rows: { row: string; key: string }[] };
    answers?: Context;
    refused?: true;
  };
export type ReviewPoint = {
  id: string;
  name: string;
  hint?: string;
  start: Visit;
  conditions?: Context;
  records?: RecordReview;
  steps: ReviewStep[];
  actions: ReviewAction[];
};

function check(value: unknown, message: string): asserts value {
  if (!value) throw Error(message);
}
function rowRef(table: Table | undefined, index: number, fact?: string) {
  const row = table?.rowIds?.[index];
  check(table && row && table.rows[index], 'The selected record is missing. Check Data.');
  if (!fact) return { row };
  const mapped = table.fields.filter((f) => f.fact === fact);
  const key = table.rows[index]![mapped[0]?.id ?? ''];
  check(mapped.length === 1 && key, 'Check the record identity in ' + table.name + '.');
  return { row, key };
}

export function visitAt(
  design: Design,
  page: Layer,
  index: number | null,
  person?: string,
  domain?: Domain,
  simulation?: Simulation,
): Visit {
  const start: Visit = { page: page.id };
  if (person) start.person = person;
  if (page.type === 'sheet' && page.under) start.under = String(page.under);
  if (page.source) {
    check(index !== null && index >= 0, 'Open a record before adding this point.');
    const table = design.tables.find((t) => t.id === page.source);
    const group = table && domain?.open && collectionFor(table.fields, domain.sources);
    if (table && group) {
      // The service owns these rows. Save the identity binding and key,
      // never the example row, list position or contents of a receipt.
      const field = table.fields.find((f) => f.fact === group.key);
      const key = simulation?.dataSets?.[table.id]?.[index]?.[group.key];
      check(group.valid && field && key, 'Check the result identity in ' + table.name + '.');
      start.record = { table: table.id, row: field.id, collection: group.key, key };
      return start;
    }
    start.record = {
      table: String(page.source),
      ...rowRef(table, index, domain?.open ? domain.journey?.identity : undefined),
    };
  }
  return start;
}

function actionAt(item: Layer | undefined): ReviewAction {
  check(item && typeof item.operation === 'string' && item.operation, 'The original action is missing.');
  return {
    button: item.id,
    operation: item.operation,
    ...(item.target ? { target: String(item.target) } : {}),
  };
}

export function recordStep(
  design: Design,
  domain: Domain,
  sim: Simulation,
  page: Layer,
  index: number,
  person: string,
  button: string,
  input: Submission,
): ReviewStep {
  const nodes = entries([page]);
  const action = actionAt(nodes.find((e) => e.item.id === button)?.item);
  const op = action.operation;
  const step: ReviewStep = { ...visitAt(design, page, index, person, domain, sim), ...action };
  if (sim.refused) step.refused = true;
  const selection = domain.operations[op]?.selection;
  if (selection) {
    const table = design.tables.find((t) => t.id === sim.controls?.[op]?.selection);
    check(table && input.selected?.length, 'The selected rows are unavailable.');
    step.selection = {
      table: table.id,
      rows: input.selected.map((i) => {
        const { row, key } = rowRef(table, i, selection.id);
        return { row, key: key! };
      }),
    };
  }
  const answers = Object.fromEntries(
    nodes.flatMap(({ item }) => {
      if (item.type !== 'question' || !item.writeField) return [];
      const field = String(item.writeField);
      return [[field, input.fields?.[field] ?? '']];
    }),
  );
  if (Object.keys(answers).length) step.answers = answers;
  return step;
}

// Open decisions are part of the handoff contract. A cancelled request or
// another participant's empty sheet cannot stand in for an open invitation.
export function offered(page: Layer, sim?: Simulation) {
  return entries([page])
    .flatMap(({ item }) =>
      item.operation && showsResult(item, !!sim?.errors) && sim?.blocked[String(item.operation)] === null
        ? [actionAt(item)]
        : [],
    )
    .sort((a, b) => (a.button < b.button ? -1 : a.button > b.button ? 1 : 0));
}

// Result positions are local to a participant. A coworker may see only
// one of the records the author saw when capturing the point.
function resultIndex(sim: Simulation, record: NonNullable<Visit['record']>) {
  const { collection, key } = record;
  check(collection && key, 'The result identity has changed. Check Data.');
  const rows = sim.dataSets?.[record.table];
  const index = rows?.findIndex((r) => r[collection] === key) ?? -1;
  check(index >= 0, 'This result is no longer available to this participant.');
  return index;
}

export function preparePoint(design: Design, domain: Domain | undefined, point: ReviewPoint) {
  const phone = orient(design, false);
  const { start } = point;
  const conditions = point.conditions && domain && reviewConditions(domain, point.conditions);
  if (point.conditions) {
    check(!point.records, 'A service handoff cannot also supply local records.');
    check(conditions, 'Review conditions have changed. Replace this point from Preview.');
  } else
    check(
      !point.steps.length && !point.actions.length && (!start.person || !!phone.roles),
      'The review conditions are missing.',
    );
  if (!conditions)
    check(
      !entries(phone.layers).some((e) => e.item.operation),
      'Capture this handoff with its review conditions.',
    );
  if (!conditions && phone.roles)
    check(phone.roles.some((r) => r.id === start.person), 'Choose a preview role and replace this point.');
  const run = conditions && domain ? previewRun(domain, conditions) : undefined;
  const prepared = point.records && prepareRecords(phone, start, point.records);
  function resolve(v: Visit) {
    const page = phone.layers.find((p) => p.id === v.page);
    check(page, 'The screen “' + v.page + '” is missing.');
    check(!run || domain?.participants.some((p) => p.id === v.person), 'The participant is unavailable.');
    check(
      (page.under || undefined) === v.under && (!v.under || phone.layers.some((p) => p.id === v.under)),
      'The underlying screen has changed.',
    );
    check((page.source || undefined) === v.record?.table, 'The screen’s data source has changed.');
    if (!v.record) return { page, index: null };
    if (prepared) return { page, index: prepared.index };
    const table = phone.tables.find((t) => t.id === v.record!.table);
    const group = table && domain?.open && collectionFor(table.fields, domain.sources);
    if (group || v.record.collection) {
      check(
        table &&
          run &&
          group?.valid &&
          group.key === v.record.collection &&
          table.fields.some((f) => f.id === v.record!.row && f.fact === group.key),
        'The result identity has changed. Check Data.',
      );
      const index = resultIndex(run.screen(phone, { ...page, record: '0' }, v.person), v.record);
      return { page: { ...page, record: String(index + 1) }, index };
    }
    const index = table?.rowIds?.indexOf(v.record.row) ?? -1;
    const ref = rowRef(table, index, domain?.open && run ? domain.journey?.identity : undefined);
    check(ref.key === v.record.key, 'The record now refers to a different identity.');
    return { page: { ...page, record: String(index + 1) }, index };
  }
  function checkAction(actual: ReviewAction, saved: ReviewAction) {
    check(
      actual.button === saved.button && actual.operation === saved.operation,
      'The action “' + saved.button + '” is missing or changed.',
    );
    check(
      actual.target === saved.target && (!saved.target || phone.layers.some((n) => n.id === saved.target)),
      'The action destination has changed. Review this point again.',
    );
  }
  try {
    for (const step of point.steps) {
      const { page } = resolve(step);
      const nodes = entries([page]);
      check(run && domain, 'The review conditions are missing.');
      const button = nodes.find((e) => e.item.id === step.button)?.item;
      checkAction(actionAt(button), step);
      const definition = domain.operations[step.operation];
      check(
        definition && !!definition.selection === !!step.selection,
        'Review the operation and its selection.',
      );
      const selected = step.selection?.rows.map((r) => {
        const table = phone.tables.find((t) => t.id === step.selection!.table);
        const i = table?.rowIds?.indexOf(r.row) ?? -1;
        check(
          rowRef(table, i, definition.selection!.id).key === r.key,
          'A choice now refers to a different identity.',
        );
        return i;
      });
      // A normal send after a refusal means the author left to edit the
      // choices and returned, so it starts a fresh visit to the same form.
      if (button?.whenChosen === 'ready') run.leave(step.person!);
      const sim = run.screen(phone, page, step.person, selected);
      check(showsResult(button!, !!sim.errors), 'The saved response is no longer available.');
      check(
        sim.controls?.[step.operation]?.selection === step.selection?.table,
        'The selection source has changed.',
      );
      check(
        Object.keys(step.answers ?? {}).every((k) =>
          nodes.some((e) => e.item.type === 'question' && e.item.writeField === k),
        ),
        'A saved answer lost its input.',
      );
      const message = sim.execute(step.operation, { selected, fields: step.answers });
      check(step.refused ? sim.refused : sim.accepted, message || 'The saved action is no longer available.');
    }
    const { page, index } = resolve(start);
    check(['board', 'sheet', 'full-page'].includes(page.type), 'Choose a screen, sheet or full-screen page.');
    check(
      !entries([page]).some((e) => e.item.interaction === 'selected'),
      'Finish the selection before capturing a decision.',
    );
    const sim = run?.screen(phone, page, start.person);
    const actions = offered(page, sim);
    check(
      !run || actions.length || start.record?.collection,
      'Open a screen with an available action before capturing a handoff.',
    );
    check(actions.length === point.actions.length, 'The available actions changed. Review this point again.');
    actions.forEach((action, i) => checkAction(action, point.actions[i]!));
    return { run, page, index, review: prepared?.visit };
  } catch (error) {
    run?.close();
    throw error;
  }
}

export function pointError(design: Design, domain: Domain | undefined, point: ReviewPoint) {
  try {
    preparePoint(design, domain, point).run?.close();
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : 'This point is unavailable.';
  }
}

// Replay into a private world. The author may be looking at a different
// participant's screen from the one where the reviewer starts.
export function screenSample(design: Design, domain: Domain | undefined, page: Layer) {
  const point = design.points?.find((p) => p.id === page.samplePoint);
  check(point?.conditions, 'Choose an available review point.');
  const person = domain?.participants.find((p) => p.id === page.samplePerson);
  check(domain?.open && person, 'Choose an available participant.');
  const { run, index } = preparePoint(design, domain, point);
  try {
    check(run, 'This point has no workflow.');
    const record = point.start.record;
    // An authored row can be chosen in the Inspector. A generated row
    // exists only in this run and must follow the point's reviewed key.
    if (record?.collection && record.table === page.source) {
      const position =
        person.id === point.start.person && index !== null
          ? index
          : resultIndex(run.screen(design, { ...page, record: '0' }, person.id), record);
      const sample = run.screen(design, { ...page, record: String(position + 1) }, person.id);
      sample.sampleRecord = { page: page.id, index: position };
      return sample;
    }
    return run.screen(design, page, person.id);
  } finally {
    run?.close();
  }
}

// Removing a point and detaching its samples form a single undoable edit.
// Unrelated missing references from another revision stay visible in Checks.
export function withPoints(design: Design, points: ReviewPoint[]): Design {
  const removed = new Set(design.points?.map((p) => p.id));
  for (const point of points) removed.delete(point.id);
  const next = { ...design, points };
  if (removed.size) {
    const phone = orient(next, false);
    const layers = phone.layers.map((page) => {
      if (!page.samplePoint || !removed.has(String(page.samplePoint))) return page;
      const copy = { ...page };
      delete copy.samplePoint;
      delete copy.samplePerson;
      return copy;
    });
    if (phone === next) next.layers = layers;
    else next.alternate = { ...next.alternate!, layers };
  }
  return next;
}

export function pointFindings(design: Design, domain: Domain | undefined): Finding[] {
  const findings: Finding[] = (design.points ?? []).flatMap((p) => {
    const message = pointError(design, domain, p);
    return message ? [{ key: 'point', point: p.id, id: p.start.page, path: 'Review points / ' + p.name, message }] : [];
  });
  for (const page of orient(design, false).layers) {
    if (!page.samplePoint) continue;
    const point = design.points?.find((p) => p.id === page.samplePoint);
    let message = 'Choose an available review point and participant or use the table rows.';
    if (point?.conditions && domain?.open && domain.participants.some((p) => p.id === page.samplePerson)) {
      const { record, person } = point.start;
      if (!record?.collection || record.table !== page.source || person === page.samplePerson) continue;
      try {
        screenSample(design, domain, page);
        continue;
      } catch (error) {
        if (error instanceof Error) message = error.message;
      }
    }
    findings.push({
      key: 'samplePoint',
      id: page.id,
      split: false,
      path: page.label + ' / Design sample',
      message,
    });
  }
  return findings;
}
