import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { designStore, galleryDesigns } from './design-store.mjs';
import { layer } from '../site/lib/playground/catalog.ts';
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
  duplicate,
  canvasDesign,
} from '../site/lib/playground/model.ts';
import { checkDesign } from '../site/lib/playground/checks.ts';
import { withDuo, example } from '../site/lib/playground/examples.ts';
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
  const review = run.page('review');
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
  assert.deepEqual(noManager.visit('request').events, []);
  assert.equal(noManager.visit('request').blocked['request.cancel'], null);
});

// Compare independent UI descriptions. Drive the bench's real actions and
// inspect actual bound layers from the saved file, never the adapter's queue helper.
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
      const rows = run.view(who)[0].rows;
      function matches(n) {
        assert.equal(n.source, run.shifts.id);
        return rows.filter((r) => n.matches.split('|').includes(r[n.where]));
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
          n.children[0].children.map((c) => row[c.column]),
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
