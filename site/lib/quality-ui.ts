import { asset } from './paths';
import { reveal } from './choreography';
import { designRoute } from './print-id';
import type { Entry, Finding, State } from './quality';

const labels = { artwork: 'Artwork', anatomy: 'Anatomy', usage: 'Usage', accessibility: 'Accessibility', performance: 'Performance' };
type Check = keyof typeof labels;
const checks = Object.keys(labels) as Check[];
const status = { issue: 'Issue', review: 'Review', pass: 'Clear', pending: 'Pending', na: 'N/A' };
interface Costs { bytes: number; nodes: number; views: number; designBytes?: number }
interface Reading {
  costs: Costs;
  changes: string[];
  violations: { id: string; help: string; count: number; target: string }[];
  error?: boolean;
}
interface Report {
  version?: string; checked?: string; results?: Record<string, Reading>; benches?: Record<string, Reading>;
  editor?: { costs: Costs & { scriptBytes: number }; changes: string[] };
}
interface Source { version: string; rows: Entry[]; wiki: boolean; flutter: 'current' | 'stale' | 'missing' | 'unverified' }
type Row = Entry & { accessibility: Finding; performance: Finding; violations: Reading['violations'] };

const size = (bytes: number) => (bytes / 1024).toFixed(1) + ' KiB';
const structure = ({ nodes, views }: Costs) => nodes + ' elements · ' + views + (views === 1 ? ' eager view' : ' eager views');
const measured = (costs?: Costs) => !!costs && [costs.bytes, costs.nodes, costs.views].every(Number.isFinite);
const complete = (reading?: Reading): reading is Reading => !!reading && !reading.error && measured(reading.costs) &&
  Array.isArray(reading.changes) && Array.isArray(reading.violations);

function performanceOf(entry: Entry, reading?: Reading, bench?: Reading, editor?: Report['editor']): Finding {
  const pending: Finding = { state: 'pending', detail: 'Awaiting current page measurements.' };
  if (!complete(reading) || (entry.bench && !complete(bench))) return pending;
  const { costs } = reading;
  const lines = [...reading.changes];
  if (designRoute(entry.href)) {
    if (costs.designBytes === undefined || !editor || !measured(editor.costs) ||
        !Number.isFinite(editor.costs.scriptBytes) || !Array.isArray(editor.changes)) return pending;
    const shared = editor.costs;
    lines.push('Design JSON · ' + size(costs.designBytes) + ' gzip',
      'Shared editor · ' + size(shared.bytes) + ' HTML · ' + size(shared.scriptBytes) + ' static JS (gzip) · ' + structure(shared));
  } else lines.push(size(costs.bytes) + ' gzip · ' + structure(costs));
  if (bench) lines.push(...bench.changes.map(note => 'Bench · ' + note),
    'Bench · ' + size(bench.costs.bytes) + ' gzip · ' + structure(bench.costs));
  return { state: reading.changes.length || bench?.changes.length ? 'review' : 'pass', detail: lines.join('\n') };
}

function assess(entry: Entry, report?: Report): Row {
  const { guidance } = entry;
  const reading = report?.results?.[entry.id], bench = entry.bench ? report?.benches?.[entry.id] : undefined;
  const performance = performanceOf(entry, reading, bench, report?.editor);
  const ready = performance.state !== 'pending';
  const violations = [...(reading?.violations ?? []), ...(bench?.violations ?? []).map(v => ({ ...v, help: 'Bench · ' + v.help }))];
  const notes = guidance?.state === 'review' ? guidance.detail : '';
  const accessibility: Finding = {
    state: violations.length ? 'issue' : notes ? 'review' : ready ? 'pass' : 'pending',
    detail: [violations.length ? 'Chrome found accessibility issues.' : ready ? 'No automated violations in the page content.'
      : reading?.error || bench?.error ? 'Chrome could not complete this check.' : 'Awaiting a current Chrome check.', notes].filter(Boolean).join(' '),
    link: notes ? guidance?.link : undefined,
  };
  return { ...entry, accessibility, performance, violations };
}

const flagged = (state: State) => state === 'issue' || state === 'review';
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};

let stop: (() => void) | undefined;
function mount() {
  stop?.();
  const root = document.querySelector<HTMLElement>('[data-quality]');
  if (!root) return;
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const list = get('[data-list]');
  const queue = get('.q-queue');
  const map = get('[data-map]');
  const detail = get('.q-detail');
  const input = get<HTMLInputElement>('input');
  const kind = get<HTMLSelectElement>('select');
  const reset = get<HTMLButtonElement>('.q-reset');
  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-mode]'));
  const abort = new AbortController();
  const { signal } = abort;
  const params = new URLSearchParams(location.search);
  let mode = tabs.find(b => b.dataset.mode === params.get('show'))?.dataset.mode ?? 'review';
  let check = checks.find(key => key === params.get('check'));
  let selected = params.get('page') ?? '';
  input.value = params.get('find') ?? '';
  kind.value = params.get('kind') ?? '';
  let rows: Row[] = [];
  let scope: Row[] = [];
  let visible: Row[] = [];
  let ready = false;
  let version = '';

  function remember() {
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({ page: selected, show: mode === 'review' ? '' : mode, check, kind: kind.value, find: input.value })) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }

  function print() {
    if (!selected) return;
    const img = get<HTMLImageElement>('[data-print]');
    const style = document.documentElement.dataset.presentation === 'draft' ? 'draft' : 'afterlight';
    const src = asset('art/' + style + '-' + selected + '.webp') + (import.meta.env.DEV ? '?v=' + version : '');
    if (img.getAttribute('src') !== src) img.src = src;
  }

  function show(row?: Row) {
    const changed = detail.dataset.page && detail.dataset.page !== row?.id;
    selected = row?.id ?? '';
    remember();
    for (const item of list.querySelectorAll('button')) {
      const active = item.dataset.id === selected;
      item.setAttribute('aria-pressed', String(active));
      item.tabIndex = active ? 0 : -1;
    }
    for (const strip of map.querySelectorAll<HTMLElement>('.q-strip')) {
      strip.querySelector('.current')?.classList.remove('current');
      if (row) strip.children[scope.indexOf(row)]?.classList.add('current');
    }
    detail.hidden = !row;
    if (!row) return;
    detail.dataset.page = row.id;
    if (changed) {
      detail.scrollTop = 0;
      reveal(detail);
    }
    get('[data-group]').textContent = (row.kind === 'component' ? 'Component · ' : '') + row.group;
    get('[data-title]').textContent = row.name;
    get<HTMLAnchorElement>('[data-open]').href = row.href;
    get('[data-open-label]').textContent = designRoute(row.href) ? 'Open Playground' : 'Open page';
    const bench = get<HTMLAnchorElement>('[data-open-bench]');
    bench.hidden = !row.bench;
    if (row.bench) bench.href = row.bench;
    const doc = get<HTMLAnchorElement>('[data-doc]');
    doc.hidden = !row.doc;
    if (row.doc) doc.href = row.doc;
    get('[data-files]').replaceChildren(...row.files.map(({ label, path }) => {
      const file = make('div');
      file.append(make('span', label), make('code', path));
      return file;
    }));
    print();
    const rank = (key: Check) => key === check ? -1 : ['issue', 'review', 'pending', 'pass', 'na'].indexOf(row[key].state);
    const ordered = [...checks].sort((a,b) => rank(a) - rank(b));
    get('[data-findings]').replaceChildren(...ordered.map(key => {
      const finding = row[key];
      const block = make('div');
      block.className = 'q-finding';
      block.dataset.state = finding.state;
      const label = make('strong', labels[key]);
      const body = make('div');
      if (finding.link) {
        const link = make('a', finding.detail + ' ↗');
        link.href = finding.link;
        body.append(link);
      } else body.textContent = finding.detail;
      if (key === 'performance') body.dataset.costs = '';
      if (key === 'accessibility') for (const v of row.violations) {
        const rule = make('details');
        rule.append(make('summary', v.help + ' (' + v.count + ')'), make('code', v.id + ' · ' + v.target));
        body.append(rule);
      }
      block.append(label, body, make('span', status[finding.state]));
      return block;
    }));
  }

  function drawMap() {
    map.replaceChildren(...checks.map(key => {
      const button = make('button');
      button.dataset.check = key;
      const strip = make('span');
      strip.className = 'q-strip';
      strip.setAttribute('aria-hidden', 'true');
      let clear = 0, total = 0, flaggedCount = 0;
      for (const row of scope) {
        const mark = make('i');
        const state = row[key].state;
        mark.dataset.state = state;
        mark.dataset.index = String(strip.childElementCount);
        mark.dataset.hint = row.name + ' · ' + status[state];
        if (state !== 'na') total++;
        if (state === 'pass') clear++;
        if (flagged(state)) flaggedCount++;
        strip.append(mark);
      }
      const count = make('span');
      if (total) count.append(make('b', String(clear)), ' / ' + total);
      else count.textContent = '—';
      const spoken = make('span', total ? ' clear, ' + flaggedCount + ' to review. Filter pages' : ' Not applicable');
      spoken.className = 'demo-unseen';
      button.append(make('strong', labels[key]), strip, count, spoken);
      return button;
    }));
  }

  function update() {
    if (!ready) return;
    const query = input.value.toLowerCase().trim();
    const targets = check ? [check] : checks;
    const relevant = (row: Row) => targets.filter(key => flagged(row[key].state));
    const score = (row: Row) => relevant(row).reduce((n, key) => n + (row[key].state === 'issue' ? 10 : 1), 0);
    visible = scope.filter(row => {
      if (query && ![row.name, row.group, row.id, ...row.files.map(file => file.path)].some(word => word.toLowerCase().includes(query))) return false;
      if (mode === 'review') return relevant(row).length > 0;
      if (mode === 'pending') return targets.some(key => row[key].state === 'pending' || (key === 'accessibility' && row.performance.state === 'pending'));
      return targets.some(key => row[key].state !== 'na');
    });
    if (mode === 'review') visible.sort((a, b) => score(b) - score(a));
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode));
    for (const line of map.querySelectorAll('button')) line.setAttribute('aria-pressed', String(line.dataset.check === check));
    reset.hidden = !check;
    if (check) {
      reset.textContent = labels[check] + ' ×';
      reset.setAttribute('aria-label', 'Remove ' + labels[check] + ' filter');
    }
    get('[data-count]').textContent = visible.length + (visible.length === 1 ? ' page' : ' pages');
    get('.q-empty').hidden = !!visible.length;
    get('.q-split').hidden = !visible.length;
    if (!visible.length) get('.q-empty h2').textContent = mode === 'review' ? 'No pages to review in this selection.' : mode === 'pending' ? 'No pending checks in this selection.' : 'No pages match these filters.';
    const focused = list.contains(document.activeElement);
    list.replaceChildren(...visible.map(row => {
      const b = make('button');
      b.dataset.id = row.id;
      const issues = relevant(row);
      const entries = mode === 'pending' ? targets.filter(key => row[key].state === 'pending') : issues;
      const state = issues.some(key => row[key].state === 'issue') ? 'issue' : issues.length ? 'review' : targets.some(key => row[key].state === 'pending') ? 'pending' : 'pass';
      b.dataset.state = state;
      const summary = entries.length ? entries.map(key => labels[key]).join(' · ') : status[state];
      const name = make('strong', row.name);
      const spoken = make('span', entries.length ? ', ' + status[state] + ', ' : ', ');
      spoken.className = 'demo-unseen';
      name.append(spoken);
      b.append(name, make('span', summary));
      return b;
    }));
    show(visible.find(row => row.id === selected) ?? visible[0]);
    const current = list.querySelector<HTMLButtonElement>('[aria-pressed=true]');
    if (focused) current?.focus({ preventScroll: true });
    // Restore the selection inside a compact queue without scrolling the whole page on load.
    if (current && queue.scrollHeight > queue.clientHeight) {
      const top = current.getBoundingClientRect().top - queue.getBoundingClientRect().top;
      if (top < 0 || top + current.offsetHeight > queue.clientHeight) {
        queue.scrollTop += top - (queue.clientHeight - current.offsetHeight) / 2;
      }
    }
  }

  function rebuild() {
    scope = rows.filter(row => !kind.value || row.kind === kind.value);
    get('[data-total]').textContent = String(scope.length);
    get('[data-review]').textContent = String(scope.filter(row => checks.some(key => flagged(row[key].state))).length);
    drawMap();
    update();
  }

  // Keep the selected page and the first lines of its evidence together on narrow screens.
  function showEvidence() {
    get('.q-focus').scrollIntoView({ block: 'nearest' });
  }

  map.addEventListener('click', event => {
    const target = event.target as Element;
    const key = target.closest('button')?.dataset.check as Check | undefined;
    if (!key) return;
    const mark = target.closest<HTMLElement>('i');
    const page = mark && scope[Number(mark.dataset.index)];
    if (page) {
      selected = page.id;
      input.value = '';
      check = page[key].state === 'na' ? undefined : key;
      mode = flagged(page[key].state) ? 'review' : page[key].state === 'pending' ? 'pending' : 'all';
      update();
      showEvidence();
      return;
    }
    check = key === check ? undefined : key;
    if (check && !scope.some(row => flagged(row[check!].state))) mode = scope.some(row => row[check!].state === 'pending') ? 'pending' : 'all';
    update();
  }, { signal });
  list.addEventListener('click', event => {
    const button = (event.target as Element).closest('button');
    if (!button) return;
    show(visible.find(row => row.id === button.dataset.id));
    showEvidence();
  }, { signal });
  list.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !(event.target instanceof HTMLButtonElement)) return;
    const current = visible.findIndex(row => row.id === selected);
    let next: number;
    switch (event.key) {
      case 'ArrowDown': next = Math.min(visible.length - 1, current + 1); break;
      case 'ArrowUp': next = Math.max(0, current - 1); break;
      case 'Home': next = 0; break;
      case 'End': next = visible.length - 1; break;
      default: return;
    }
    event.preventDefault();
    show(visible[next]);
    list.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus();
    if (queue.scrollHeight > queue.clientHeight) showEvidence();
  }, { signal });
  for (const tab of tabs) tab.addEventListener('click', () => { mode = tab.dataset.mode!; update(); }, { signal });
  kind.addEventListener('change', rebuild, { signal });
  input.addEventListener('input', update, { signal });
  reset.addEventListener('click', () => { check = undefined; update(); }, { signal });
  get('.q-empty button').addEventListener('click', () => {
    input.value = kind.value = ''; mode = 'all'; check = undefined; rebuild();
  }, { signal });
  const info = get<HTMLDetailsElement>('.q-info');
  document.addEventListener('click', event => { if (!info.contains(event.target as Node)) info.open = false; }, { signal });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !info.open || document.querySelector('dialog[open], :popover-open')) return;
    event.preventDefault();
    info.open = false;
    info.querySelector('summary')!.focus();
  }, { signal, capture: true });
  const changes = new MutationObserver(print);
  changes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-presentation'] });

  let request = 0;
  async function refresh() {
    const id = ++request;
    const load = async (file: string) => {
      const res = await fetch(asset('quality/' + file + '.json'), { cache: 'no-store', signal });
      if (!res.ok) throw Error(String(res.status));
      return res.json();
    };
    const message = get('.q-message');
    const editorWarning = get('[data-editor-warning]');
    try {
      const [source, report]: [Source, Report] = await Promise.all([load('source'), load('report').catch(() => ({}))]);
      if (signal.aborted || id !== request) return;
      version = source.version;
      get('[data-wiki]').hidden = source.wiki;
      const current = source.flutter === 'current' && source.version === report.version;
      rows = source.rows.map(entry => assess(entry, current ? report : undefined));
      const changes = current ? report.editor?.changes : undefined;
      editorWarning.hidden = !changes?.length;
      editorWarning.textContent = changes?.length ? 'Shared Playground editor needs review. ' + changes.join('. ') : '';
      const pending = rows.some(row => row.performance.state === 'pending');
      const fresh = current && !pending;
      const time = report.checked && new Date(report.checked).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
      get('[data-fresh]').textContent = (import.meta.env.DEV ? 'Live catalog' : 'Build snapshot') + ' · ' +
        (fresh ? 'Chrome checked' : !current && report.version ? 'Chrome out of date' : 'Chrome pending');
      get('[data-version]').textContent = 'Source ' + source.version.slice(0, 8) + (time ? ' · Last scan ' + time : ' · No browser scan yet');
      message.hidden = fresh;
      message.dataset.tone = source.flutter !== 'current' || current ? 'warning' : 'info';
      if (source.flutter !== 'current') {
        message.textContent = 'The Flutter preview is ' + source.flutter + '. Run npm run gallery:refresh to rebuild it and resume browser checks.';
      } else if (!current && import.meta.hot) {
        message.textContent = 'Updating Chrome checks in the background. Results will appear here automatically.';
        import.meta.hot.send('aura:quality-scan', {});
      } else {
        message.textContent = fresh ? '' : (current ? 'Some checks did not finish.' : report.version ? 'The repository changed since the last scan.' : 'No browser measurements yet.') + ' Run npm run quality to check these pages in Chrome.';
      }
      ready = true;
      rebuild();
    } catch {
      if (signal.aborted || id !== request) return;
      ready = false;
      editorWarning.hidden = true;
      rows = [];
      map.replaceChildren();
      get('.q-split').hidden = get('.q-empty').hidden = get('[data-wiki]').hidden = true;
      get('[data-total]').textContent = get('[data-review]').textContent = '–';
      get('[data-fresh]').textContent = 'Catalog unavailable';
      message.dataset.tone = 'danger';
      message.hidden = false;
      message.textContent = 'Couldn’t refresh the catalog. Check the gallery build and reload this page.';
    }
  }
  void refresh();
  const failed = () => {
    const message = get('.q-message');
    message.dataset.tone = 'danger';
    message.hidden = false;
    message.textContent = 'Chrome checks could not finish. Run npm run quality to see the error.';
  };
  import.meta.hot?.on('aura:quality', refresh);
  import.meta.hot?.on('aura:quality-failed', failed);
  stop = () => {
    abort.abort();
    changes.disconnect();
    import.meta.hot?.off('aura:quality', refresh);
    import.meta.hot?.off('aura:quality-failed', failed);
  };
}
document.addEventListener('astro:page-load', mount);
document.addEventListener('astro:before-swap', () => stop?.());
