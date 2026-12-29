import assert from 'node:assert/strict';
import test from 'node:test';
import { layer } from '../site/lib/playground/catalog.ts';
import { History, orient } from '../site/lib/playground/model.ts';
import { replaceWording, wordingIndex, wordingPreview } from '../site/lib/playground/wording.ts';

const phrase = { find: 'Assign', replace: 'Book', matchCase: false, wholeWord: false };
const hits = (design, query = phrase) => wordingPreview(wordingIndex(design, 'document'), query);
const use = (design, rows, query = phrase) =>
  replaceWording(design, 'document', query, new Set(rows.map(row => row.id)));

function example() {
  return {
    selected: 'subject',
    layers: [
      layer('board', 'queue', { label: 'Assign shifts', duo: 'adaptive' }, [
        layer('text', 'subject', { label: 'Assign', column: 'assign', port: 'Assign' }),
        layer('button', 'jump', { label: 'Assign now', target: 'details', supporting: 'Assign' }),
      ]),
      layer('full-page', 'details', { label: 'Assign time', title: 'Assign', titleColumn: 'assign' }, [
        layer('record-action', 'begin', {
          label: 'Assign seat', confirm: 'Assign seat?', matches: 'Assign', setValue: 'Assigned',
          toast: 'Assigned', blocked: 'Assign first', reserved: 'Assigned',
        }),
        layer('record-action', 'second', { label: 'Assign', confirm: 'Assign a different seat?' }),
      ]),
    ],
    alternate: {
      selected: 'adaptive', layers: [layer('split', 'adaptive', { label: 'Assign a shift' }, [
        layer('detail-pane', 'right', { back: 'Assign another' }),
      ])],
    },
    tables: [{ name: 'Assign', id: 'seats', fields: [{ name: 'Assign', id: 'assign', type: 'text' }],
      rows: [{ assign: 'Assign' }] }],
    roles: [{ id: 'staff', name: 'Assign' }],
  };
}

test('Wording · changing copy from Duo reaches both layouts once, keeps exceptions, protects data and undoes together', () => {
  const design = orient(example(), true);
  const before = structuredClone(design);
  const changes = hits(design);
  assert.deepEqual(changes.map(f => [f.layer, f.key]), [
    ['adaptive', 'label'], ['right', 'back'], ['queue', 'label'], ['jump', 'label'],
    ['details', 'label'], ['begin', 'label'], ['begin', 'toast'], ['second', 'label'], ['second', 'confirm'],
  ]);
  assert.deepEqual(changes.filter(f => f.question).map(f => f.layer), ['begin']);
  const edited = use(design, changes.filter(f => f.layer !== 'jump' && f.key !== 'confirm'));
  const expected = structuredClone(before);
  expected.layers[0].label = 'Book a shift';
  expected.layers[0].children[0].back = 'Book another';
  const [queue, detail] = expected.alternate.layers;
  queue.label = 'Book shifts';
  detail.label = 'Book time';
  const [begin, second] = detail.children;
  Object.assign(begin, { label: 'Book seat', confirm: 'Book seat?', toast: 'Booked' });
  second.label = 'Book';
  assert.deepEqual(edited, expected);
  assert.deepEqual(design, before);
  const history = new History(design);
  history.change(edited);
  history.step(false);
  assert.deepEqual(history.current, before);
  history.step(true);
  assert.deepEqual(history.current, expected);
});

test('Wording · literal text, Unicode boundaries and optional case matching leave filters and answers intact', () => {
  const design = {
    selected: 'home', layers: [layer('board', 'home', { label: 'Assign + assign + reassigned + αAssign + Assign2' }, [
      layer('text', 'literal', { label: '[.*] [.*]' }),
      layer('filters', 'filters', { label: 'Assign', searchable: false, firstGroup: 'Assign' }),
      layer('question', 'q', { options: 'Assign|Wait', initial: 'Assign', equals: 'Assign' }),
      layer('field', 'field', { text: 'Assign' }),
      layer('sheet-header', 'column-title', { label: 'Assign', titleColumn: 'name' }),
    ])], tables: [],
  };
  assert.deepEqual(hits(design, { ...phrase, wholeWord: true }).map(f => f.after),
    ['Book + Book + reassigned + αAssign + Assign2']);
  assert.equal(hits(design, { ...phrase, wholeWord: true, matchCase: true })[0].after,
    'Book + assign + reassigned + αAssign + Assign2');
  assert.equal(hits(design, { ...phrase, find: '[.*]', replace: '$&' })[0].after, '$& $&');
});

test('Wording · a missing target, invalid single line or overlong generated confirmation rejects the whole batch', () => {
  const design = example();
  const original = structuredClone(design);
  assert.throws(() => use(design, [{ id: 'missing' }, ...hits(design)]));
  for (const replace of ['', '  ', 'a\nb', 'a\rb', '\0', 'a'.repeat(95)]) {
    const query = { ...phrase, replace };
    assert.throws(() => use(design, hits(design, query), query));
  }
  const query = { ...phrase, replace: 'a'.repeat(95) };
  assert.match(hits(design, query).find(f => f.question).problem, /99 characters/);
  const limit = { ...phrase, replace: 'a'.repeat(94) };
  assert.equal(hits(design, limit).find(f => f.question).problem, '');
  assert.deepEqual(design, original);
  const segments = { selected: 'main', layers: [layer('board', 'main', {}, [
    layer('segments', 'choices', { first: 'Assign' }),
  ])], tables: [] };
  assert.match(hits(segments, { ...phrase, replace: 'x'.repeat(25) })[0].problem, /24 characters/);
});
