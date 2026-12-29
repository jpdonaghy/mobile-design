import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { designStore, galleryDesigns } from './design-store.mjs';
import { layer } from '../site/lib/playground/catalog.ts';
import { screenGuide, screenIndex } from '../site/lib/playground/screen-guide.ts';
import { contextFor, proposal } from '../site/lib/playground/journey.ts';
import { listDraft, tableDraft } from '../site/lib/playground/table-setup.ts';
import {
  deserialize,
  serialize,
  validate,
  format,
  scenarioFindings,
} from '../site/lib/playground/document.ts';
import {
  entries,
  orient,
  reconcile,
  canInsert,
  screenLimit,
  duplicate,
  canvasDesign,
} from '../site/lib/playground/model.ts';
import { checkDesign } from '../site/lib/playground/checks.ts';
import { withDuo, example, blank } from '../site/lib/playground/examples.ts';
import { exercises } from '../site/lib/playground/exercises.ts';
import { domain } from '../features/schedule/domain.ts';
import {
  consumers,
  domainFor,
  forScreen,
  project,
  sourceFindings,
  previewRun,
} from '../site/lib/playground/provenance.ts';
import { pointFindings, preparePoint, recordStep, screenSample, visitAt, withPoints } from '../site/lib/playground/points.ts';
import { factsOf } from '../features/schedule/requests/catalog.ts';
import {
  hours,
  lengthOf,
  shiftById,
  worldAt,
  start,
  answer,
  cancel,
  decide,
  ask,
  DRAFTS,
  builtToday,
  builtAll,
  envAsDesigned,
} from '../features/schedule/requests/model.ts';
import { navFor, screenOf, frames, still, inScope } from '../features/schedule/requests/screens.ts';
import { said } from '../features/kit.ts';

const fixture = () => designStore().read('schedule', 'requests').document;
function checkout(t) {
  const root = mkdtempSync(join(tmpdir(), 'aura-library-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
  git('init', '-q', '-b', 'work');
  const folder = join(root, 'features', 'schedule');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'feature.json'), '{"name":"Schedule"}');
  return { root, git, folder, store: designStore(root) };
}

test('all starters and both layouts round-trip independently of selection, saved parts and state previews', () => {
  for (const id of ['time-off', 'pay', 'clock', 'schedule', 'timecard', ...Object.keys(exercises)]) {
    const d = withDuo(example(id, []), id);
    const part = entries(d.layers).find((e) => e.item.type === 'card')?.item;
    const saved = part ? [part] : [];
    const states = [
      { layout: 'phone', page: d.layers[0].id, part: d.layers[0].id, name: 'Busy', states: {}, long: true },
    ];
    const file = serialize(id, d, saved, states);
    const { design, parts, scenarios } = deserialize(file);
    const folded = orient(design, true);
    folded.selected = 'whatever';
    assert.deepEqual(serialize(id, folded, parts, scenarios), file, id);
    const again = orient(folded, false);
    // Without Flutter, starter tables may be empty. Their references still
    // round-trip, but must not accidentally point to a row added later.
    for (const { item } of entries(again.layers)) {
      if (String(item.record).startsWith('missing:')) item.record = item.record.slice(8);
    }
    assert.deepEqual(again.layers, d.layers, id);
  }
});

test('a pinned rail can use manual values and old conflicting pins remain repairable', () => {
  const design = withDuo(blank('document'), 'document');
  const screen = design.layers[0];
  const rail = layer('sequence-rail', 'weeks', { pin: true });
  screen.children.push(rail);
  assert.deepEqual(checkDesign(design).map((f) => f.key), ['firstValue']);
  rail.firstValue = 'Dec 7 – 13';
  assert.deepEqual(checkDesign(design).map((f) => f.key), ['secondValue']);
  rail.secondValue = 'Dec 14 – 20';
  const reopen = () => deserialize(serialize('Weeks', design, [], [])).design;
  assert.deepEqual(reopen().layers, design.layers);
  assert.deepEqual(checkDesign(reopen()), []);

  // A previous editor allowed two rails to claim the same position.
  const second = { ...rail, id: 'periods' };
  screen.children.push(second);
  const conflict = reopen();
  assert.deepEqual(conflict.layers, design.layers);
  assert.deepEqual(checkDesign(conflict).map((f) => [f.id, f.key]), [['periods', 'pin']]);
  second.pin = false;
  assert.deepEqual(checkDesign(reopen()), []);
  screen.children.pop();
  second.pin = true;
  design.layers.push(layer('sheet', 'details', {}, [second]));
  assert.deepEqual(checkDesign(reopen()).filter((f) => f.key === 'pin').map((f) => f.id), ['periods']);
});

test('the guide reads the authored order, reuses an inline rail and respects limits and action stacks', () => {
  const d = blank('document');
  const page = d.layers[0];
  const parts = page.children;
  const guide = (id) => screenGuide(d, entries(d.layers)[0]).find((p) => p.id === id);
  const inline = layer('sequence-rail', 'rail');
  parts.push(layer('action-stack', 'actions'), layer('card', 'card'), inline);
  assert.equal(guide('rail').inline, inline);
  assert.equal(guide('fab').existing.id, 'actions');
  assert.deepEqual(guide('content').members.map((p) => p.id), ['card', 'rail']);
  const switchAt = screenIndex(page, layer('segments', 'view'));
  assert.ok(switchAt >= 0 && switchAt <= parts.findIndex((p) => p.id === 'card'));
  assert.equal(canInsert(d, entries(d.layers)[0], guide('rail').part), false);
  assert.equal(canInsert(d, entries(d.layers)[0], guide('fab').part), false);
  assert.deepEqual(parts.map((p) => p.id), ['actions', 'card', 'rail']);
  while (entries(d.layers).length < screenLimit) parts.push(layer('text', 't' + parts.length));
  assert.ok(guide('content').disabled && guide('top').disabled);
  assert.ok(!guide('fab').disabled && !guide('rail').disabled);
});

test('guided setup creates ordinary portable tables, without guide state or implicit sample rows', () => {
  let serial = 0;
  const id = () => 'new-' + ++serial;
  const blankDesign = withDuo(blank('document'), 'document');
  const page = blankDesign.layers[0];
  page.children.push(layer('sequence-rail', 'periods', { pin: true }), layer('timeline', 'days'));
  blankDesign.selected = 'periods';
  const ranges = tableDraft(blankDesign, id);
  assert.deepEqual(blankDesign.tables, []);
  assert.equal(page.children[0].source, '');
  assert.deepEqual(ranges.table.rows, [{}]);
  const [caption, from, through] = ranges.table.fields;
  caption.name = 'Visit';
  Object.assign(ranges.table.rows[0], { [caption.id]: 'Morning', [from.id]: '2026-12-14', [through.id]: '2026-12-20' });
  ranges.design.selected = 'days';
  const { design, table } = tableDraft(ranges.design, id);
  const [, timeline] = design.layers[0].children;
  timeline.rail = 'periods';
  const [day, title] = table.fields;
  Object.assign(table.rows[0], { [day.id]: '2026-12-14', [title.id]: 'Door checks' });
  assert.equal(tableDraft(design, id), undefined);
  const doc = serialize('Visits', design, [], []);
  assert.ok(!JSON.stringify(doc).includes('"guide"'));
  const saved = deserialize(validate(doc)).design;
  assert.deepEqual(checkDesign(saved), []);
  assert.equal(saved.layers[0].children[0].record, '1');
  assert.equal(saved.layers[0].children[1].children[0].children[0].column, title.id);
  assert.deepEqual(saved.layers, design.layers);
});

test('new row defaults survive a round trip and follow column types', () => {
  const file = fixture();
  const field = file.tables[0].fields[0];
  for (const [type, value] of [['number', '0'], ['date', '2028-02-29'], ['text', 'On hold']]) {
    Object.assign(field, { type, defaultValue: value });
    const { design, parts, scenarios } = deserialize(file);
    assert.deepEqual(serialize(file.name, design, parts, scenarios), file);
  }
  for (const [type, value] of [['number', 'Infinity'], ['date', '2027-02-29'], ['text', 0]]) {
    Object.assign(field, { type, defaultValue: value });
    assert.throws(() => validate(file), /Invalid new row default/);
  }
});

test('a row can move or disappear without retargeting an existing design', () => {
  const d = withDuo(example('directory', []), 'directory');
  const file = serialize('People', d, [], []);
  const table = file.tables.find((x) => x.id === 'staff');
  const selected = table.rows[1];
  table.rows.reverse();
  const opened = deserialize(file).design;
  const target = entries(opened.layers).find((e) => e.item.source === 'staff' && e.item.record).item;
  assert.equal(table.rows[Number(target.record) - 1].id, selected.id);
  table.rows.splice(table.rows.indexOf(selected), 1);
  const broken = deserialize(file).design;
  assert.ok(checkDesign(broken).some((x) => x.key === 'record'));
  const next = reconcile(structuredClone(broken), broken);
  assert.deepEqual(serialize('People', next, [], []), file);
});

test('reject unsupported, duplicate, unknown or malformed content before opening', () => {
  for (const change of [
    (doc) => doc.version++,
    (doc) => (doc.layouts.split[0].id = doc.layouts.phone[0].id),
    (doc) => (doc.layouts.phone[0].type = 'constructor'),
    (doc) => (doc.layouts.phone[0].children[0].type = 'unknown'),
    (doc) => doc.tables[0].rows.push(doc.tables[0].rows[0]),
    (doc) => (doc.tables[0].fields[0].id = '__proto__'),
    (doc) => (doc.layouts.phone[0].children = null),
  ]) {
    const file = fixture();
    change(file);
    assert.throws(() => validate(file));
  }
});

test('repository isolation, atomic writes, stale tabs, stale branch, bad paths and save budget', (t) => {
  const { root, folder, git, store } = checkout(t);
  const file = fixture(),
    body = { branch: 'work', revision: null, document: file };
  const save = (body, name = 'requests') => store.save('schedule', name, body);
  const a = save(body);
  assert.throws(() => save(body), /changed/);
  const filePath = join(folder, 'requests', 'design.json');
  assert.equal(readFileSync(filePath, 'utf8'), format(file));
  assert.equal(git('diff', '--cached', '--name-only'), '');
  const b = save({ ...a, branch: 'work', document: { ...file, name: 'Renamed' } });
  assert.throws(() => save({ ...a, branch: 'work' }), /changed/);
  assert.equal(store.read('schedule', 'requests').document.name, 'Renamed');
  git('switch', '-q', '-c', 'other');
  assert.throws(() => save({ ...b, branch: 'work' }), /changed/);
  assert.throws(() => save(body, '../escape'));
  assert.throws(() => store.save('unknown', 'requests', body));
  symlinkSync(root, join(folder, 'linked'));
  assert.throws(() => save({ ...body, branch: 'other' }, 'linked'));
  const oversized = structuredClone(file);
  oversized.tables[0].rows[0].cells.note = 'x'.repeat(100000);
  save({ ...body, branch: 'other', document: oversized }, 'second');
  assert.equal(galleryDesigns([{ feature: 'schedule', id: 'requests', name: 'Reference' }], root).length, 2);
  oversized.tables[0].rows[0].cells.note = 'x'.repeat(1050000);
  assert.throws(() => save({ ...body, branch: 'other', document: oversized }, 'third'), /1 MiB/);
  writeFileSync(filePath, '{"version":999}');
  assert.throws(() => save({ ...b, branch: 'other' }));
  assert.equal(readFileSync(filePath, 'utf8'), '{"version":999}');
});

test('supplied hours and formatted deadlines trace to the value actually displayed', () => {
  const shift = { ...shiftById('maya-18'), hours: 7.5 };
  assert.equal(hours(lengthOf(shift)), '7:30');
  assert.equal(lengthOf({ ...shift, to: 20 }), 7.5);
  const { design } = deserialize(fixture());
  const sim = forScreen(domain, {}, design, design.layers[0]);
  const view = project(design, sim, true);
  assert.equal(view.tables[0].rows[0].total, '7.5');
  assert.match(view.tables[0].rows[0].due, /8:00/);
  assert.ok(consumers(design, domain, 'request.replyBy').some((x) => x.id === 'due'));
  assert.deepEqual(factsOf('request.replyByShown'), ['request.replyByShown', 'request.replyBy']);
  assert.ok(
    frames
      .filter((f) => inScope.includes(f.seat))
      .filter((f) =>
        [...said(still(f, envAsDesigned()))].some(
          (s) => s.bind === 'request.replyByShown' && factsOf(s.bind).includes('request.replyBy'),
        ),
      ).length >= 10,
  );
  const changed = {
    ...domain,
    sources: { ...domain.sources, 'shift.hours': { ...domain.sources['shift.hours'], revision: 'changed' } },
  };
  for (const d of [design, deserialize(serialize('Copy', design, [], [])).design]) {
    assert.deepEqual(sourceFindings(d, domain), []);
    assert.deepEqual(
      sourceFindings(d, changed).map((f) => f.id),
      ['hours'],
    );
  }
});

for (const kind of ['swap', 'cover']) {
  test(
    kind + ' confirmation rechecks permissions, offer, identity and shift access against the current world',
    () => {
      for (const change of [
        (w) => ({ ...w, env: { ...w.env, may: { ...w.env.may, answer: false } } }),
        (w) => ({ ...w, env: { ...w.env, may: { ...w.env.may, read: false } } }),
        (w) => ({ ...w, env: { ...w.env, built: builtToday() } }),
        (w) => cancel(w).world,
        (w) => answer(w, 'priya', true, '').world,
        (w) => ask(cancel(w).world, DRAFTS[kind]).world,
      ]) {
        let current = worldAt('asked', kind);
        const nav = { ...navFor('coworker'), at: 'incoming', over: 'confirm', kind };
        const sheet = screenOf({
          seat: 'coworker',
          world: current,
          nav,
          go: (patch) => Object.assign(nav, patch),
          act: (run) => {
            const result = run(current);
            if (result.ok) current = result.world;
            return result;
          },
        });
        const act = sheet.dialog.actions.find((a) => a.label === 'Accept').act;
        current = change(current);
        const before = structuredClone(current);
        act();
        assert.deepEqual(current, before);
        assert.ok(nav.error);
      }
    },
  );
  test(kind + ' prepared request and fresh start use separate gates on each lane', () => {
    const { design } = deserialize(fixture());
    for (const lane of ['new', 'old'])
      for (const mode of ['design', 'today'])
        for (const reply of ['on', 'off']) {
          const env = envAsDesigned();
          env.lane = lane;
          if (mode === 'today') env.built = builtToday();
          env.may.answer = reply === 'on';
          const sim = forScreen(domain, { kind, lane, mode, reply }, design, design.layers[0]);
          assert.equal(!!sim.start, !ask(start(env), DRAFTS[kind]).ok);
          assert.equal(!!sim.start, mode === 'today' && (lane === 'old' || kind === 'swap'));
          const w = worldAt('asked', kind, env);
          const shown = project(design, sim, true);
          const buttons = entries(shown.layers)
            .filter((e) => e.item.operation)
            .map((e) => e.item.label);
          const screen = screenOf({
            world: w,
            seat: 'coworker',
            nav: { ...navFor('coworker'), at: 'incoming', kind },
          });
          assert.deepEqual(buttons, screen.sheet.foot?.map((p) => p.label) ?? []);
          assert.equal(!!sim.conflict, buttons.length === 1);
          assert.equal(buttons.includes('Accept'), answer(w, 'sam', true, '').ok);
          assert.equal(buttons.includes('Decline'), answer(w, 'sam', false, '').ok);
          assert.equal(shown.tables[0].rows[0].start === '', lane === 'new' && mode === 'today');
        }
    assert.ok(
      forScreen(domain, { kind, offer: 'taken' }, design, design.layers[0]).blocked['request.accept'],
    );
    assert.equal(builtToday()[14], true);
    assert.equal(builtAll(false)[14], false);
  });
}

test('missing or disconnected time inputs cannot be replaced by a seeded invitation', () => {
  for (const change of [
    (d) => (d.tables[0].rows[0].start = ''),
    (d) => (d.tables[0].rows[0].end = 'unknown'),
    (d) => (entries(d.layers).find((e) => e.item.id === 'time').item.format = 'duration'),
    (d) => delete d.tables[0].fields.find((f) => f.id === 'end').fact,
    (d) => (entries(d.layers).find((e) => e.item.id === 'time').item.until = ''),
  ]) {
    const { design } = deserialize(fixture());
    change(design);
    const sim = forScreen(domain, {}, design, design.layers[0]);
    assert.match(sim.execute('request.accept'), /Connect shift/);
    assert.equal(
      entries(project(design, sim, true).layers).some((e) => e.item.operation === 'request.accept'),
      false,
    );
  }
});

for (const kind of ['cover', 'swap']) {
  test(kind + ' cancellation cannot outlive permission, an acceptance or the request itself', () => {
    for (const change of [
      (w) => ({ ...w, env: { ...w.env, may: { ...w.env.may, cancel: false } } }),
      (w) => ({ ...w, env: { ...w.env, may: { ...w.env.may, read: false } } }),
      (w) => answer(w, 'sam', true, '').world,
      (w) => ask(cancel(w).world, DRAFTS[kind]).world,
    ]) {
      let world = worldAt('asked', kind);
      const nav = { ...navFor('requester'), at: 'request', over: 'confirm', kind };
      const page = screenOf({
        seat: 'requester',
        world,
        nav,
        go: (patch) => Object.assign(nav, patch),
        act: (run) => {
          const result = run(world);
          if (result.ok) world = result.world;
          return result;
        },
      });
      const confirm = page.dialog.actions.find((a) => a.label === 'Cancel request').act;
      world = change(world);
      const before = world;
      confirm();
      assert.equal(world === before, true);
      assert.ok(nav.error);
    }
    const pending = worldAt('accepted', kind);
    assert.equal(cancel(pending, 'sam', pending.request).ok, false);
    assert.equal(cancel(pending, 'maya', pending.request).ok, true);
    pending.env.may.decide = false;
    assert.equal(decide(pending, true, '').ok, false);
  });

  test(kind + ' checks selections against current eligibility at send time', () => {
    const draft = DRAFTS[kind],
      [first] = draft.picks;
    for (const picks of [[first, first], ['missing'], [kind === 'cover' ? 'sam-19' : 'sam']])
      assert.equal(ask(start(), { ...draft, picks }).ok, false);
    const w = start();
    w.env.server.search = 'empty';
    assert.equal(ask(w, draft).ok, false);
    assert.equal(ask(start(), draft).ok, true);
  });

  test(kind + ' shares one request across screens and participants, isolates rows and fresh runs', () => {
    const { design } = deserialize(fixture());
    const [page] = design.layers;
    const table = design.tables[0];
    table.rows.push({ ...table.rows[0], day: 'Tuesday', start: '11', end: '14' });
    table.rowIds.push('tuesday');
    const run = previewRun(domain, { kind });
    const view = (person, p = page) => run.screen(design, p, person);
    const old = view('sam');
    assert.equal(view('priya').blocked['request.accept'], null);
    assert.match(view('priya', { ...page, id: 'another' }).execute('request.accept'), /Accepted/);
    assert.doesNotMatch(old.execute('request.accept'), /^Accepted/);
    assert.ok(view('sam').blocked['request.accept']);
    assert.doesNotMatch(view('sam').status, /Priya/);
    assert.match(view('priya').status, /Accepted/);
    assert.equal(view('sam', { ...page, record: '2' }).blocked['request.accept'], null);
    assert.ok(view('sam', { ...page, record: 'missing:friday' }).blocked['request.decline']);
    assert.throws(() => view('unknown'));
    const fresh = previewRun(domain, { kind });
    assert.match(fresh.screen(design, page, 'sam').execute('request.decline'), /Declined/);
    assert.match(fresh.screen(design, page, 'priya').execute('request.accept'), /Accepted/);
    const abandoned = view('sam', { ...page, record: '2' });
    run.close();
    assert.doesNotMatch(abandoned.execute('request.accept'), /^Accepted/);
    assert.throws(() => view('sam'));
  });
}

test('linked shift prerequisites follow defaults, actual overrides and instance consumers', () => {
  const { design } = deserialize(fixture());
  const [origin] = design.layers;
  const card = origin.children.find((n) => n.id === 'shift');
  card.reusable = true;
  let id = 0;
  const next = duplicate(origin, () => 'copy-' + ++id);
  design.layers.push(next);
  const linked = layer('instance', 'link', { template: card.id });
  next.children[next.children.findIndex((n) => n.label === card.label)] = linked;
  const ready = () => forScreen(domain, {}, design, next).blocked['request.accept'];
  assert.equal(ready(), null);
  assert.ok(consumers(design, domain, 'shift.start').some((c) => c.id === linked.id));
  linked.children.push(layer('argument', 'override', { input: 'time', value: 'Pretend times' }));
  assert.match(ready(), /Connect shift/);
  linked.children[0].value = '';
  linked.children[0].column = 'start';
  assert.equal(ready(), null);
  next.children.find((n) => n.id === 'link').template = 'missing';
  assert.match(ready(), /Connect shift/);
});

test('a missing scenario destination survives round trip and is reported for repair', () => {
  const file = fixture();
  file.scenarios[0].page = 'deleted';
  const { design, scenarios } = deserialize(file);
  const findings = scenarioFindings(design, scenarios);
  assert.equal(findings.length, 1);
  assert.match(findings[0].path, /Cover as designed/);
  assert.deepEqual(serialize(file.name, design, [], scenarios), file);
});

test('layer budgets belong to screens and multiple Duo destinations survive save and reload', () => {
  const { design } = deserialize(fixture());
  let id = 0;
  const clone = (n) => duplicate(n, () => 'test-' + ++id);
  while (design.layers.length < 9) design.layers.push(clone(design.layers[0]));
  const root = entries(design.layers)[0];
  assert.ok(canInsert(design, root, layer('text', 'extra')));
  const canvas = canvasDesign(design, design.layers[0]);
  assert.equal(canvas.layers.filter((page) => page.children.length).length, 1);
  const target = design.layers[8];
  target.children.push(layer('instance', 'card-link', { template: 'shift' }));
  const linked = canvasDesign(design, target);
  assert.deepEqual(
    linked.layers.filter((p) => p.children.length).map((p) => p.id),
    ['incoming', target.id],
  );
  const split = design.alternate.layers;
  split.push(clone(split[0]));
  design.layers[1].duo = split[1].id;
  design.layers[2].duo = split[1].id;
  const copy = deserialize(serialize('Large', design, [], [])).design;
  assert.equal(copy.alternate.layers.length, 2);
  const selected = orient({ ...copy, selected: copy.layers[2].id }, true);
  assert.equal(selected.selected, split[1].id);
  assert.equal(orient(selected, false).selected, copy.layers[2].id);
});

test('an old view cannot reply after the displayed record or its source changes', () => {
  for (const change of [
    (table) => table.rowIds.splice(0, 1, 'replacement'),
    (table) => (table.rows[0].start = ''),
    (table) => table.rows.splice(0, 1),
    (table) => delete table.fields.find((f) => f.fact === 'shift.end').fact,
  ]) {
    const { design } = deserialize(fixture());
    const old = forScreen(domain, {}, design, design.layers[0]);
    change(design.tables[0]);
    assert.match(old.execute('request.accept'), /changed/);
  }
});

function coverRun(conditions = {}, id = 'maya-18') {
  const file = designStore().read('schedule', 'cover').document;
  const { design } = deserialize(file);
  const provider = domainFor(domain, design);
  const run = previewRun(provider, conditions);
  const [shifts, people] = design.tables;
  const page = (key) => design.layers.find((p) => p.id === key);
  const visit = (key, person = 'maya', shift = id, selected) =>
    run.screen(
      design,
      {
        ...page(key),
        record: String(shifts.rowIds.indexOf(shift) + 1),
      },
      person,
      selected,
    );
  const send = (selected = [0, 1], note = 'Friday pickup') =>
    visit('review').execute('request.cover', { selected, fields: { note } });
  const view = (who) => project(design, visit('request', who), true, 'request').tables;
  const row = (who) => view(who)[0].rows[shifts.rowIds.indexOf(id)];
  return { design, run, provider, shifts, people, page, visit, send, view, row };
}

test('Cover uses the original team scopes, search outcomes, roster and limit for each picker scene', () => {
  for (const [label, conditions] of [
    ['Picking coworkers', {}],
    ['Another team', {}],
    ['One team only', { teams: 'own' }],
    ['No one eligible', { search: 'empty' }],
    ['A search that failed', { search: 'fails' }],
    ['The most you can ask', { limit: 'one' }],
  ]) {
    const frame = frames.find((f) => f.label === label);
    const bench = still(frame, envAsDesigned());
    const run = coverRun(conditions);
    const chooser = run.page('choose');
    const list = chooser.children.find((n) => n.type === 'collection');
    const filters = list.children.find((n) => n.type === 'filters');
    const row = run.row('maya');
    assert.equal(chooser.title, bench.bar.title);
    assert.equal(chooser.closeTarget, 'shift');
    assert.equal(filters.label, bench.body.find((p) => p.kind === 'search').ghost);
    assert.equal(filters.segmented, true);
    assert.equal(filters.firstGroup, 'My team');
    const people = run.view('maya')[1].rows;
    const scopes = [...new Set(people.map((p) => p[filters.facet]).filter(Boolean))];
    const options = bench.body.find((p) => p.t === 'choice')?.options;
    assert.deepEqual(scopes, options?.map((o) => o.label) ?? ['My team']);
    const scope = options?.find((o) => o.on).label ?? scopes[0];
    const expected = bench.body.find((p) => p.t === 'group');
    const visible = people
      .filter((p) => p[filters.facet] === scope && p[list.where] === list.matches)
      .sort((a, b) => a[list.sortBy].localeCompare(b[list.sortBy]));
    assert.deepEqual(
      visible.map((p) => p[list.nameColumn]),
      expected?.kids.map((r) => r.title.text) ?? [],
      label,
    );
    if (expected) {
      assert.equal(visible.length + ' ' + list.countLabel, expected.title);
      assert.equal(
        row[list.limitFrom] === '1' ? list.singleHint : list.instructions,
        bench.body.find((p) => p.t === 'text').text,
      );
    }
    if (label === 'Another team') {
      const manager = bench.body.find((p) => p.kind === 'pick');
      assert.equal(filters.refineLabel, manager.label);
      assert.equal(visible[0][filters.refineBy], manager.value);
    }
    if (label === 'One team only') {
      assert.ok(!people.some((p) => p.person === 'lena' || p.manager));
      assert.match(run.send([3]), /changed/);
    }
    if (label === 'No one eligible') {
      const empty = bench.body.find((p) => p.t === 'empty');
      assert.equal(list.empty, empty.title);
      assert.equal(row[list.emptyDetail], empty.text);
      assert.ok(run.visit('choose').blocked['request.retrySearch']);
      assert.doesNotMatch(run.send([0]), /Waiting/);
    }
    if (label === 'A search that failed') {
      const note = bench.body.find((p) => p.t === 'note');
      assert.equal(row[list.failure], note.text);
      assert.equal(list.failureTitle, note.title);
      assert.ok(run.visit('choose', 'sam').blocked['request.retrySearch']);
      assert.doesNotMatch(run.send([0]), /Waiting/);
      const retry = run.visit('choose');
      retry.execute('request.retrySearch');
      assert.equal(retry.accepted, true);
      assert.equal(run.row('maya')[list.failure], '');
      assert.ok(run.visit('choose').blocked['request.retrySearch']);
      assert.match(run.send([0]), /Waiting/);
    }
    if (label === 'The most you can ask') {
      assert.equal(
        list.limitLabel + ': ' + row[list.limitFrom] + '.',
        bench.body.find((p) => p.t === 'note').text,
      );
      assert.match(run.send([0, 1]), /No more than 1/);
      assert.match(run.send([0]), /Waiting/);
    }
  }
});

test('Sending a cover matches the bench week, note rules, disclosures and actions', () => {
  const ref = still(
    frames.find((f) => f.label === 'Sending a cover'),
    envAsDesigned(),
  );
  const run = coverRun();
  const review = project(run.design, run.visit('review', 'maya', undefined, [0, 1]), true, 'review')
    .layers.find((page) => page.id === 'review');
  const row = run.row('maya');
  const layers = entries([review]).map((e) => e.item);
  assert.equal(review.title, ref.bar.title);
  assert.equal(review.closeTarget, 'shift');
  const summary = layers.find((n) => n.type === 'collection');
  assert.equal(summary.presentation, 'names');
  assert.equal(summary.label, ref.body[0].term);
  assert.equal(
    run
      .view('maya')[1]
      .rows.slice(0, 2)
      .map((r) => r[summary.nameColumn])
      .join(' and '),
    ref.body[0].value.text,
  );
  const figures = layers.find((n) => n.id === 'compare');
  assert.deepEqual(
    figures.children.map(({ children: [title, value, sub] }) => ({
      label: title.label.replace('’', "'"),
      value: row[value.column],
      sub: row[sub.column],
    })),
    ref.body.find((p) => p.t === 'figures').items,
  );
  const strip = layers.find((n) => n.type === 'week-strip');
  const week = ref.body.find((p) => p.t === 'days');
  assert.deepEqual(
    [strip.markLabel, strip.changeLabel],
    week.key.map((k) => k.text),
  );
  assert.equal(strip.highlight, 'remove');
  assert.equal(Number(row[strip.anchorDate].slice(-2)), week.weeks[0].find((d) => d.change === 'lose').day);
  const schedule = run
    .view('maya')[0]
    .rows.map((r) => r[strip.markedDate])
    .filter(Boolean);
  for (const day of week.weeks[0])
    assert.equal(schedule.includes('2026-12-' + day.day), day.has || day.change === 'lose');
  const note = layers.find((n) => n.type === 'question');
  const field = ref.body.find((p) => p.t === 'field');
  assert.equal(note.label, field.label);
  assert.equal(note.multiline, true);
  assert.equal(Number(row[note.maxChars]), field.max);
  const alerts = layers.filter((n) => n.type === 'alert');
  assert.deepEqual(
    alerts.map((n) => n.label),
    ref.body.filter((p) => p.t === 'note').map((p) => p.text),
  );
  assert.equal(alerts[0].multipleFrom, summary.source);
  assert.deepEqual(
    layers.filter((n) => n.type === 'button').map((n) => n.label),
    ref.foot[0].kids.map((n) => n.label),
  );
  for (const person of ['lena', 'tom']) {
    const flow = coverRun();
    assert.match(flow.send([flow.people.rowIds.indexOf(person)]), /Waiting/);
    assert.match(flow.visit('incoming', person).execute('request.accept'), /manager/);
    flow.visit('request').events[0].apply();
    assert.equal(flow.row(person).workday, '2026-12-18');
  }
});

for (const kind of ['swap', 'cover']) {
  const swap = kind === 'swap';
  const id = swap ? 'swap-review' : 'review';
  const op = 'request.' + kind;
  const visible = (flow, sim) => project(flow.design, sim, true, id, 1).layers.find((p) => p.id === id).children;
  const buttons = (nodes) => nodes.filter((n) => n.type === 'button');
  test(kind + ' refuses Send once, keeps the draft private and rechecks the chosen rows on retry', () => {
    const flow = coverRun({ submit: 'refuses' });
    const before = structuredClone(flow.design);
    const visit = (person = 'maya', shift) => flow.visit(id, person, shift, [0]);
    const review = visit();
    assert.deepEqual(buttons(visible(flow, review)).map((b) => b.label), ['Back', 'Send request']);
    assert.match(review.execute(op, { selected: [1] }), /selection changed/);
    assert.equal(review.refused, false);
    const submission = { selected: [0], fields: { note: 'Still needed' } };
    const error = review.execute(op, submission);
    assert.equal(review.accepted, false);
    assert.equal(review.refused, true);
    assert.equal(review.changedOnFailure, false);
    assert.match(review.execute(op, submission), /response changed/);
    assert.equal(visit('sam').errors, undefined);
    assert.equal(visit('maya', 'maya-16').errors, undefined);
    assert.equal(flow.row('maya').queue, '');
    assert.equal(flow.row('sam').queue, '');
    const retry = visit();
    const response = visible(flow, retry);
    const reference = still({
      ...frames.find((f) => f.label === 'The server says no'),
      kind,
      ...(!swap ? { nav: { at: 'pick', kind, over: 'send', picks: ['sam'], error } } : {}),
    }, envAsDesigned());
    assert.deepEqual(response[0].messages, [reference.body[0].text]);
    assert.equal(response[0].tone, 'danger');
    assert.deepEqual(buttons(response).map((b) => b.label), reference.foot[0].kids.map((b) => b.label));
    const [again, choose] = buttons(response);
    assert.equal(again.operation, op);
    assert.equal(again.target, 'week');
    assert.equal(again.variant, 'plain');
    assert.equal(choose.navigation, 'back');
    assert.equal(choose.variant, 'primary');
    assert.equal(response.find((n) => n.type === 'question').writeField, 'note');
    assert.match(retry.execute(op, { selected: [1] }), /selection changed/);
    assert.match(retry.execute(op, submission), /Waiting/);
    assert.equal(flow.row('maya').note, 'Still needed');
    assert.equal(flow.row('sam').queue, 'Incoming requests');
    assert.equal(visit().errors, undefined);
    assert.deepEqual(flow.design, before);
  });
  test(kind + ' lets a designer change the selection after a refusal and replay that handoff', () => {
    for (const submit of ['empty', 'multiple']) {
      const flow = coverRun({ submit });
      const { design, run, provider, page, shifts } = flow;
      const point = structuredClone(design.points.find((p) => p.id === 'sam-' + kind));
      point.conditions.submit = submit;
      const index = shifts.rowIds.indexOf('maya-18');
      const selected = [1];
      const first = flow.visit(id, 'maya', undefined, selected);
      const result = first.execute(op, { selected });
      const refusal = recordStep(design, provider, first, page(id), index, 'maya', swap ? 'swap-send' : 'send', { selected });
      assert.equal(refusal.refused, true);
      const response = flow.visit(id, 'maya', undefined, selected);
      const banner = visible(flow, response)[0];
      assert.equal(banner.messages.length, submit === 'multiple' ? 2 : 0);
      if (submit === 'empty') assert.equal(banner.label, result);
      run.leave('maya');
      assert.match(first.execute(op, { selected }), /response changed/);
      assert.match(response.execute(op, { selected }), /response changed/);
      const changed = flow.visit(id, 'maya', undefined, [0]);
      assert.deepEqual(buttons(visible(flow, changed)).map((b) => b.label), ['Back', 'Send request']);
      assert.match(changed.execute(op, { selected: [0] }), /Waiting/);
      point.steps.splice(1, 0, refusal);
      const replay = preparePoint(design, provider, point);
      assert.equal(replay.run.screen(design, replay.page, 'sam').blocked['request.accept'], null);
      replay.run.close();
      point.conditions.submit = 'fine';
      assert.throws(() => preparePoint(design, provider, point));
    }
  });
  test(kind + ' replays a retry only when the original Send was actually refused', () => {
    const { design, provider } = coverRun();
    const point = structuredClone(design.points.find((p) => p.id === 'sam-' + kind));
    point.conditions.submit = 'refuses';
    const original = point.steps.at(-1);
    point.steps.push({ ...original, button: swap ? 'swap-retry-submit' : 'retry-submit' });
    original.refused = true;
    const replay = preparePoint(design, provider, point);
    assert.equal(replay.run.screen(design, replay.page, 'sam').blocked['request.accept'], null);
    replay.run.close();
    point.steps.splice(point.steps.indexOf(original), 1);
    assert.throws(() => preparePoint(design, provider, point), /response is no longer available/);
  });
}

test('Cover starts empty and the selected row, recipient, note and deadline move together', () => {
  const { design, provider, shifts, people, visit, send, row, view } = coverRun({}, 'maya-16');
  assert.deepEqual(checkDesign(design), []);
  assert.deepEqual(sourceFindings(design, provider), []);
  assert.deepEqual(
    provider.participants.map((p) => p.id),
    ['maya', 'sam', 'priya', 'tom', 'lena'],
  );
  assert.equal(row('sam').direction, '');
  assert.equal(row('maya').progress, '');
  // Move both the people and the shifts, as an author could before Preview.
  for (const t of [people, shifts]) {
    t.rows.reverse();
    t.rowIds.reverse();
  }
  assert.match(send([people.rowIds.indexOf('priya')], '  An earlier day  '), /Waiting/);
  assert.equal(row('priya').day, 'Wed, Dec 16');
  assert.equal(row('priya').start, '7');
  assert.equal(row('priya').note, 'An earlier day');
  assert.match(row('priya').due.replaceAll('\u00a0', ' '), /Dec 14, 7:00 AM/);
  assert.equal(row('sam').note, '');
  assert.ok(view('priya')[1].rows.every((r) => !r.name && !r.person && !r.reply));
  assert.equal(
    view('sam')[0].rows.some((r) => r.direction),
    false,
  );
  assert.ok(visit('incoming', 'sam').blocked['request.accept']);
  assert.ok(visit('incoming', 'priya', 'maya-18').blocked['request.accept']);
  assert.match(visit('incoming', 'priya').execute('request.accept'), /manager/);
  assert.equal(row('priya').workday, '');
  assert.equal(row('maya').workday, '2026-12-16');
  assert.equal(row('priya').mine, 'no');
  assert.equal(row('maya').mine, 'yes');
  const events = visit('request').events;
  assert.match(events[0].apply(), /Approved/);
  assert.doesNotMatch(events[1].apply(), /Rejected/);
  assert.equal(row('priya').workday, '2026-12-16');
  assert.equal(row('maya').workday, '');
  assert.equal(row('priya').mine, 'yes');
  assert.equal(row('maya').mine, 'no');
  assert.equal(view('maya')[0].rows.find((r) => r.key === 'maya-18').mine, 'yes');
});

test('Cover rechecks the exact offer, with one winner and no answers after cancellation', () => {
  for (const first of ['cancel', 'accept', 'decline']) {
    const { visit, send, view, row, run } = coverRun();
    assert.match(send(), /Waiting/);
    const maya = visit('request'),
      sam = visit('incoming', 'sam'),
      priya = visit('incoming', 'priya');
    if (first === 'cancel') {
      assert.match(maya.execute('request.cancel'), /cancelled/);
      assert.match(sam.execute('request.accept'), /changed/);
      assert.ok(visit('incoming', 'priya').blocked['request.decline']);
    } else {
      sam.execute('request.' + first);
      assert.match(maya.execute('request.cancel'), /changed/);
      assert.match(priya.execute('request.accept'), /changed/);
      const next = visit('incoming', 'priya');
      if (first === 'accept') {
        assert.ok(next.blocked['request.accept']);
        assert.match(next.status, /closed/);
        assert.deepEqual(next.events, []);
        assert.deepEqual(
          view('maya')[1]
            .rows.map((r) => r.reply)
            .filter(Boolean),
          ['Accepted', 'Not needed'],
        );
        assert.match(visit('request').execute('request.cancel'), /cancelled/);
      } else {
        assert.match(next.execute('request.accept'), /manager/);
        assert.deepEqual(
          view('maya')[1]
            .rows.map((r) => r.reply)
            .filter(Boolean),
          ['Declined', 'Accepted'],
        );
        const [approve, reject] = visit('request').events;
        assert.match(reject.apply(), /Rejected/);
        assert.doesNotMatch(approve.apply(), /Approved/);
      }
    }
    assert.equal(row('maya').mine, 'yes');
    assert.equal(row('maya').workday, '2026-12-18');
    assert.equal(row('sam').workday, '');
    assert.equal(row('priya').workday, '');
    assert.notEqual(row('sam').mine, 'yes');
    assert.notEqual(row('priya').mine, 'yes');
    run.close();
    assert.equal(sam.execute('request.accept'), 'Operation unavailable.');
    assert.equal(coverRun().row('maya').direction, '');
  }
});

test('Cover refuses a second mapping or repeated roster ID and rechecks linked shift details', () => {
  const { people, send, visit, design } = coverRun();
  const original = people.fields[0];
  people.fields.push({ ...original, id: 'shadow', reviewed: 'stale' });
  people.rows[0].shadow = 'priya';
  assert.match(send([0]), /Show selected rows/);
  people.fields.pop();
  people.rows.push({ ...people.rows[0] });
  assert.match(send([0]), /unique eligible.key/);
  people.rows.pop();
  assert.match(send([0]), /Waiting/);
  const item = (id) => entries(design.layers).find((e) => e.item.id === id).item;
  const open = visit('incoming', 'sam');
  item('shift-plan').label = 'Changed after opening';
  assert.match(open.execute('request.accept'), /changed/);
  Object.assign(item('trade-range'), { column: 'end', until: 'start' });
  const reversed = visit('incoming', 'sam');
  assert.match(reversed.blocked['request.accept'], /in order/);
  assert.equal(reversed.blocked['request.decline'], null);
});

test('Cover refuses invalid identities, stale and hidden inputs, and mismatched shift summaries', () => {
  const { visit, send, people, shifts, page, design } = coverRun();
  for (const picks of [[], [-1], [99], [0, 0], ['0']]) assert.doesNotMatch(send(picks), /Waiting/);
  assert.match(send([0], 'x'.repeat(513)), /512/);
  const stale = visit('review');
  people.rows[0].person = 'priya';
  assert.match(stale.execute('request.cover', { selected: [0] }), /changed/);
  assert.match(send([0]), /unique eligible.key/);
  people.rows[0].person = 'sam';
  people.rows[0].name = 'Priya Nair';
  assert.match(send([0]), /Review/);
  people.rows[0].name = 'Sam Okafor';
  const fri = shifts.rows.find((r) => r.key === 'maya-18');
  fri.start = '10';
  assert.match(send(), /Review/);
  fri.start = '8';
  shifts.rows.push({ ...fri });
  assert.match(send(), /unique/);
  shifts.rows.pop();
  const note = page('review').children.find((n) => n.type === 'question');
  note.writeField = 'progress';
  assert.match(send(), /Connect each answer/);
  note.writeField = 'note';
  const display = page('review').children.find((n) => n.type === 'collection');
  display.nameColumn = 'reply';
  assert.match(send(), /Show selected rows/);
  display.nameColumn = 'name';
  page('review').subEnd = '';
  assert.match(send(), /visible value/);
  page('review').subEnd = 'start';
  page('review').subStart = 'end';
  assert.match(send(), /in order/);
  page('review').subStart = 'start';
  page('review').subEnd = 'end';
  people.fields[0].reviewed = 'stale';
  assert.match(send(), /Show selected rows/);
  assert.equal(visit('incoming', 'sam').status, 'No invitations yet.');
});

test('Cover capabilities follow permissions, service availability and current offers independently', () => {
  for (const conditions of [{ ask: 'off' }, { ask: 'closed' }, { lane: 'old', mode: 'today' }]) {
    const { visit, send } = coverRun(conditions);
    assert.ok(visit('shift').blocked['request.findCover']);
    assert.doesNotMatch(send(), /Waiting/);
  }
  const current = coverRun({ mode: 'today' });
  current.send();
  const offer = current.visit('incoming', 'sam');
  assert.match(offer.conflict, /FR-SWAP-40/);
  assert.equal(current.row('sam').start, '');
  assert.ok(offer.blocked['request.accept']);
  assert.equal(offer.blocked['request.decline'], null);
  const readonly = coverRun({ reply: 'off', cancel: 'off' });
  readonly.send();
  assert.ok(readonly.visit('request').blocked['request.cancel']);
  assert.ok(readonly.visit('incoming', 'sam').blocked['request.decline']);
  assert.ok(readonly.visit('incoming', 'sam').blocked['request.accept']);
  const noManager = coverRun({ decide: 'off' });
  noManager.send();
  noManager.visit('incoming', 'priya').execute('request.accept');
  assert.deepEqual(noManager.visit('request').events.map((e) => e.label), ['Let time run out']);
  assert.equal(noManager.visit('request').blocked['request.cancel'], null);
});

// Compare independent UI descriptions. Drive the bench's real actions and
// inspect actual bound layers from the saved file, never the adapter's queue helper.
test('a Quick Link warns when its multiple-match lists exclude a value, including a blank', () => {
  const { design, page } = coverRun();
  const link = entries(design.layers).find(({ item }) => item.id === 'inbox').item;
  const list = page('invitations').children.find((n) => n.type === 'collection');
  const issues = () => checkDesign(design).filter((f) => f.id === link.id && f.key === 'manyTarget');
  assert.deepEqual(issues(), []);
  list.matches = 'You accepted';
  assert.match(issues()[0].message, /includes “Incoming requests”/);
  list.matches = 'You accepted | Incoming requests';
  assert.deepEqual(issues(), []);

  link.manyTarget = 'pending';
  link.matches = ' You asked | You accepted | You asked ';
  assert.deepEqual(issues(), []); // Split across two Open collections.
  link.matches += '|';
  assert.match(issues()[0].message, /blank value/);
  const asked = page('pending').children.find((n) => n.matches === 'You asked');
  asked.matches = 'You asked | ';
  assert.deepEqual(issues(), []);
  link.matches = '';
  assert.deepEqual(issues(), []);
  asked.matches = 'You asked';
  assert.match(issues()[0].message, /blank value/);
});

test('Quick Links allow broader lists, other filter fields and general destinations', () => {
  const { design, page } = coverRun();
  const link = entries(design.layers).find(({ item }) => item.id === 'inbox').item;
  const asked = page('pending').children.find((n) => n.matches === 'You asked');
  const issues = () => checkDesign(design).filter((f) => f.id === link.id);
  link.manyTarget = 'pending';
  assert.equal(issues().length, 1);
  asked.where = '';
  assert.deepEqual(issues(), []);
  asked.where = 'direction';
  asked.matches = 'incoming';
  assert.deepEqual(issues(), []);
  asked.where = 'queue';
  link.where = '';
  assert.deepEqual(issues(), []);
  link.where = 'queue';
  link.manyTarget = '';
  link.target = 'pending';
  assert.deepEqual(issues(), []);
});

test('Cover matches the bench for Schedule Quick Links, destinations, forecasts and outcomes', () => {
  const plain = (value) => (typeof value === 'string' ? value : value?.text);
  for (const path of [
    'approve',
    'reject',
    'cancel',
    'decline',
    'other wins',
    'read only',
    'hidden',
    'missing times',
  ]) {
    const env = envAsDesigned();
    env.may.read = path !== 'hidden';
    env.may.answer = path !== 'read only';
    if (path === 'missing times') env.built = builtToday();
    let world = start(env);
    const run = coverRun({
      read: env.may.read ? 'on' : 'off',
      reply: env.may.answer ? 'on' : 'off',
      mode: path === 'missing times' ? 'today' : 'design',
    });
    function check(who) {
      const seat = who === 'maya' ? 'requester' : 'coworker';
      const nav = { ...navFor(seat), kind: 'cover' };
      const bench = () => screenOf({ seat, nav, world, go: (patch) => Object.assign(nav, patch) });
      const schedule = bench();
      const layout = run.page('week').children;
      const links = layout.find((n) => n.type === 'quick-links');
      assert.ok(layout.indexOf(links) > layout.findIndex((n) => n.type === 'sequence-rail'));
      assert.ok(layout.indexOf(links) < layout.findIndex((n) => n.type === 'segments'));
      const tables = run.view(who);
      const rows = tables[0].rows;
      function matches(n) {
        const table = tables.find((t) => t.id === n.source);
        assert.ok(table);
        return table.rows.filter((r) => n.matches.split('|').includes(r[n.where]));
      }
      const actual = links.children.flatMap((n) => {
        const count = matches(n).length;
        return count
          ? [
              {
                label: n.label,
                icon: n.glyph,
                count: n.countRows ? count : undefined,
                spoken: n.countRows ? n.label + ', ' + count + ' ' + n.notice : undefined,
              },
            ]
          : [];
      });
      const expected = schedule.body.find((n) => n.t === 'links')?.items ?? [];
      assert.deepEqual(
        actual,
        expected.map(({ label, icon, count, spoken }) => ({
          label,
          icon: icon === 'incoming' ? 'download' : 'pendingActions',
          count,
          spoken,
        })),
        path + ' / ' + who,
      );
      const news = schedule.body.find((n) => n.t === 'card')?.kids[0];
      const cards = layout
        .filter((n) => n.type === 'collection')
        .flatMap((n) => matches(n).map((row) => [n, row]));
      assert.equal(cards.length, news ? 1 : 0);
      if (news) {
        const [n, row] = cards[0];
        assert.deepEqual(
          entries(n.children)
            .filter((e) => e.item.type === 'text')
            .map(({ item }) => row[item.column]),
          [plain(news.title), plain(news.sub)],
        );
        news.act();
        assert.equal(n.target, nav.at);
      }
      for (const ref of expected) {
        const layer = links.children.find((n) => n.label === ref.label);
        ref.act();
        let screen = run.page(layer.target);
        assert.equal(screen.type, 'sheet');
        assert.equal(screen.children[0].label, bench().sheet.title);
        if (nav.at === 'hub') {
          const groups = bench().sheet.body.filter((g) => g.t === 'group');
          const collections = screen.children.filter((n) => n.type === 'collection' && matches(n).length);
          assert.equal(collections.length, groups.length);
          const list = collections[0],
            row = matches(list)[0],
            entry = groups[0].kids[0];
          assert.equal(row[list.groupBy], groups[0].title);
          assert.equal(row[list.nameColumn], plain(entry.title));
          assert.equal(row.when, plain(entry.sub));
          assert.equal(row.stage, entry.badge.text);
          entry.act();
          screen = run.page(list.target);
        }
        const detail = bench();
        assert.equal(screen.id, nav.at);
        assert.equal(screen.type, detail.sheet ? 'sheet' : 'full-page');
        const row = run.row(who);
        const head = screen.type === 'sheet' ? screen.children[0] : screen;
        assert.equal(row[head.subtitleColumn], plain((detail.sheet ?? detail.bar).sub) ?? '');
        if (!detail.sheet) {
          const track = detail.body.find((n) => n.t === 'track');
          const layers = entries([screen]).map((e) => e.item);
          const indicator = layers.find((n) => n.type === 'milestones');
          assert.equal(indicator.layout, 'segments');
          assert.equal(Number(row[indicator.stepColumn]), track.at);
          assert.equal(indicator.children.length, track.of);
          assert.equal(indicator.children[track.at - 1].label, track.name);
          const asked = detail.body.find((n) => n.t === 'group' && n.title === 'Asked');
          assert.deepEqual(
            run
              .view(who)[1]
              .rows.filter((r) => r.reply)
              .map((r) => [r.name, r.reply]),
            asked.kids.map((r) => [plain(r.title), r.badge.text]),
          );
          continue;
        }
        const view = project(run.design, run.visit(screen.id, who), true, screen.id);
        const shown = view.layers.find((n) => n.id === screen.id).children;
        assert.deepEqual(
          shown.filter((n) => n.operation).map((n) => n.label),
          (detail.sheet.foot ?? []).map((n) => n.label),
        );
        const figures = detail.sheet.body.find((n) => n.t === 'figures');
        assert.equal(!!row.proposed, !!figures);
        if (figures) {
          assert.deepEqual(
            [
              [row.hoursAfter, row.hoursNow],
              [row.daysAfter, row.daysNow],
            ],
            figures.items.map((x) => [x.value, x.sub]),
          );
          const strip = detail.sheet.body.find((n) => n.t === 'days');
          const dates = rows.map((r) => r.worked);
          for (const d of strip.weeks.flat()) {
            const date = '2026-12-' + d.day;
            assert.equal(dates.includes(date), d.has);
            assert.equal(date === row.proposed, d.change === 'gain');
          }
        }
      }
    }
    function compare() {
      check('maya');
      check('sam');
    }
    compare();
    world = ask(world, DRAFTS.cover).world;
    assert.match(run.send([0, 1], DRAFTS.cover.note), /Waiting/);
    compare();
    if (!env.may.read) {
      for (const who of ['maya', 'sam']) {
        assert.ok(run.view(who)[0].rows.every((r) => !r.queue && !r.notice && !r.note && !r.direction));
        assert.ok(run.view(who)[1].rows.every((r) => !r.reply && !r.replyNote));
      }
    }
    if (!env.may.read || !env.may.answer || path === 'missing times') continue;
    if (path === 'cancel') {
      world = cancel(world).world;
      run.visit('request').execute('request.cancel');
    } else {
      const who = path === 'other wins' ? 'priya' : 'sam';
      const yes = path !== 'decline';
      world = answer(world, who, yes, 'Friday works').world;
      run
        .visit('incoming', who)
        .execute(yes ? 'request.accept' : 'request.decline', { fields: { response: 'Friday works' } });
      assert.equal(run.view('maya')[1].rows.find((r) => r.person === who).replyNote, 'Friday works');
      assert.ok(run.view('sam')[1].rows.every((r) => !r.replyNote));
      compare();
      if (!['approve', 'reject'].includes(path)) continue;
      world = decide(world, path === 'approve', '', false, world.request).world;
      run.visit('request').events[path === 'approve' ? 0 : 1].apply();
    }
    compare();
    for (const who of ['maya', 'sam']) {
      const detail = run.visit(who === 'maya' ? 'request' : 'incoming', who);
      detail.onVisit(['request.cancel', 'request.accept']);
      assert.equal(run.row(who).notice, '');
    }
  }
});

function swapRun(conditions) {
  const flow = coverRun(conditions);
  const review = (selected) => flow.visit('swap-review', 'maya', undefined, selected);
  const send = (selected = [0]) =>
    review(selected).execute('request.swap', { selected, fields: { note: 'Family in town' } });
  const own = (who, key) => flow.view(who)[0].rows.some((r) => r.key === key && r.mine === 'yes');
  const preview = (selected) => project(flow.design, review(selected), true, 'swap-review').tables;
  return { ...flow, review, send, own, preview };
}

test('Swap picker and forecasts agree with the independent bench for one and two return shifts', () => {
  const flow = swapRun();
  const bench = (label) =>
    still(
      frames.find((f) => f.label === label),
      envAsDesigned(),
    );
  const picker = bench('Starting a swap');
  const tables = project(flow.design, flow.visit('swap-choose'), true, 'swap-choose').tables;
  const offers = tables[3].rows;
  assert.deepEqual(
    offers.filter((r) => r.team === 'My team').map((r) => [r.day, r.name, r.summary]),
    picker.body
      .filter((p) => p.t === 'group')
      .flatMap((g) => g.kids.map((r) => [g.title, r.title.text, r.sub.text])),
  );
  assert.equal(tables[0].rows.find((r) => r.key === 'maya-18').period, picker.body[2].text);
  assert.ok(offers.every((r) => !r.allocation && !r.work && !r.breaks));
  assert.deepEqual(
    tables[0].rows
      .map((r) => r.worked)
      .filter((d) => d >= '2026-12-13' && d <= '2026-12-26')
      .sort(),
    [14, 15, 16, 18].map((d) => '2026-12-' + d),
  );
  for (const [label, selected] of [
    ['Ready to send', [0]],
    ['One of two', [0, 2]],
  ]) {
    const reference = bench(label);
    const data = flow.preview(selected);
    const row = data[0].rows.find((r) => r.key === 'maya-18');
    const sections = entries([flow.page('swap-review')]).map((e) => e.item);
    const figures = sections.find((n) => n.id === 'swap-compare');
    assert.equal(row.reviewTitle, reference.body[1].text);
    assert.equal(row.returnHeading, reference.body.find((p) => p.t === 'group')?.title ?? '');
    assert.deepEqual(
      figures.children.map(({ children: [title, value, sub] }) => ({
        label: title.label.replace('’', "'"),
        value: row[value.column],
        sub: row[sub.column],
      })),
      reference.body.find((p) => p.t === 'figures').items,
    );
    assert.ok(reference.body.some((p) => p.t === 'note' && p.text === row.returnWarning));
    assert.deepEqual(
      data[3].rows.flatMap((r, i) => (r.allocation ? [i] : [])),
      selected,
    );
    const strip = sections.find((n) => n.type === 'week-strip');
    assert.deepEqual(
      [strip.markLabel, strip.changeLabel, selected.length === 1 ? strip.otherLabel : strip.optionsLabel],
      reference.body.find((p) => p.t === 'days').key.map((k) => k.text),
    );
  }
});

test('Swap protects both sides through competing replies, review and the manager decision', () => {
  for (const approve of [true, false]) {
    const { send, visit, row, own, view } = swapRun();
    assert.match(send([0, 2]), /Waiting/);
    assert.equal(row('priya').direction, '');
    assert.equal(row('priya').note, '');
    assert.equal(row('sam').note, 'Family in town');
    assert.equal(row('sam').returnDate, '2026-12-19');
    assert.equal(row('tom').returnDate, '2026-12-20');
    assert.equal(row('sam').queue, 'Incoming requests');
    assert.deepEqual(
      [row('sam').hoursNow, row('sam').hoursAfter, row('sam').daysNow, row('sam').daysAfter],
      ['36:00 now', '40:00', '4 now', '5'],
    );
    const sam = visit('incoming', 'sam'),
      tom = visit('incoming', 'tom');
    assert.match(sam.controls['request.accept'].confirmation, /Swap shifts with Maya/);
    assert.match(sam.execute('request.accept'), /manager/);
    assert.match(tom.execute('request.accept'), /changed/);
    assert.ok(visit('incoming', 'tom').blocked['request.accept']);
    assert.deepEqual(
      view('maya')[1]
        .rows.map((r) => r.reply)
        .filter(Boolean),
      ['Accepted', 'Not needed'],
    );
    assert.ok(own('maya', 'maya-18') && own('sam', 'sam-19'));
    const decision = visit('request').events;
    assert.match(decision[approve ? 0 : 1].apply(), approve ? /Approved/ : /Rejected/);
    assert.equal(own('maya', 'sam-19'), approve);
    assert.equal(own('sam', 'maya-18'), approve);
    assert.equal(own('sam', 'sam-19'), !approve);
    assert.equal(own('maya', 'maya-18'), !approve);
    assert.equal(own('tom', 'tom-20'), true);
  }
});

test('Swap rejects stale choices, ambiguous records and hidden trade details at every commitment', () => {
  const flow = swapRun();
  assert.match(flow.review([0]).execute('request.swap', { selected: [1] }), /selection changed/);
  assert.match(flow.review([2, 0]).execute('request.swap', { selected: [0, 2] }), /selection changed/);
  const scheduled = flow.shifts.rows.find((r) => r.key === 'sam-19');
  const old = flow.review([0]);
  scheduled.end = '14';
  assert.match(old.execute('request.swap', { selected: [0] }), /record changed/);
  assert.match(flow.send(), /linked shifts/);
  scheduled.end = '13';
  flow.shifts.rows.push({ ...scheduled });
  assert.match(flow.send(), /linked shifts/);
  flow.shifts.rows.pop();
  const nodes = entries(flow.design.layers).map((e) => e.item);
  for (const [id, selected] of [
    ['return-day', [0]],
    ['return-date', [0, 2]],
    ['return-times', [0]],
    ['return-interval', [0, 2]],
  ]) {
    const layer = nodes.find((n) => n.id === id);
    const column = layer.column;
    layer.column = '';
    assert.match(flow.send(selected), /visible/, id);
    layer.column = column;
  }
  assert.match(flow.send(), /Waiting/);
  for (const id of ['give-date', 'give-times']) {
    const layer = nodes.find((n) => n.id === id);
    const column = layer.column;
    layer.column = '';
    assert.match(flow.visit('incoming', 'sam').execute('request.accept'), /Connect request.return/);
    layer.column = column;
  }
  assert.match(flow.visit('incoming', 'sam').execute('request.accept'), /manager/);
  const approve = flow.visit('request').events[0];
  flow.shifts.rows.splice(flow.shifts.rows.indexOf(scheduled), 1);
  assert.match(approve.apply(), /record changed/);
  assert.match(flow.visit('request').events[0].apply(), /linked shifts/);
  assert.ok(flow.own('maya', 'maya-18'));
});

test('Swap honors the real service gap, team scope, fallback paths and limit', () => {
  assert.match(swapRun({ mode: 'today' }).visit('shift').blocked['request.findSwap'], /gap 3/);
  assert.ok(swapRun({ swap: 'off' }).visit('shift').blocked['request.findSwap']);
  assert.equal(swapRun({ swap: 'off' }).visit('shift').blocked['request.findCover'], null);
  assert.match(swapRun({ teams: 'own' }).send([3]), /linked shifts/);
  assert.match(swapRun({ limit: 'one' }).send([0, 1]), /No more than 1/);
  const empty = swapRun({ search: 'noCover' });
  const switcher = empty.visit('choose');
  switcher.execute('request.switchSwap');
  assert.equal(switcher.accepted, true);
  assert.match(empty.send([3]), /Waiting/);
  assert.equal(empty.row('lena').returnDate, '2026-12-19');
  const failure = swapRun({ search: 'fails' });
  assert.ok(failure.visit('swap-choose').blocked['request.switchCover']);
  failure.visit('swap-choose').execute('request.retrySearch');
  assert.match(failure.send(), /Waiting/);
});

test('Swap matches the incoming bench trade, week strip and acceptance dialog', () => {
  const run = swapRun();
  const world = ask(start(), { kind: 'swap', picks: ['sam-19'], note: 'Family in town' }).world;
  const seat = 'coworker';
  const nav = { ...navFor(seat), kind: 'swap' };
  const bench = () => screenOf({ seat, nav, world, go: (patch) => Object.assign(nav, patch) });
  assert.match(run.send(), /Waiting/);
  const row = run.row('sam');
  const link = bench()
    .body.find((item) => item.t === 'links')
    .items.find((item) => item.label === row.queue);
  assert.equal(link.count, 1);
  link.act();
  const sheet = bench().sheet;
  assert.equal(nav.at, 'incoming');
  assert.equal(row.pageTitle, sheet.title);
  const trade = sheet.body.find((item) => item.t === 'group');
  assert.equal(row.tradeTitle, trade.title);
  const returned = trade.kids[1];
  assert.equal(row.returnLabel, returned.title);
  assert.equal(row.returnDate, '2026-12-' + returned.lead.date);
  assert.equal(row.returnSpan, returned.sub.text);
  assert.equal(row.returnHours, returned.end.text);
  assert.deepEqual(
    [
      [row.hoursAfter, row.hoursNow],
      [row.daysAfter, row.daysNow],
    ],
    sheet.body.find((item) => item.t === 'figures').items.map(({ value, sub }) => [value, sub]),
  );
  for (const mark of sheet.body.find((item) => item.t === 'days').weeks.flat()) {
    const date = '2026-12-' + mark.day;
    assert.equal(row.proposed === date, mark.change === 'gain');
    assert.equal(row.returnDate === date, mark.change === 'lose');
  }
  sheet.foot.find((item) => item.label === 'Accept').act();
  const control = run.visit('incoming', 'sam').controls['request.accept'];
  assert.equal(control.confirmation, bench().dialog.title);
  assert.equal(control.explanation, bench().dialog.text);
});

test('review points round-trip through a clean checkout with fresh records on each replay', (t) => {
  const { git, store, root } = checkout(t);
  const { document } = designStore().read('schedule', 'cover');
  store.save('schedule', 'handoff', { branch: 'work', revision: null, document });
  git('add', 'features');
  git(
    '-c',
    'user.name=Aura test',
    '-c',
    'user.email=test@example.invalid',
    '-c',
    'commit.gpgSign=false',
    'commit',
    '-qm',
    'Review fixture',
  );
  const copy = mkdtempSync(join(tmpdir(), 'aura-review-'));
  t.after(() => rmSync(copy, { recursive: true, force: true }));
  execFileSync('git', ['clone', '-q', '--local', root, copy]);
  const file = designStore(copy).read('schedule', 'handoff').document;
  const { design, parts, scenarios } = deserialize(file);
  const provider = domainFor(domain, design);
  assert.deepEqual(serialize(file.name, orient(design, true), parts, scenarios), file);
  assert.deepEqual(pointFindings(design, provider), []);
  const [cover, swap] = design.points;
  for (const decision of ['accept', 'decline']) {
    const { run, page } = preparePoint(design, provider, cover);
    const sam = run.screen(design, page, 'sam');
    const priya = run.screen(design, page, 'priya');
    assert.equal(sam.blocked['request.accept'], null);
    sam.execute('request.' + decision);
    assert.equal(sam.accepted, true);
    assert.match(priya.execute('request.accept'), /changed/);
    const fresh = run.screen(design, page, 'priya');
    assert.equal(fresh.blocked['request.accept'] === null, decision === 'decline');
    run.close();
    assert.match(sam.execute('request.accept'), /unavailable/);
  }
  const { run, page, index } = preparePoint(design, provider, swap);
  const sam = run.screen(design, page, 'sam');
  const shown = project(design, sam, true, page.id).tables[0].rows[index];
  assert.equal(shown.returnDate, '2026-12-19');
  assert.match(shown.note, /Family/);
  run.close();
  assert.deepEqual(serialize(file.name, design, parts, scenarios), file);
  assert.equal(execFileSync('git', ['status', '--porcelain'], { cwd: copy, encoding: 'utf8' }), '');
});

test('review points follow stable references and never replay a changed selection or missing action', () => {
  const { document } = designStore().read('schedule', 'cover');
  for (const table of document.tables) table.rows.reverse();
  const { design } = deserialize(document);
  const provider = domainFor(domain, design);
  assert.deepEqual(pointFindings(design, provider), []);
  const test = (change, expected) => {
    const next = structuredClone(design);
    const p = next.points[0];
    change(p, next);
    assert.throws(() => preparePoint(next, provider, p), expected);
    const stored = serialize(document.name, next, [], []);
    assert.equal(deserialize(stored).design.points[0].id, p.id);
    assert.ok(pointFindings(next, provider).some((f) => f.path.endsWith(p.name)));
  };
  test((p) => (p.start.page = 'missing'), /screen/);
  test((p) => (p.start.person = 'lena'), /available action/);
  test((p) => (p.start.person = 'missing'), /participant/);
  test((p) => (p.start.record.row = 'missing'), /record/);
  test((p) => (p.steps[1].button = 'another'), /action/);
  test(
    (p, d) => (entries(d.layers).find((e) => e.item.id === 'ask').item.target = 'swap-choose'),
    /destination/,
  );
  test(
    (p, d) => (entries(d.layers).find((e) => e.item.id === 'accept').item.target = 'review'),
    /destination/,
  );
  test(
    (p, d) => (entries(d.layers).find((e) => e.item.id === 'accept').item.operation = 'request.decline'),
    /action/,
  );
  test((p) => (p.steps[1].selection.rows[0].row = 'tom'), /identity/);
  test((p) => (p.steps[1].selection.table = 'returns'), /record|identity/);
  test((p) => (p.conditions.ask = 'off'), /ask|request/);
  test((p) => (p.conditions.lane = 'future'), /conditions/);
  test((p, d) => (d.tables[0].rows.find((r) => r.key === 'maya-18').end = '19'), /shift|request|record/);
  test((p, d) => (d.layers.find((n) => n.id === 'incoming').under = 'gone'), /underlying/);
  test((p) => (p.steps[1].answers = { removed: 'No' }), /input/);
});

test('screen samples borrow real roles and records without sharing a live run or changing source data', () => {
  const { design } = deserialize(designStore().read('schedule', 'cover').document);
  const source = structuredClone(design);
  const provider = domainFor(domain, design);
  const page = (id) => design.layers.find((p) => p.id === id);
  const view = (p) => project(design, screenSample(design, provider, p), false, p.id);
  const maya = view(page('request'));
  const sam = view(page('incoming'));
  const pending = view(page('pending'));
  assert.equal(pending.tables[0].rows.find((r) => r.queue).queue, 'You asked');
  assert.equal(sam.tables[0].rows.find((r) => r.queue).queue, 'Incoming requests');
  assert.deepEqual(maya.tables[1].rows.filter((r) => r.reply).map((r) => r.name), ['Sam Okafor', 'Priya Nair']);
  assert.ok(sam.tables[1].rows.every((r) => !r.reply));
  assert.deepEqual(entries(maya.layers).filter((e) => e.item.operation).map((e) => e.item.id), ['cancel']);
  const newRun = preparePoint(design, provider, design.points[0]).run;
  const incoming = newRun.screen(design, page('incoming'), 'sam');
  incoming.execute('request.accept');
  assert.ok(incoming.accepted);
  assert.deepEqual(view(page('request')), maya);
  newRun.close();
  assert.deepEqual(design, source);
  const rest = design.points.filter((p) => p.id !== 'sam-cover');
  const stale = { ...design, points: rest };
  assert.throws(() => screenSample(stale, provider, page('pending')), /review point/);
  assert.ok(pointFindings(stale, provider).some((f) => f.key === 'samplePoint' && f.id === 'pending'));
  const cleared = withPoints(design, rest);
  assert.ok(cleared.layers.every((p) => p.samplePoint !== 'sam-cover'));
  assert.equal(cleared.layers.find((p) => p.id === 'pending').samplePerson, undefined);
  assert.equal(cleared.layers.find((p) => p.id === 'invitations').samplePoint, 'two-invitations');
  assert.equal(view(page('invitations')).tables[0].rows.filter((r) => r.queue).length, 2);
  assert.equal(view(page('past-request')).tables[4].rows[0].result, 'Cancelled');
  assert.equal(view(page('past-incoming')).tables[4].rows[0].direction, 'incoming');
  assert.ok(withPoints(cleared, []).layers.every((p) => !p.samplePerson && !p.samplePoint));
  assert.deepEqual(pointFindings(cleared, provider), []);
  assert.deepEqual(design, source);
});

test('review point file versions protect content and reject malformed action data', () => {
  const { document } = designStore().read('schedule', 'cover');
  assert.equal(document.version, 2);
  for (const bad of [
    (d) => (d.version = 1),
    (d) => (d.points = null),
    (d) => d.points.push(d.points[0]),
    (d) => (d.points[0].steps[0].button = '__proto__'),
    (d) => (d.points[0].actions[0].target = 7),
    (d) => (d.points[0].steps[1].selection.rows = [1]),
    (d) => (d.points[0].steps[1].answers.note = 123),
    (d) => (d.points[0].start.record = null),
    (d) => (d.layouts.phone[0].samplePoint = 22),
    (d) => delete d.layouts.phone[0].samplePerson,
  ]) {
    const file = structuredClone(document);
    bad(file);
    assert.throws(() => validate(file));
  }
  const { design } = deserialize(document);
  design.points = [];
  assert.equal(serialize('No saved points', design, [], []).version, 1);
});

test('a plain Directory screen can use the same record reference and review format', () => {
  const { design } = deserialize(
    serialize('Directory', withDuo(example('directory', []), 'directory'), [], []),
  );
  const profile = design.layers.find((n) => n.id === 'profile');
  const start = visitAt(design, profile, 0);
  design.points = [{ id: 'profile', name: 'Review profile', start, actions: [], steps: [] }];
  const file = serialize('Directory', design, [], []);
  const staff = file.tables.find((t) => t.id === 'staff');
  staff.rows.reverse();
  const loaded = deserialize(file).design;
  const opened = preparePoint(loaded, undefined, loaded.points[0]);
  assert.equal(opened.index, staff.rows.length - 1);
  assert.equal(opened.run, undefined);
});

test('the authored banners and available actions agree with the reference after the handoff', () => {
  const check = (flow, who, label) => {
    const reference = still(
      frames.find((f) => f.label === label),
      envAsDesigned(),
    );
    const screen = reference.sheet ?? reference;
    const note = screen.body.find((n) => n.t === 'note');
    const id = who === 'maya' ? 'request' : 'incoming';
    const view = project(flow.design, flow.visit(id, who), true, id, 1);
    const page = view.layers.find((p) => p.id === id);
    const row = view.tables[0].rows[flow.shifts.rowIds.indexOf('maya-18')];
    const banner = page.children.find((n) => n.type === 'banner');
    assert.ok(row[banner.showWith]);
    assert.deepEqual(
      [row[banner.titleColumn], row[banner.column], row[banner.toneColumn]],
      [note.title, note.text, { positive: 'success', negative: 'danger' }[note.tone] ?? note.tone],
      label,
    );
    assert.deepEqual(
      page.children.filter((n) => n.operation).map((n) => n.label),
      (screen.foot ?? []).map((n) => n.label),
      label,
    );
  };
  const accepted = swapRun();
  accepted.send([0, 1]);
  accepted.visit('incoming', 'sam').execute('request.accept');
  check(accepted, 'sam', 'Accepted, read again');
  check(accepted, 'priya', 'No longer needed');
  accepted.visit('request').events[0].apply();
  check(accepted, 'maya', 'Swapped, read again');
  const cancelled = swapRun();
  cancelled.send();
  cancelled.visit('request').execute('request.cancel');
  check(cancelled, 'sam', 'Cancelled while it was open');
  for (const receipt of ['silent', 'tells']) {
    const flow = swapRun({ accept: 'refuses', receipt });
    flow.send();
    const open = flow.visit('incoming', 'sam');
    assert.match(open.execute('request.accept'), /eligible/);
    assert.equal(open.accepted, false);
    assert.equal(open.changedOnFailure, true);
    check(flow, 'sam', 'No longer eligible');
    assert.ok(flow.visit('incoming', 'sam').blocked['request.decline']);
    assert.equal(flow.row('maya').notice, receipt === 'tells' ? 'outgoing' : '');
    if (receipt === 'tells') {
      check(flow, 'maya', 'Ended, read again');
      assert.match(flow.visit('request').execute('request.repeatSwap'), /Choose/);
      const returns = flow.preview([]).find((table) => table.id === 'returns');
      const names = returns.rows.filter((r) => r.available === 'yes').map((r) => r.name);
      assert.ok(names.includes('Priya Nair'));
      assert.ok(!names.includes('Sam Okafor'));
    } else assert.ok(flow.visit('request').blocked['request.repeatSwap']);
  }
});

test('a refused reply is private, a faster acceptance is final and the next offer can still be answered', () => {
  const flow = coverRun({ accept: 'refuses' });
  flow.send();
  const stale = flow.visit('incoming', 'priya');
  flow.visit('incoming', 'sam').execute('request.accept');
  assert.match(stale.execute('request.accept'), /changed/);
  assert.equal(flow.row('sam').feedback, 'Not accepted');
  assert.equal(flow.row('priya').feedback, '');
  assert.equal(flow.row('maya').stepIndex, '1');
  assert.equal(flow.view('maya')[1].rows[0].reply, 'No longer eligible');
  assert.match(flow.visit('incoming', 'priya').execute('request.accept'), /manager/);
  const race = coverRun({ accept: 'late' });
  race.send();
  const sam = race.visit('incoming', 'sam');
  assert.match(sam.execute('request.accept'), /closed/);
  assert.equal(sam.accepted, false);
  assert.equal(race.row('sam').feedback, 'No longer needed');
  assert.doesNotMatch(race.row('sam').explain, /Priya/);
  assert.equal(race.row('priya').feedback, 'You accepted');
  assert.ok(race.visit('incoming', 'sam').blocked['request.decline']);
  assert.equal(race.row('maya').stepIndex, '2');
});

test('expiry and unanimous decline start a new task only for the right person, kind, and record', () => {
  for (const flow of [coverRun(), swapRun()]) {
    const swap = !!flow.review;
    const operation = swap ? 'request.repeatSwap' : 'request.repeatCover';
    flow.send([0]);
    const stale = flow.visit('incoming', 'sam');
    const expiry = flow.visit('week').events[0];
    assert.equal(flow.visit('incoming', 'sam').events.length, 0);
    assert.match(expiry.apply(), /Time ran out/);
    assert.match(stale.execute('request.accept'), /changed/);
    const current = flow.visit('request');
    assert.equal(flow.row('maya').feedback, (swap ? 'Swap' : 'Cover') + ' ran out of time');
    assert.equal(current.controls[operation].label, 'Ask again');
    assert.equal(
      current.controls[operation].renew['request.askerNote'],
      swap ? 'Family in town' : 'Friday pickup',
    );
    assert.ok(flow.visit('request', 'sam').blocked[operation]);
    assert.ok(flow.visit('request', 'maya', 'maya-14').blocked[operation]);
    assert.ok(current.blocked[swap ? 'request.repeatCover' : 'request.repeatSwap']);
    assert.match(current.execute(operation), /Choose/);
    assert.match(expiry.apply(), /changed/);
    assert.equal(flow.row('maya').notice, '');
    assert.match(flow.send([1]), /Waiting/);
    assert.ok(flow.visit('incoming', 'sam').blocked['request.accept']);
    flow.visit('incoming', 'priya').execute('request.decline');
    const stopped = flow.visit('request');
    assert.equal(stopped.controls[operation].label, 'Ask someone else');
    assert.match(stopped.execute(operation), /Choose/);
    assert.ok(flow.visit('request').blocked[operation]);
    assert.match(flow.send([0]), /Waiting/);
  }
  const locked = coverRun({ cancel: 'off' });
  locked.send([0]);
  locked.visit('incoming', 'sam').execute('request.decline');
  assert.ok(locked.visit('request').blocked['request.repeatCover']);
});

test('concurrent requests have independent recipients, actions, decisions and closed responses', () => {
  const { design, run, page, visit, send, view } = coverRun({ reason: 'example' });
  const wed = 'maya-16';
  const fri = 'maya-18';
  const sendWed = () => visit('review', 'maya', wed).execute('request.cover', {
    selected: [0], fields: { note: 'Wednesday only' },
  });
  assert.match(sendWed(), /Waiting/);
  assert.match(send(), /Waiting/);
  const all = () => run.screen(design, page('week'), 'maya');
  assert.deepEqual(all().events, []);
  assert.deepEqual(view('sam')[0].rows.filter((r) => r.queue).map((r) => r.note),
    ['Wednesday only', 'Friday pickup']);
  assert.deepEqual(view('priya')[0].rows.filter((r) => r.queue).map((r) => r.note), ['Friday pickup']);
  assert.ok(visit('review', 'maya', wed).blocked['request.cover']);
  const stale = visit('incoming', 'sam', wed);
  assert.match(visit('incoming', 'sam', fri).execute('request.decline', { fields: { response: 'Busy' } }), /You declined/);
  assert.match(stale.execute('request.accept'), /changed/);
  visit('incoming', 'priya', fri).execute('request.accept');
  visit('incoming', 'sam', wed).execute('request.accept');
  assert.equal(all().events.length, 0);
  visit('request', 'maya', fri).events.find((e) => e.label === 'Reject').apply();
  visit('request', 'maya', wed).events.find((e) => e.label === 'Approve').apply();
  const [shifts, , , , closed, replies] = view('maya');
  assert.deepEqual(closed.rows.map((r) => [r.key, r.result, r.note]), [
    ['request-2', 'Rejected', 'Friday pickup'], ['request-1', 'Approved', 'Wednesday only'],
  ]);
  assert.match(closed.rows[0].decision, /Friday route/);
  assert.equal(shifts.rows.find((r) => r.key === fri).mine, 'yes');
  assert.equal(shifts.rows.find((r) => r.key === wed).mine, 'no');
  assert.deepEqual(replies.rows.map((r) => r.parent), ['request-2', 'request-2', 'request-1']);
  assert.equal(view('sam')[4].rows[0].result, 'Declined');
  assert.deepEqual(view('priya')[5].rows.map((r) => r.name), ['Priya Nair']);
  assert.ok(view('priya')[4].rows.every((r) => !r.decision));
  assert.deepEqual(view('tom')[4].rows, []);
});

test('the same return shift cannot be promised or assigned twice across requests', () => {
  const first = ask(start(), { kind: 'swap', shift: 'maya-18', picks: ['sam-19'], note: '' });
  const other = { kind: 'swap', shift: 'maya-16', picks: ['sam-19'], note: '' };
  assert.equal(ask(first.world, other).ok, false);
  const taken = answer(first.world, 'sam', true, '');
  assert.equal(ask(taken.world, other).ok, false);
  assert.equal(ask(decide(taken.world, true, '').world, other).ok, false);
  assert.equal(ask(decide(taken.world, false, '').world, other).ok, true);
  assert.equal(ask(cancel(first.world).world, other).ok, true);
});

test('a private draft and an unrelated later invitation leave the first recipient’s receipt intact', () => {
  const { send, visit, row, view } = coverRun();
  send([0], 'First');
  visit('request').execute('request.cancel');
  for (const next of [
    () => visit('shift').execute('request.findCover'),
    () => send([1], 'Second'),
    () => visit('request').execute('request.cancel'),
  ]) {
    next();
    assert.equal(visit('incoming', 'sam').entity, 'request-1');
    assert.equal(row('sam').notice, 'incoming');
    assert.equal(row('sam').note, 'First');
    assert.equal(view('sam')[4].rows.length, 1);
    assert.ok(visit('incoming', 'sam').blocked['request.accept']);
  }
  assert.deepEqual(view('maya')[4].rows.map((r) => r.note), ['First', 'Second']);
  assert.equal(view('priya')[4].rows[0].note, 'Second');
});

test('the previous decline applies to the same search and respects history visibility', () => {
  for (const conditions of [{}, { history: 'off' }]) {
    for (const swap of [false, true]) {
      const flow = swap ? swapRun(conditions) : coverRun(conditions);
      flow.send([0]);
      flow.visit('incoming', 'sam').execute('request.decline');
      const op = swap ? 'request.repeatSwap' : 'request.repeatCover';
      assert.match(flow.visit('request').execute(op), /Choose/);
      const choices = (shift) => project(flow.design, flow.visit(swap ? 'swap-choose' : 'choose', 'maya', shift), true)
        .tables[swap ? 3 : 1].rows;
      const [sam, priya] = choices('maya-18');
      assert.equal(sam.available, 'yes');
      assert.equal(sam.previous, conditions.history ? '' : 'Declined');
      if (!conditions.history) assert.ok(sam.choiceOrder > priya.choiceOrder);
      assert.ok(choices('maya-16').every((r) => !r.previous));
      assert.equal(flow.view('maya')[4].rows.length, conditions.history ? 0 : 1);
    }
  }
});

function secondReceipt() {
  const { design, provider, page } = coverRun();
  const point = structuredClone(design.points.find((p) => p.id === 'closed-requests'));
  // Sam only receives the second invitation. His receipt list starts there.
  point.steps[1].selection.rows = [{ row: 'priya', key: 'priya' }];
  const { run } = preparePoint(design, provider, point);
  const cancel = point.actions[0];
  const current = run.screen(design, page('request'), 'maya');
  current.execute(cancel.operation);
  assert.ok(current.accepted);
  point.steps.push({ ...point.start, ...cancel });
  const detail = { ...page('past-request'), record: '2' };
  const sim = run.screen(design, detail, 'maya');
  point.start = visitAt(design, detail, 1, 'maya', provider, sim);
  point.actions = [];
  assert.equal(point.start.record.key, 'request-2');
  run.close();
  return { design, provider, point };
}

test('replaying a receipt uses its reviewed identity even without an authored row at that position', () => {
  const { design, provider, point } = secondReceipt();
  const replay = preparePoint(design, provider, point);
  assert.equal(replay.index, 1);
  replay.run.close();
  point.start.person = 'tom';
  assert.throws(() => preparePoint(design, provider, point), /no longer available/);
  point.start.person = 'maya';
  const history = design.tables.find((t) => t.id === 'history');
  history.fields.push({ ...history.fields[0], id: 'duplicate' });
  assert.ok(sourceFindings(design, provider).some((f) => f.message.includes('history.key')));
  assert.throws(() => preparePoint(design, provider, point), /identity/);
});

test('Design samples resolve a generated result per reader without replacing the authored row', () => {
  const { design: source, point } = secondReceipt();
  point.id = 'second-receipt';
  source.points.push(point);
  for (const layer of source.layers.filter((p) => p.source === 'history' || p.id === 'request'))
    layer.samplePoint = point.id;
  const file = serialize('Two receipts', source, [], []);
  const { design } = deserialize(file);
  const provider = domainFor(domain, design);
  const page = (id) => design.layers.find((p) => p.id === id);
  assert.equal(design.tables.find((t) => t.id === 'history').rows.length, 1);
  for (const [id, index] of [['past-request', 1], ['past-incoming', 0]]) {
    const sample = screenSample(design, provider, page(id));
    assert.deepEqual(sample.sampleRecord, { page: id, index });
    const view = project(design, sample, false, id);
    const shown = view.layers.find((p) => p.id === id);
    const rows = view.tables.find((t) => t.id === shown.source).rows;
    assert.equal(rows[Number(shown.record) - 1].key, 'request-2');
    assert.equal(project(design, sample, true, id).layers.find((p) => p.id === id).record, '1');
  }
  const request = page('request');
  assert.equal(screenSample(design, provider, request).sampleRecord, undefined);
  assert.deepEqual(pointFindings(design, provider), []);
  assert.deepEqual(serialize('Two receipts', design, [], []), file);

  const other = page('past-incoming');
  other.samplePerson = 'priya';
  assert.throws(() => screenSample(design, provider, other), /no longer available/);
  assert.ok(pointFindings(design, provider).some((f) => f.id === other.id && f.key === 'samplePoint'));
});

test('expiry can restart the right shift from Closed, and an old receipt cannot restart a later request', () => {
  const { design, run, page, shifts, send, visit } = swapRun();
  const archived = () => run.screen(design, { ...page('past-request'), record: '1' }, 'maya');
  send();
  visit('request').events[0].apply();
  const renew = 'request.repeatSwap';
  assert.equal(archived().controls[renew].renewIndex, shifts.rowIds.indexOf('maya-18'));
  assert.match(archived().execute(renew), /Choose/);
  send([1]);
  assert.ok(archived().blocked[renew]);
  visit('request').events[0].apply();
  assert.ok(archived().blocked[renew]);
  assert.equal(visit('request').blocked[renew], null);
});

test('missing reads and silent cancellations withhold the corresponding details from every surface', () => {
  const flow = swapRun({ linked: 'missing' });
  flow.send();
  const offer = flow.visit('incoming', 'sam');
  assert.equal(offer.controls['request.accept'].explanation, '');
  assert.equal(offer.blocked['request.decline'], null);
  assert.equal(flow.view('maya')[1].rows[0].repliesFor, 'Their shift cannot be shown yet');
  flow.visit('request').execute('request.cancel');
  assert.equal(flow.view('maya')[5].rows[0].exchange, 'Their shift cannot be shown yet');
  const silent = coverRun({ accept: 'refuses', receipt: 'silent' });
  silent.send([0]);
  assert.ok(silent.visit('request').entity);
  silent.visit('incoming', 'sam').execute('request.accept');
  assert.equal(silent.visit('request').entity, undefined);
  assert.equal(silent.row('maya').notice, '');
  assert.equal(silent.view('maya')[4].rows.length, 0);
});

test('a faster acceptance needs a competing invitation and never traps the only remaining recipient', () => {
  for (const create of [coverRun, swapRun]) {
    for (const otherDeclined of [false, true]) {
      const flow = create({ accept: 'late' });
      flow.send(otherDeclined ? [0, 1] : [0]);
      if (otherDeclined) {
        const stale = flow.visit('incoming', 'sam');
        assert.doesNotMatch(stale.status, /No competing reply/);
        flow.visit('incoming', 'priya').execute('request.decline');
        assert.match(stale.execute('request.accept'), /changed/);
      }
      const offer = flow.visit('incoming', 'sam');
      assert.match(offer.status, /No competing reply/);
      assert.doesNotMatch(JSON.stringify(flow.row('sam')), /No competing reply|Priya/);
      assert.match(offer.execute('request.accept', { fields: { response: 'I can help' } }), /manager/);
      assert.equal(offer.accepted, true);
      assert.equal(flow.row('sam').queue, 'You accepted');
      assert.ok(flow.visit('incoming', 'sam').blocked['request.accept']);
      flow.visit('request').events.find((e) => e.label === 'Reject').apply();
      assert.equal(flow.view('maya')[5].rows[0].note, 'I can help');
      // The setting was for the next acceptance only, even when no race was possible.
      flow.send([0, 1]);
      assert.match(flow.visit('incoming', 'sam').execute('request.accept'), /manager/);
      assert.equal(flow.row('priya').feedback, 'No longer needed');
    }
  }
});

test('a pending approval can expire without moving either shift or closing another invitation', () => {
  for (const create of [coverRun, swapRun]) {
    for (const decide of ['on', 'off']) {
      const flow = create({ decide });
      flow.send([0, 1]);
      const staleExpiry = flow.visit('request').events[0];
      flow.visit('incoming', 'sam').execute('request.accept');
      assert.match(staleExpiry.apply(), /changed/);
      const wed = 'maya-16';
      assert.match(flow.visit('review', 'maya', wed).execute('request.cover', { selected: [0] }), /Waiting/);
      assert.deepEqual(flow.run.screen(flow.design, flow.page('week'), 'maya').events, []);
      assert.deepEqual(flow.visit('incoming', 'priya').events, []);
      const expected = decide === 'on' ? ['Approve', 'Reject', 'Let time run out'] : ['Let time run out'];
      const events = flow.visit('request').events;
      assert.deepEqual(events.map((e) => e.label), expected);
      assert.deepEqual(flow.visit('incoming', 'sam').events.map((e) => e.label), expected);
      assert.match(events.at(-1).apply(), /Time ran out/);
      for (const event of events) assert.match(event.apply(), /changed/);
      assert.equal(flow.row('maya').mine, 'yes');
      assert.equal(flow.row('sam').mine, 'no');
      if (flow.own) assert.ok(flow.own('sam', 'sam-19'));
      for (const who of ['maya', 'sam']) {
        assert.match(flow.row(who).feedback, /ran out of time/);
        assert.equal(flow.view(who)[4].rows[0].result, 'Ran out of time');
        assert.equal(flow.row(who).queue, '');
      }
      assert.equal(flow.row('priya').feedback, 'No longer needed');
      assert.match(flow.visit('incoming', 'sam', wed).execute('request.accept'), /manager/);
    }
  }
});

test('two questions cannot overwrite one operation answer in Preview or a saved handoff', () => {
  for (const writeField of ['note', 'anotherNote']) {
    const { design, provider, page, shifts, visit, row } = coverRun({ submit: 'refuses' });
    const review = page('review');
    const question = review.children.find((n) => n.writeField === 'note');
    const point = design.points.find((p) => p.id === 'sam-cover');
    const send = (sim) => sim.execute('request.cover', { selected: [0], fields: { note: 'Please help' } });
    const stale = visit('review');
    if (writeField !== 'note') {
      const field = shifts.fields.find((f) => f.id === 'note');
      shifts.fields.push({ ...field, id: writeField, name: 'Another note' });
      for (const row of shifts.rows) row[writeField] = '';
    }
    const second = { ...question, id: 'extra-note', label: 'Another note', writeField };
    review.children.push(second);
    const problem = /Only one question can write to request\.askerNote/;
    const finding = sourceFindings(design, provider).find((f) => f.id === second.id);
    assert.equal(finding.key, 'writeField');
    assert.match(finding.message, problem);
    assert.ok(pointFindings(design, provider).some((f) => problem.test(f.message)));
    assert.throws(() => preparePoint(design, provider, point), problem);
    assert.match(send(stale), /record changed/);
    const blocked = visit('review');
    assert.match(blocked.blocked['request.cover'], problem);
    assert.match(send(blocked), problem);
    assert.equal(blocked.refused, false);
    assert.equal(row('sam').queue, '');

    // The other column can still display the same fact. Only writes conflict.
    review.children.pop();
    assert.deepEqual(sourceFindings(design, provider), []);
    const { run } = preparePoint(design, provider, point);
    const incoming = run.screen(design, page('incoming'), 'sam');
    const replay = project(design, incoming, true, 'incoming').tables[0];
    assert.equal(replay.rows.find((r) => r.queue).note, point.steps[1].answers.note);
    run.close();
    const repaired = visit('review');
    send(repaired);
    assert.equal(repaired.refused, true);
    review.children.push(second);
    assert.match(send(visit('review')), problem);
    review.children.pop();
    assert.match(send(visit('review')), /Waiting/);
    assert.equal(row('sam').note, 'Please help');
  }
});

test('leaving a visit invalidates its deadline and manager events without disturbing other participants', () => {
  const { send, visit, run, row } = coverRun();
  send([0]);
  const expiry = visit('request').events[0];
  const invitation = visit('incoming', 'sam');
  run.leave('maya');
  assert.equal(visit('request').events[0].label, 'Let time run out');
  assert.match(expiry.apply(), /visit changed/);
  assert.match(invitation.execute('request.accept'), /manager/);
  const decisions = visit('request').events;
  const approved = visit('incoming', 'sam').events.find((e) => e.label === 'Approve');
  run.leave('maya');
  assert.deepEqual(visit('request').events.map((e) => e.label), ['Approve', 'Reject', 'Let time run out']);
  for (const decision of decisions) assert.match(decision.apply(), /visit changed/);
  assert.equal(row('maya').mine, 'yes');
  assert.match(approved.apply(), /Approved/);
  assert.equal(row('sam').mine, 'yes');
});

test('an empty feature holds separate designs before a live scene and keeps both on promotion', (t) => {
  const { root, store } = checkout(t);
  const meta = { name: 'Quiet rooms', purpose: 'Find space to work.', summary: 'Pick a quiet room for a call.' };
  const request = { branch: 'work', ...meta };
  const conflict = { status: 409 };
  assert.throws(() => store.createFeature('rooms', { ...request, branch: 'other' }), conflict);
  assert.throws(() => store.createFeature('rooms', { ...request, purpose: '  ' }), /valid name/);
  assert.throws(() => store.createFeature('../escape', request), /valid name/);
  assert.throws(() => store.createFeature('schedule', request), conflict);
  const created = store.createFeature('rooms', request);
  assert.deepEqual(created, { id: 'rooms', ...meta, designs: [], inDesign: true });
  assert.deepEqual(store.index().find((f) => f.id === 'rooms'), created);
  assert.throws(() => store.createFeature('rooms', request), conflict);
  for (const id of ['floor', 'calendar']) {
    const document = serialize(id, withDuo(blank('document'), 'document'), [], []);
    store.save('rooms', id, { document, branch: 'work', revision: null });
  }
  assert.deepEqual(galleryDesigns([], root).map((d) => d.id), ['calendar', 'floor']);
  assert.match(galleryDesigns([], root)[0].summary, /Quiet rooms · In design/);
  writeFileSync(join(root, 'features', 'rooms', 'feature.json'), '{"name":"Rooms"}');
  const live = store.index().find((f) => f.id === 'rooms');
  assert.equal(live.inDesign, undefined);
  assert.equal(live.designs.length, 2);
  assert.equal(store.read('rooms', 'floor').document.name, 'floor');
  assert.doesNotMatch(galleryDesigns([], root)[0].summary, /In design/);
});

test('flow builder adds editable, checked layers and keeps pending review and decisions in the same scope', () => {
  let serial = 0;
  const id = () => 'new-' + ++serial;
  const start = withDuo(blank('document'), 'document');
  const { design, table } = listDraft(start, id);
  assert.deepEqual(start.tables, []);
  assert.deepEqual(start.layers[0].children, []);
  assert.deepEqual(table.rows, [{}]);
  const [title, detail, status] = table.fields.map((f) => f.id);
  for (const key of ['kind', 'day', 'unit', 'start', 'end'])
    table.fields.push({ id: key, name: key, type: ['start', 'end'].includes(key) ? 'number' : 'text' });
  table.rows = [{ [title]: 'A', [detail]: 'Red', [status]: 'Free', kind: 'Shared', day: 'Today', unit: '1', start: '1', end: '2' }];
  function build(d, task, values) {
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) for (const v of [value].flat()) data.append(key, v);
    const next = proposal(d, task, data, id);
    return reconcile(next, d);
  }
  const home = design.layers[0].id;
  const list = build({ ...design, selected: home }, 'list', {
    table: table.id, label: 'Summary', title, fields: [detail], search: 'yes', empty: 'None', noMatch: 'Try again',
  });
  assert.equal(list.layers[0].children[1].children[0].searchField, title);
  const info = build(design, 'detail', { label: 'Details', title, fields: [detail, status], beside: 'yes' });
  assert.equal(design.layers[0].children[0].interaction, 'none');
  assert.equal(info.layers[0].children[0].target, info.selected);
  assert.equal(info.layers[0].children[0].beside, true);
  assert.ok(contextFor(info).tasks.includes('approval'));
  const form = build(info, 'edit', { label: 'Edit', fields: [detail], toast: 'Changed' });
  assert.equal(entries(form.layers).find((e) => e.item.type === 'question').item.writeField, detail);
  assert.equal(form.layers[1].children.at(-1).target, form.selected);
  assert.equal(form.layers.at(-1).writeMode, 'edit');
  const create = build({ ...form, selected: home }, 'create', {
    table: table.id, label: 'New', fields: [title, 'kind', 'day', 'unit', 'start', 'end'], toast: 'Saved', required: 'yes',
  });
  assert.equal(create.layers.at(-1).writeMode, 'create');
  const action = {
    label: 'Request', property: status, matches: 'Free', setValue: 'Waiting', andWhere: 'kind', andMatches: 'Shared',
    toast: 'Sent', response: 'fail', overlap: 'yes', dayField: 'day', overlapGroup: 'unit', startField: 'start',
    endField: 'end', reserved: 'Waiting|Held', blocked: 'Busy', queue: 'Review', approve: 'Held', decline: 'Free', title,
  };
  assert.throws(() => build(info, 'approval', { ...action, endField: 'start' }), /different number/);
  assert.throws(() => build(info, 'approval', { ...action, andWhere: status, andMatches: 'Free' }), /different field/);
  assert.throws(() => build(info, 'approval', { ...action, decline: 'Waiting' }), /distinct/);
  assert.equal(info.layers.length, 2);
  const unspecified = build({ ...create, selected: info.selected }, 'approval', action);
  const missing = checkDesign(unspecified).find(f => f.key === 'initialState');
  assert.equal(missing.id, create.selected);
  assert.deepEqual(missing.cell, { table: table.id, field: status, row: -1 });
  const inbox = build({ ...create, selected: info.selected }, 'approval', { ...action, initialValue: 'Free' });
  assert.equal(inbox.tables[0].fields.find(f => f.id === status).defaultValue, 'Free');
  assert.equal(create.tables[0].fields.find(f => f.id === status).defaultValue, undefined);
  const cancel = build(inbox, 'change', { property: status, label: 'Cancel', matches: 'Waiting|Held', setValue: 'Free', toast: 'Done' });
  const saved = deserialize(validate(serialize('Shared resources', cancel, [], []))).design;
  assert.deepEqual(checkDesign(saved), []);
  const queue = saved.layers.at(-1).children[0];
  assert.equal(queue.andWhere, 'kind');
  assert.equal(queue.andMatches, 'Shared');
  const actions = queue.children.filter((n) => n.type === 'record-action');
  assert.deepEqual(actions.map((n) => n.setValue), ['Held', 'Free']);
  assert.ok(actions.every((n) => n.matches === 'Waiting' && n.andMatches === 'Shared'));
  const request = saved.layers[1].children.find((n) => n.label === 'Request');
  assert.equal(request.overlapGroup, 'unit');
  assert.equal(request.response, 'fail');
  assert.equal(request.approvalAction, actions[0].id);
  actions[0].label = 'Allocate';
  queue.children.reverse();
  assert.deepEqual(checkDesign(saved), []);
  request.reserved = 'Waiting|Free';
  assert.ok(checkDesign(saved).some((f) => f.key === 'reserved' && f.id === request.id));
  request.reserved = 'Waiting|Held';
  saved.tables[0].rows[0].unit = '';
  assert.ok(checkDesign(saved).some((f) => f.cell?.field === 'unit'));
});
