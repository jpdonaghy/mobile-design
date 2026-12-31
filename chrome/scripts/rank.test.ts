import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rank, segments, tagged, type SearchItem } from './rank.ts';

function item(name: string, more: Partial<SearchItem> = {}): SearchItem {
  return { name, href: `/${name}/index.html`, group: 'Atoms', summary: '', terms: name.toLowerCase(), ...more };
}

const names = (query: string, items: SearchItem[]) => rank(query, items).map((match) => match.item.name);

test('name, summary and additional terms are searchable together without repeating text', () => {
  const catalog = [item('Design a feature', { summary: 'Build Expense claims.', terms: 'tutorial' })];
  assert.deepEqual(names('expense tutorial feature', catalog), ['Design a feature']);
});

test('a trailing spec qualifier chooses the reference without changing the tile or its name spans', () => {
  const button = item('Button', { specHref: '/button/spec/index.html' });
  const plain = item('Button specification');
  const items = [plain, button, item('TextButton', { specHref: '/text-button/spec/index.html' })];
  for (const text of ['button spec', 'Button  Specs ', 'BUTTON SPECIFICATION', 'button specifications']) {
    const hits = rank(text, items);
    assert.equal(hits.length, 2);
    assert.ok(hits[0]);
    assert.equal(hits[0].item, button);
    assert.equal(hits[0].specHref, button.specHref);
    assert.deepEqual(hits[0].spans, [[0, 6]]);
  }
  assert.equal(rank('button', items)[0]?.specHref, undefined);
  assert.equal(button.href, '/Button/index.html');
  assert.deepEqual(names('button spec', [plain]), ['Button specification']);
});

test('exact name, then prefix, then word start, then terms', () => {
  const items = [
    item('Tooltip', { terms: 'tooltip hint button help' }),
    item('IconButton'),
    item('ButtonGroup'),
    item('Button'),
  ];
  assert.deepEqual(names('button', items), ['Button', 'ButtonGroup', 'IconButton', 'Tooltip']);
  assert.deepEqual(
    rank('button', items).map((match) => match.tier),
    [0, 1, 2, 3],
  );
});

test('camel-case aware: initials and word prefixes both find TextButton', () => {
  const items = [item('TextButton'), item('Table'), item('Toggle')];
  assert.deepEqual(names('tb', items), ['TextButton']);
  assert.deepEqual(names('text but', items), ['TextButton']);
  assert.deepEqual(names('but', items), ['TextButton']);
  assert.deepEqual(names('tbut', items), ['TextButton']);
});

test('a query word may skip name words, but keeps their order', () => {
  const items = [item('TextFieldButton'), item('ButtonText')];
  assert.deepEqual(names('tb', items), ['TextFieldButton']);
  assert.deepEqual(names('bt', items), ['ButtonText']);
});

test('acronyms, digits and spaced names split into words', () => {
  const items = [item('HTMLView'), item('Heading2'), item('Date picker')];
  assert.deepEqual(names('view', items), ['HTMLView']);
  assert.deepEqual(names('hv', items), ['HTMLView']);
  assert.deepEqual(names('h2', items), ['Heading2']);
  assert.deepEqual(names('dp', items), ['Date picker']);
  assert.deepEqual(names('date p', items), ['Date picker']);
});

test('ties: on view first, then alphabetical', () => {
  const items = [
    item('SheetTall', { href: null }),
    item('SheetWide'),
    item('SheetModal'),
    item('SheetAction', { href: null }),
  ];
  assert.deepEqual(names('sheet', items), ['SheetModal', 'SheetWide', 'SheetAction', 'SheetTall']);
});

test('a better tier beats being on view', () => {
  const items = [item('Menu', { href: null }), item('MenuItem')];
  assert.deepEqual(names('menu', items), ['Menu', 'MenuItem']);
});

test('an empty query returns everything, on view first, alphabetical', () => {
  const items = [item('Toggle'), item('Avatar', { href: null }), item('Button'), item('badge')];
  assert.deepEqual(names('', items), ['badge', 'Button', 'Toggle', 'Avatar']);
  assert.deepEqual(names('   ', items), ['badge', 'Button', 'Toggle', 'Avatar']);
});

test('case and spacing in the query do not matter', () => {
  const items = [item('DatePicker')];
  assert.deepEqual(names('  DATE   pick ', items), ['DatePicker']);
  assert.equal(rank('DATEPICKER', items)[0]?.tier, 0);
});

test('terms: every query word has to be there', () => {
  const items = [item('Slider', { terms: 'slider range value min max step' }), item('Stepper', { terms: 'stepper count step' })];
  assert.deepEqual(names('range step', items), ['Slider']);
  assert.deepEqual(names('value', items), ['Slider']);
  assert.deepEqual(names('zzz', items), []);
});

test('spans mark what matched in the name', () => {
  const items = [item('TextButton', { terms: 'textbutton label' })];
  assert.deepEqual(rank('textbutton', items)[0]?.spans, [[0, 10]]);
  assert.deepEqual(rank('text', items)[0]?.spans, [[0, 4]]);
  assert.deepEqual(rank('tb', items)[0]?.spans, [[0, 1], [4, 5]]);
  assert.deepEqual(rank('text but', items)[0]?.spans, [[0, 4], [4, 7]]);
  assert.deepEqual(rank('utt', items)[0]?.spans, [[5, 8]]);
  assert.deepEqual(rank('label', items)[0]?.spans, []);
});

test('segments cut a name into marked and plain runs', () => {
  assert.deepEqual(segments('TextButton', [[0, 1], [4, 5]]), [
    { text: 'T', hit: true },
    { text: 'ext', hit: false },
    { text: 'B', hit: true },
    { text: 'utton', hit: false },
  ]);
  // Adjacent hits join; a name with no hits comes back whole.
  assert.deepEqual(segments('TextButton', [[0, 4], [4, 7]]), [
    { text: 'TextBut', hit: true },
    { text: 'ton', hit: false },
  ]);
  assert.deepEqual(segments('Button', []), [{ text: 'Button', hit: false }]);
});

test('the input is not reordered or changed', () => {
  const items = [item('Toggle'), item('Button')];
  const before = JSON.stringify(items);
  rank('t', items);
  assert.equal(JSON.stringify(items), before);
  assert.equal(items[0]?.name, 'Toggle');
});

test('150 items rank in well under 2 ms', () => {
  const stems = ['Button', 'Toggle', 'DatePicker', 'Sheet', 'TextField', 'Avatar', 'Badge', 'Card', 'Menu', 'Slider'];
  const kinds = ['', 'Group', 'Item', 'Large', 'Small', 'Outline', 'Filled', 'Tonal', 'Icon', 'Text', 'Split', 'Floating', 'Inline', 'Compact', 'Dense'];
  const items: SearchItem[] = [];
  for (const stem of stems) {
    for (const kind of kinds) {
      const name = `${kind}${stem}`;
      items.push(item(name, { href: items.length % 5 === 0 ? null : `/${name}/index.html`, summary: `The ${name} component.`, terms: `${name.toLowerCase()} the component variant size tone label disabled` }));
    }
  }
  assert.equal(items.length, 150);

  const queries = ['', 'b', 'bu', 'but', 'tb', 'text f', 'date', 'ib', 'variant', 'zzz', 'floating sheet', 'sm'];
  for (const query of queries) rank(query, items); // warm up
  const times: number[] = [];
  for (let run = 0; run < 400; run++) {
    const query = queries[run % queries.length] as string;
    const start = performance.now();
    rank(query, items);
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  const median = times[Math.floor(times.length / 2)] as number;
  const p95 = times[Math.floor(times.length * 0.95)] as number;
  assert.ok(median < 0.5, `median ${median.toFixed(3)} ms`);
  assert.ok(p95 < 2, `p95 ${p95.toFixed(3)} ms`);
});

test('a group is the items filed under its tag, and the same list each time', () => {
  const items = [item('Color', { tags: ['foundation'] }), item('Button', { tags: ['component'] }), item('Banner', { tags: ['component'] }), item('Board')];
  const group = tagged(items, 'component');
  assert.deepEqual(names('', group), ['Banner', 'Button']);
  assert.deepEqual(names('b', group), ['Banner', 'Button']);
  assert.deepEqual(names('b', tagged(items, 'feature')), []);
  assert.equal(tagged(items, 'component'), group);
});
