// A selected record is shared by the panes. On the cover only one pane is
// mounted. All strings and bindings come from the document, including gaps.
import { icon, status } from '../preview/device-parts.js';
import type { Layer } from './catalog.ts';
import { selectedScreen, type Design } from './model.ts';

type Row = Record<string, string>;
type DateRange = { start: number; end: number };
export type Selection = { range: number; day: number; row: number; detail: boolean };
const dayMs = 86400000;
const month = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' });
const shortDate = (d: number) => month.format(d) + ' ' + new Date(d).getUTCDate();
const pick = (layer: Layer | undefined, type: string) => layer?.children?.find((n) => n.type === type);
const val = (row: Row | undefined, key: unknown) =>
  typeof key === 'string' ? (row?.[key]?.trim() ?? '') : '';
function entryTitle(row: Row, title: Layer) {
  const text = val(row, title.column);
  return title.longLabels && text && !/\d/.test(text) ? text + ' — North district operations' : text;
}
const num = (r: Row | undefined, k: unknown) => (val(r, k) === '' ? NaN : Number(val(r, k)));
const hour = (v: number) => {
  const t = Math.round(v * 60),
    h = Math.floor(t / 60) % 24;
  return (h % 12 || 12) + ':' + String(t % 60).padStart(2, '0') + (h < 12 ? ' AM' : ' PM');
};
function value(n: Layer, row?: Row) {
  if (n.format === 'plain') return val(row, n.column);
  let amount = num(row, n.column);
  if (n.format === 'duration') {
    const end = num(row, n.until);
    amount = Number.isFinite(amount) && Number.isFinite(end) ? end - amount : num(row, n.otherwise);
  }
  if (!Number.isFinite(amount)) return String(n.fallback);
  const t = Math.round(amount * 60);
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}
function subtitle(n: Layer, row: Row) {
  if (!n.until) return val(row, n.column);
  const from = num(row, n.column),
    to = num(row, n.until);
  if (!Number.isFinite(from)) return String(n.fallback);
  return Number.isFinite(to)
    ? hour(from) + ' – ' + hour(to)
    : [n.prefix, hour(from)].filter(Boolean).join(' ');
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text: unknown = '', layer?: Layer) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = String(text);
  if (layer) el.dataset.layer = layer.id;
  return el;
}
function glyph(key: unknown) {
  const template = document.createElement('template');
  template.innerHTML = icon(key);
  return template.content;
}
function control(action: string, label: string, symbol?: string) {
  const el = element('button');
  el.type = 'button';
  el.dataset.action = action;
  el.ariaLabel = label;
  if (symbol) el.append(glyph(symbol));
  else el.textContent = label;
  return el;
}

export function splitData(doc: Design) {
  const root = selectedScreen(doc),
    list = pick(root, 'list-pane'),
    detail = pick(root, 'detail-pane');
  const dates = pick(list, 'date-list');
  const rail = pick(list, 'range-nav');
  const rows = (node?: Layer) => doc.tables.find((t) => t.id === node?.source)?.rows ?? [];
  const events = rows(root);
  const startRow = events[Number(root.record) - 1];
  const home = Date.parse(val(startRow, root.date));
  const byDate = new Map<number, Row[]>();
  for (const row of events) {
    const d = Date.parse(val(row, root.date));
    if (!Number.isFinite(d)) continue;
    if (!byDate.has(d)) byDate.set(d, []);
    byDate.get(d)!.push(row);
  }
  const periods = rows(rail)
    .slice(0, Number(rail?.limit) || undefined)
    .map((row) => {
      const start = Date.parse(val(row, rail?.dateFrom)),
        end = Date.parse(val(row, rail?.dateTo));
      return end >= start && end - start < 366 * dayMs ? { start, end } : undefined;
    });
  const index = Number(rail?.record) - 1;
  const initial: Selection = {
    range: index,
    day: home,
    row: startRow ? (byDate.get(home)?.indexOf(startRow) ?? 0) : 0,
    detail: root.cover === 'detail',
  };
  return { root, list, detail, dates, rail, periods, byDate, home, initial };
}
type Data = ReturnType<typeof splitData>;

export function navigate(data: Data, s: Selection, button: HTMLElement): Selection {
  const date = button.dataset.date;
  if (date) return { ...s, day: Date.parse(date), row: Number(button.dataset.row), detail: true };
  const action = button.dataset.action;
  if (action === 'back') return { ...s, detail: false };
  if (action === 'today') return { ...data.initial, detail: s.detail };
  const range = s.range + (action === 'next' ? 1 : -1);
  const old = data.periods[s.range],
    next = data.periods[range];
  if (!old || !next) return s;
  const offset = Number.isFinite(s.day) ? Math.max(s.day - old.start, 0) : 0;
  return { ...s, range, row: 0, day: Math.min(next.start + offset, next.end) };
}

function rangeTitle({ start, end }: DateRange) {
  const same = month.format(start) === month.format(end);
  return shortDate(start) + ' – ' + (same ? new Date(end).getUTCDate() : shortDate(end));
}

function listPane(data: Data, s: Selection, design: boolean) {
  const { list, dates, rail, periods, byDate } = data;
  const week = element('section', 'sc-week', '', list);
  const period = periods[s.range];
  week.ariaLabel = String(list?.label ?? 'List');
  for (const n of list?.children ?? []) {
    if (n.type === 'pane-nav') {
      const nav = element('div', 'sc-heading', '', n);
      if (n.initials) nav.append(element('span', 'sc-avatar', n.initials));
      nav.append(element('b', '', n.label));
      if (n.home) nav.append(control('today', String(n.home)));
      week.append(nav);
    }
    if (n.type === 'range-nav') {
      if (!period) {
        if (design) week.append(element('div', 'pg-guide', 'Choose a range and both date fields', n));
        continue;
      }
      const bar = element('div', 'sc-range', '', n);
      bar.ariaLabel = n.label;
      bar.append(
        element('h3', '', rangeTitle(period)),
        element('span', '', new Date(period.start).getUTCFullYear()),
      );
      for (const [delta, action, word] of [
        [-1, 'prev', 'Previous'],
        [1, 'next', 'Next'],
      ] as const) {
        const b = control(action, word + ' ' + n.label.toLowerCase().replace(/s$/, ''), action);
        b.disabled = !periods[s.range + delta];
        bar.append(b);
      }
      week.append(bar);
    }
    if (n.type !== 'date-list') continue;
    const title = pick(n, 'entry-title'),
      sub = pick(n, 'entry-subtitle'),
      badge = pick(n, 'entry-badge'),
      amount = pick(n, 'entry-value');
    if (!period || dates?.rail !== rail?.id || !title?.column || !data.root.date) {
      if (design) week.append(element('div', 'pg-guide', 'Bind the dates, range and entry title', n));
      continue;
    }
    const grid = element('div', 'sc-list', '', n);
    grid.ariaLabel = n.label;
    for (let d = period.start; d <= period.end; d += dayMs) {
      for (const [index, row] of (byDate.get(d) ?? [undefined]).entries()) {
        const job = row ? entryTitle(row, title) : String(n.empty);
        const span = sub ? (row ? subtitle(sub, row) : String(n.emptySub)) : '';
        const b = element('button');
        b.type = 'button';
        b.dataset.date = new Date(d).toISOString().slice(0, 10);
        b.dataset.day = String(new Date(d).getUTCDate());
        b.ariaPressed = String(s.day === d && s.row === index);
        b.dataset.row = String(index);
        b.ariaLabel = [weekday.format(d), shortDate(d), job, span].filter(Boolean).join(', ');
        const stamp = element('span', 'sc-stamp', weekday.format(d).slice(0, 3));
        stamp.append(element('b', '', new Date(d).getUTCDate()));
        const desc = element('span', 'sc-job'),
          heading = element('strong', '', job, title);
        const tag = val(row, badge?.column);
        if (badge && tag) {
          const marker = element('small', '', tag, badge);
          marker.dataset.tone = String(tag === badge.match ? badge.matchTone : badge.tone);
          heading.append(marker);
        }
        desc.append(heading);
        if (sub) desc.append(element('span', '', span, sub));
        b.append(stamp, desc);
        if (amount) b.append(element('b', '', row ? value(amount, row) : '', amount));
        b.append(glyph('next'));
        grid.append(b);
      }
    }
    grid.style.gridTemplateRows = 'repeat(' + grid.childElementCount + ',minmax(min-content,1fr))';
    week.append(grid);
  }
  if (design && !week.children.length)
    week.append(
      element(
        'div',
        'pg-guide',
        list ? 'Add navigation or a date list' : 'Add a list pane',
        list ?? data.root,
      ),
    );
  return week;
}

function steps(node: Layer, row: Row | undefined, day: number, home: number) {
  const start = num(row, node.start),
    end = num(row, node.end);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return;
  const list = element('ol', 'sc-timeline', '', node);
  list.ariaLabel = node.label;
  for (const step of node.children ?? []) {
    if (
      (step.when === 'current' && day !== home) ||
      (step.when === 'duration' && end - start < Number(step.threshold)) ||
      (step.when === 'end' && end < Number(step.threshold))
    )
      continue;
    const progress = day < home ? 'past' : day === home ? step.progress : 'next';
    const li = element('li', progress === 'past' ? 'sc-past' : '', '', step);
    if (progress === 'current') li.dataset.current = '';
    const dot = element('i');
    dot.append(glyph('check'));
    const label = element('strong', '', step.label);
    if (step.note) label.append(' ', element('span', '', step.note));
    const clock = num(row, step.column);
    li.append(dot, label, element('span', '', Number.isFinite(clock) ? hour(clock) : step.status));
    list.append(li);
  }
  return list;
}

function panel(n: Layer, row: Row | undefined, day: number, home: number) {
  const card = element('div', n.size === 'fill' ? 'sc-shift' : 'sc-labor', '', n);
  const title = pick(n, 'entry-title'),
    amount = pick(n, 'entry-value');
  for (const child of n.children ?? []) {
    if (child === title || child === amount) {
      if (child !== (title ?? amount)) continue;
      const line = element('div', 'sc-route');
      if (title) line.append(element('strong', '', row ? entryTitle(row, title) : n.empty, title));
      const text = amount && row ? value(amount, row) : '';
      if (text) line.append(element('b', '', [text, n.unit].filter(Boolean).join(' '), amount));
      card.append(line);
    }
    if (child.type === 'entry-subtitle')
      card.append(element('p', '', row ? subtitle(child, row) : n.emptySub, child));
    if (child.type === 'panel-title') card.append(element('strong', '', child.label, child));
    if (child.type === 'fact') {
      const line = element('div', '', '', child);
      if (child.art !== 'none') line.append(glyph(child.art));
      line.append(child.label, element('b', '', child.column ? val(row, child.column) : child.value));
      card.append(line);
    }
    if (child.type === 'event-list') {
      const ol = steps(child, row, day, home);
      if (ol) card.append(ol);
    }
    if (child.type === 'empty-state' && (!child.unless || !val(row, child.unless))) {
      const message = element('div', 'sc-free', '', child);
      message.append(glyph('calendar'), String(row ? child.message : child.label));
      card.append(message);
    }
  }
  return card;
}

function detailPane(data: Data, s: Selection, cover: boolean, design: boolean) {
  const { detail, byDate, home } = data;
  const row = byDate.get(s.day)?.[s.row];
  const side = element('section', 'sc-detail', '', detail);
  side.ariaLabel = detail?.label ?? 'Detail';
  if (cover && detail) {
    const back = control('back', String(detail.back), 'prev');
    back.append(String(detail.back));
    side.append(back);
  }
  for (const n of detail?.children ?? []) {
    if (n.type === 'panel' && n.requires && !val(row, n.requires)) continue;
    if (n.type === 'pane-title') {
      const head = element('div', 'sc-date', '', n);
      head.append(
        element('h3', '', Number.isFinite(s.day) ? weekday.format(s.day) + ', ' + shortDate(s.day) : n.label),
      );
      const tag = s.day === home && n.current ? n.current : n.badge;
      if (tag && (!n.requires || val(row, n.requires))) head.append(element('small', '', tag));
      side.append(head);
    }
    if (n.type === 'panel') side.append(panel(n, row, s.day, home));
  }
  if (design && !detail?.children?.length)
    side.append(
      element('div', 'pg-guide', detail ? 'Add a heading or card' : 'Add a detail pane', detail ?? data.root),
    );
  return side;
}
export function paintSplit(host: HTMLElement, data: Data, s: Selection, cover: boolean, selected: string) {
  // Mask events only while painting. The selected date and row still belong
  // to the underlying week, including when comparing a day with two shifts.
  if (data.root.scenario === 'empty') {
    data = { ...data, byDate: new Map() };
    s = { ...s, row: 0 };
  }
  const body = element('div', 'sc-layout');
  const design = !!selected;
  if (!cover || !s.detail) body.append(listPane(data, s, design));
  if (!cover || s.detail) body.append(detailPane(data, s, cover, design));
  if (design) {
    for (const el of body.querySelectorAll<HTMLElement>('[data-layer]'))
      if (el.dataset.layer === selected) el.dataset.chosen = '';
  }
  host.innerHTML = status;
  host.append(body, element('i', 'sc-home'));
}
