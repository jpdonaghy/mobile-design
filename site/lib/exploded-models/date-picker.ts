import { none, v, type Model, type Rect, type Solo } from '../exploded-types';

/** The date picker's sheet, open on one month with the next one starting under it: the spec's
    numbers at the comfortable density. October 2026 starts on a Thursday; weeks start on Sunday.
    There is a day cell, a shape and a number for every day: one day's come apart (the 2nd, where
    a range starts) and the others stay on the sheet. */
const datePicker: Model = {
  id: 'date-picker',
  name: 'Date picker',
  names: [
    { id: 'handle', label: 'Handle', side: 'end' },
    { id: 'number', label: 'Number', side: 'end' },
    { id: 'clear', label: 'Clear', side: 'end' },
    { id: 'shape', label: 'Shape', side: 'end' },
    { id: 'range-band', label: 'Range band', side: 'end' },
    { id: 'detail', label: 'Detail', side: 'end' },
    { id: 'fact-row', label: 'Fact row', side: 'end' },
    { id: 'primary', label: 'Commit button', side: 'end' },
    { id: 'head', label: 'Head' },
    { id: 'weekday-band', label: 'Weekday band' },
    { id: 'month-heading', label: 'Month heading' },
    { id: 'day-cell', label: 'Day cell' },
    { id: 'surface', label: 'Sheet surface' },
    { id: 'divider', label: 'Divider' },
    { id: 'status-line', label: 'Voice line' },
    { id: 'footer', label: 'Footer' },
  ],
  gap: 44,
  states: [
    { id: 'range', label: 'Range' },
    { id: 'single', label: 'One day' },
    { id: 'multi', label: 'Several days' },
    { id: 'empty', label: 'Empty' },
  ],
  build(env, state) {
    const W = 360;
    const pad = 20;
    const col = (W - 2 * pad) / 7;
    const cellH = 52;
    const shape = 38;
    const rows = 5;
    const lead = 4;
    const days = 31;
    // Top to bottom.
    const handle = { x: (W - 32) / 2, y: 8, w: 32, h: 4 };
    const headY = 12;
    const titleY = headY + 12;
    const statusY = titleY + 28 + 4;
    const headH = 12 + 28 + 4 + 20 + 12;
    const bandY = headY + headH;
    const dowY = bandY + 12;
    const bandH = 12 + 16 + 12;
    const h1Y = bandY + bandH + 12;
    const gridY = h1Y + 24 + 8;
    const dividerY = gridY + rows * cellH + 16;
    const h2Y = dividerY + 1 + 20;
    const footY = h2Y + 24 + 12;
    const voiceY = footY + 1 + 12;
    const factY = voiceY + 20 + 8;
    const btnY = factY + 24 + 8;
    const H = btnY + 48 + 24;
    const md = env.radius('md');

    // The month: today, a week that is closed, the days past the last one open, and what is picked.
    const today = 1;
    /** The day whose pieces come apart. */
    const one = 2;
    const closed = (d: number) => d >= 12 && d <= 16;
    const dead = (d: number) => d >= 24;
    const range = state === 'range' ? { from: 2, to: 7 } : null;
    const picked = new Set(state === 'range' ? [2, 7] : state === 'single' ? [2] : state === 'multi' ? [2, 8, 20] : []);
    const spans = (d: number) => range !== null && d > range.from && d < range.to;
    const rowOf = (d: number) => Math.floor((d + lead - 1) / 7);
    const cell = (d: number): Rect => ({ x: pad + ((d + lead - 1) % 7) * col, y: gridY + rowOf(d) * cellH, w: col, h: cellH });
    const disc = (d: number): Rect => ({ x: cell(d).x + (col - shape) / 2, y: cell(d).y + (cellH - shape) / 2, w: shape, h: shape });
    const figure = (d: number): Rect => ({ ...disc(d), y: disc(d).y + 7, h: 24 });
    const each = Array.from({ length: days }, (_, i) => i + 1);
    const others = each.filter((d) => d !== one);

    const copy = {
      range: { status: 'Fri, Oct 2 to Wed, Oct 7', commit: 'Oct 2 \u2013 Oct 7', fact: '4' },
      single: { status: 'Fri, Oct 2', commit: 'Oct 2', fact: '1' },
      multi: { status: '3 days', commit: '3 days', fact: '3' },
      empty: { status: 'Choose a start date', commit: 'Use dates', fact: '0' },
    }[state as 'range' | 'single' | 'multi' | 'empty'] ?? { status: '', commit: '', fact: '' };
    const title = 'Time off';
    const voice = 'Open through Oct 23.';
    const term = 'Work days';
    const months = ['October 2026', 'November 2026'];
    const titleW = env.text(title, 24, 700);
    const statusW = env.text(copy.status, 14, 400);
    const clearW = env.text('Clear', 16, 500);
    const clearX = W - pad - clearW;
    const monthW = months.map((month) => env.text(month, 20, 500));
    const voiceW = env.text(voice, 14, 400);
    const termW = env.text(term, 14, 500);
    const factW = env.text(copy.fact, 16, 500);

    // The band runs behind a range, a week at a time, from the middle of one end to the middle of
    // the other. With no range there is none: its place is where a range from the 2nd would run.
    const shown = range ?? { from: 2, to: 7 };
    const bandOf = (d: number): Rect => {
      const at = cell(d);
      const x1 = d === shown.from ? at.x + col / 2 : at.x;
      const x2 = d === shown.to ? at.x + col / 2 : at.x + col;
      return { x: x1, y: at.y + (cellH - shape) / 2, w: x2 - x1, h: shape };
    };
    const runs: Rect[] = [];
    for (let row = 0; row < rows; row++) {
      const inRow = others.filter((d) => rowOf(d) === row && d >= shown.from && d <= shown.to).map(bandOf);
      if (!inRow.length) continue;
      const x = Math.min(...inRow.map((item) => item.x));
      runs.push({ x, y: inRow[0]!.y, w: Math.max(...inRow.map((item) => item.x + item.w)) - x, h: shape });
    }
    const box = (list: Rect[]): Rect => {
      const x = Math.min(...list.map((item) => item.x));
      const y = Math.min(...list.map((item) => item.y));
      return { x, y, w: Math.max(...list.map((item) => item.x + item.w)) - x, h: Math.max(...list.map((item) => item.y + item.h)) - y };
    };

    const whole: Rect = { x: 0, y: 0, w: W, h: H };
    // How far forward each piece stands. The parts of the sheet lie side by side on it, so they
    // come apart as steps: each one further back stands a step higher, and none passes over another.
    // One day's own pieces rise from the days a step each: a piece on a step stands clear of
    // whatever else is on that step, so the day's pieces never pass in front of the head.
    // The weekday band stands two steps over the month heading, level with the day's number, which
    // would otherwise come up right under its letters.
    const at = { surface: 0, footer: 0.35, commit: 1, detail: 1.5, fact: 2, voice: 3, divider: 4, days: 5, month: 6, weekdays: 8, head: 9, handle: 10 };
    const on = at.days;
    const base = { side: 'start' as const, r: 0, level: on };
    const end = { side: 'end' as const, r: 0, level: on };
    const text = (value: string, size: number, line: number, weight: number, color: string): Solo => ({ kind: 'text', text: value, size, line, weight, color });
    const filled: Solo = { kind: 'box', fill: v('selection-indicator') };
    const shapeOf = (d: number): Solo => (picked.has(d) ? filled : d === today ? { kind: 'box', ring: { w: 1, color: v('ink-primary') } } : none);
    const numberOf = (d: number): Solo => ({
      kind: 'text',
      text: String(d),
      size: 16,
      line: 24,
      weight: 500,
      align: 'center',
      tabular: true,
      strike: closed(d),
      color: v(picked.has(d) ? 'selection-on-indicator' : spans(d) ? 'selection-on-range' : dead(d) ? 'ink-quaternary' : closed(d) ? 'ink-tertiary' : 'ink-primary'),
    });
    const band: Solo = range ? { kind: 'box', fill: v('selection-range') } : none;
    const c1 = cell(one);
    const d1 = disc(one);
    const b1 = bandOf(one);
    const c4 = cell(4);
    /** The line the one day's pieces come apart along: up through the middle of its cell. */
    const seat = { x: c1.x + col / 2, y: c1.y + cellH / 2 };
    /** One day and a little of its neighbours: what the plate frames for a day's own pieces. */
    const oneDay: Rect = { x: c1.x - 26, y: c1.y - 24, w: col + 52, h: cellH + 48 };

    return [
      {
        ...base,
        id: 'surface',
        label: 'Sheet surface',
        level: 0,
        ...whole,
        r: env.radius('lg'),
        corners: 'top',
        ground: true,
        paint: { kind: 'box', fill: v('surfaces-surface') },
        context: ['handle', 'head', 'clear', 'weekday-band'],
        frame: { x: -14, y: -14, w: W + 28, h: 150 },
        dims: [
          { kind: 'h', id: 'surface.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'r', id: 'surface.corner', label: 'Top corners', token: 'radius.lg', x: 0, y: 0, r: env.radius('lg') },
        ],
      },
      {
        ...end,
        id: 'handle',
        level: at.handle,
        label: 'Handle',
        ...handle,
        r: 2,
        paint: { kind: 'box', fill: v('hairlines-line-strong') },
        context: ['surface'],
        frame: { x: handle.x - 26, y: -6, w: handle.w + 52, h: 36 },
        dims: [
          { kind: 'h', id: 'handle.width', label: 'Width', x1: handle.x, x2: handle.x + handle.w, ya: handle.y + handle.h, yb: handle.y + handle.h, edge: handle.y + handle.h, side: 'below' },
          { kind: 'v', id: 'handle.height', label: 'Height', token: 's1', y1: handle.y, y2: handle.y + handle.h, xa: handle.x + handle.w, xb: handle.x + handle.w, edge: handle.x + handle.w, side: 'end' },
          { kind: 'v', id: 'handle.gap', label: 'Top gap', token: 's2', y1: 0, y2: handle.y, xa: handle.x, xb: handle.x, edge: handle.x, side: 'start' },
        ],
      },
      {
        ...base,
        id: 'head',
        level: at.head,
        label: 'Head',
        x: 0,
        y: headY,
        w: W,
        h: headH,
        paint: {
          kind: 'group',
          bits: [
            { x: pad, y: titleY, w: titleW, h: 28, r: 0, paint: text(title, 24, 28, 700, v('ink-primary')) },
            { x: pad, y: statusY, w: statusW, h: 20, r: 0, paint: text(copy.status, 14, 20, 400, v('ink-secondary')) },
          ],
        },
        context: ['surface', 'handle', 'clear'],
        frame: { x: -10, y: headY - 12, w: W + 20, h: headH + 24 },
        dims: [
          { kind: 'v', id: 'head.height', label: 'Height', y1: headY, y2: headY + headH, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'head.pad', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: headY + headH, yb: statusY + 20, edge: headY + headH, side: 'below' },
          { kind: 'v', id: 'head.padTop', label: 'Top padding', token: 's3', y1: headY, y2: titleY, xa: W, xb: W - pad, edge: W, side: 'end' },
          { kind: 'v', id: 'head.gap', label: 'Title to status', token: 's1', y1: titleY + 28, y2: statusY, xa: pad + titleW, xb: pad + statusW, edge: pad + Math.max(titleW, statusW), side: 'end' },
        ],
      },
      {
        ...end,
        id: 'clear',
        level: at.head,
        label: 'Clear',
        x: clearX,
        y: titleY,
        w: clearW,
        h: 24,
        paint: state === 'empty' ? none : text('Clear', 16, 24, 500, v('ink-primary')),
        context: ['surface', 'head'],
        frame: { x: clearX - 46, y: headY - 6, w: clearW + 46 + pad + 14, h: 56 },
        dims: [
          { kind: 'v', id: 'clear.line', label: 'Line height', token: 'label 16/24', y1: titleY, y2: titleY + 24, xa: clearX, xb: clearX, edge: clearX, side: 'start' },
          { kind: 'h', id: 'clear.inset', label: 'End inset', token: 'padScreen', x1: clearX + clearW, x2: W, ya: titleY + 24, yb: titleY + 24, edge: titleY + 24, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'weekday-band',
        level: at.weekdays,
        label: 'Weekday band',
        x: 0,
        y: bandY,
        w: W,
        h: bandH,
        paint: {
          kind: 'group',
          bits: ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, k) => ({
            x: pad + k * col,
            y: dowY,
            w: col,
            h: 16,
            r: 0,
            paint: { kind: 'text', text: day, size: 12, line: 16, weight: 400, color: v('ink-secondary'), align: 'center' } as Solo,
          })),
        },
        context: ['surface'],
        frame: { x: -10, y: bandY - 14, w: W + 20, h: bandH + 28 },
        dims: [
          { kind: 'h', id: 'weekday-band.column', label: 'Column', token: 'a seventh', x1: pad, x2: pad + col, ya: dowY, yb: dowY, edge: bandY, side: 'above' },
          { kind: 'v', id: 'weekday-band.padTop', label: 'Top padding', token: 's3', y1: bandY, y2: dowY, xa: 0, xb: pad, edge: 0, side: 'start' },
          { kind: 'v', id: 'weekday-band.below', label: 'Below the labels', token: 's3', y1: dowY + 16, y2: bandY + bandH, xa: W - pad, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        ...base,
        id: 'month-heading',
        level: at.month,
        label: 'Month heading',
        x: pad,
        y: h1Y,
        w: monthW[0]!,
        h: 24,
        paint: { kind: 'group', each: true, bits: [{ x: pad, y: h1Y, w: monthW[0]!, h: 24, r: 0, paint: text(months[0]!, 20, 24, 500, v('ink-primary')) }] },
        rest: { level: at.voice, bits: [{ x: pad, y: h2Y, w: monthW[1]!, h: 24, r: 0, paint: text(months[1]!, 20, 24, 500, v('ink-primary')) }] },
        context: ['surface', 'day-cell', 'number'],
        frame: { x: -10, y: h1Y - 18, w: monthW[0]! + pad + 70, h: 24 + 8 + cellH + 26 },
        dims: [
          { kind: 'v', id: 'month-heading.line', label: 'Line height', token: 'title 20/24', y1: h1Y, y2: h1Y + 24, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'month-heading.gap', label: 'To the days', token: 's2', y1: h1Y + 24, y2: gridY, xa: pad + monthW[0]!, xb: pad + monthW[0]!, edge: pad + monthW[0]!, side: 'end' },
          { kind: 'h', id: 'month-heading.inset', label: 'Inset', token: 'padScreen', x1: 0, x2: pad, ya: h1Y, yb: h1Y, edge: h1Y, side: 'above' },
        ],
      },
      {
        ...base,
        id: 'divider',
        level: at.divider,
        label: 'Divider',
        x: pad,
        y: dividerY,
        w: W - 2 * pad,
        h: 1,
        paint: { kind: 'box', fill: v('hairlines-line') },
        context: ['surface', 'month-heading', 'day-cell', 'number'],
        frame: { x: -10, y: dividerY - 34, w: 190, h: 34 + 1 + 20 + 24 + 14 },
        dims: [
          { kind: 'v', id: 'divider.before', label: 'Above', token: 's4', y1: dividerY - 16, y2: dividerY, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'divider.after', label: 'Below', token: 's5', y1: dividerY + 1, y2: h2Y, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'divider.line', label: 'Line', y1: dividerY, y2: dividerY + 1, xa: 150, xb: 150, edge: 150, side: 'end' },
          { kind: 'h', id: 'divider.inset', label: 'Inset', token: 'padScreen', x1: 0, x2: pad, ya: dividerY, yb: dividerY, edge: h2Y + 24, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'day-cell',
        label: 'Day cell',
        ...box(each.map(cell)),
        anchor: { x: c4.x, y: c4.y },
        paint: { kind: 'group', each: true, bits: each.map((d) => ({ ...cell(d), r: 0, paint: none })) },
        context: ['surface', 'range-band', 'shape', 'number'],
        frame: { x: c1.x - 34, y: c1.y - 26, w: 2 * col + 60, h: cellH + 52 },
        dims: [
          { kind: 'h', id: 'day-cell.width', label: 'Width', token: 'a seventh', x1: c1.x, x2: c1.x + col, ya: c1.y, yb: c1.y, edge: c1.y, side: 'above' },
          { kind: 'v', id: 'day-cell.height', label: 'Height', token: 'tap target + s1', y1: c1.y, y2: c1.y + cellH, xa: c1.x, xb: c1.x, edge: c1.x, side: 'start' },
        ],
      },
      {
        ...end,
        id: 'range-band',
        label: 'Range band',
        level: on + 1,
        ...b1,
        paint: { kind: 'group', each: true, bits: [{ ...b1, r: 0, paint: band }] },
        rest: { level: on, bits: range ? runs.map((run) => ({ ...run, r: 0, paint: band })) : [] },
        seat,
        context: ['surface', 'day-cell', 'shape', 'number'],
        frame: { x: c1.x - 22, y: c1.y - 26, w: 2 * col + 22 + pad + 44, h: 2 * cellH + 40 },
        dims: [
          { kind: 'h', id: 'range-band.half', label: 'From the middle', token: 'half a cell', x1: b1.x, x2: b1.x + b1.w, ya: b1.y, yb: b1.y, edge: c1.y, side: 'above' },
          { kind: 'v', id: 'range-band.height', label: 'Height', y1: b1.y, y2: b1.y + shape, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
          { kind: 'v', id: 'range-band.air', label: 'Between weeks', y1: b1.y + shape, y2: b1.y + cellH, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
        ],
      },
      {
        ...end,
        id: 'shape',
        label: 'Shape',
        level: on + 2,
        ...d1,
        r: shape / 2,
        paint: { kind: 'group', each: true, bits: [{ ...d1, r: shape / 2, paint: shapeOf(one) }] },
        rest: { level: on, bits: others.filter((d) => shapeOf(d).kind !== 'none').map((d) => ({ ...disc(d), r: shape / 2, paint: shapeOf(d) })) },
        seat,
        context: ['day-cell', 'range-band', 'number'],
        frame: oneDay,
        dims: [
          { kind: 'h', id: 'shape.size', label: 'Size', x1: d1.x, x2: d1.x + shape, ya: d1.y, yb: d1.y, edge: c1.y, side: 'above' },
          { kind: 'v', id: 'shape.inset', label: 'From the cell', y1: c1.y, y2: d1.y, xa: c1.x, xb: d1.x, edge: c1.x, side: 'start' },
          { kind: 'r', id: 'shape.corner', label: 'Corner', token: 'radius.pill', x: d1.x, y: d1.y, r: shape / 2 },
        ],
      },
      {
        ...end,
        id: 'number',
        label: 'Number',
        level: on + 3,
        ...figure(one),
        paint: { kind: 'group', each: true, bits: [{ ...figure(one), r: 0, paint: numberOf(one) }] },
        rest: { level: on, bits: others.map((d) => ({ ...figure(d), r: 0, paint: numberOf(d) })) },
        seat,
        context: ['day-cell', 'range-band', 'shape'],
        frame: oneDay,
        dims: [
          { kind: 'v', id: 'number.line', label: 'Line height', token: 'label 16/24', y1: d1.y + 7, y2: d1.y + 31, xa: d1.x + shape, xb: d1.x + shape, edge: c1.x + col, side: 'end' },
          { kind: 'h', id: 'number.box', label: 'Centred in', x1: d1.x, x2: d1.x + shape, ya: d1.y + shape, yb: d1.y + shape, edge: c1.y + cellH, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'footer',
        level: at.footer,
        label: 'Footer',
        x: 0,
        y: footY,
        w: W,
        h: H - footY,
        paint: { kind: 'group', bits: [{ x: 0, y: footY, w: W, h: 1, r: 0, paint: { kind: 'box', fill: v('hairlines-line') } }] },
        context: ['surface', 'status-line', 'detail', 'primary'],
        frame: { x: -10, y: footY - 12, w: W + 20, h: H - footY + 24 },
        dims: [
          { kind: 'v', id: 'footer.padTop', label: 'Top padding', token: 's3', y1: footY + 1, y2: voiceY, xa: 0, xb: pad, edge: 0, side: 'start' },
          { kind: 'v', id: 'footer.padBottom', label: 'Bottom padding', token: 's6', y1: btnY + 48, y2: H, xa: W - pad, xb: W, edge: W, side: 'end' },
          { kind: 'h', id: 'footer.pad', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: H, yb: btnY + 48, edge: H, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'status-line',
        level: at.voice,
        label: 'Voice line',
        x: pad,
        y: voiceY,
        w: voiceW,
        h: 20,
        paint: text(voice, 14, 20, 400, v('ink-secondary')),
        context: ['surface', 'detail'],
        frame: { x: -10, y: voiceY - 26, w: W + 20, h: 20 + 8 + 24 + 40 },
        dims: [
          { kind: 'v', id: 'status-line.line', label: 'Line height', token: 'bodySmall 14/20', y1: voiceY, y2: voiceY + 20, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'status-line.gap', label: 'To the next', token: 's2', y1: voiceY + 20, y2: factY, xa: pad + voiceW, xb: W - pad, edge: W - pad, side: 'end' },
        ],
      },
      {
        ...end,
        id: 'detail',
        level: at.detail,
        label: 'Detail',
        x: pad,
        y: factY,
        w: W - 2 * pad,
        h: 24,
        paint: none,
        context: ['surface', 'status-line', 'fact-row', 'primary'],
        frame: { x: -10, y: factY - 34, w: W + 20, h: 24 + 68 },
        dims: [
          { kind: 'v', id: 'detail.gap', label: 'To the button', token: 's2', y1: factY + 24, y2: btnY, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
        ],
      },
      {
        ...end,
        id: 'fact-row',
        level: at.fact,
        label: 'Fact row',
        x: pad,
        y: factY,
        w: W - 2 * pad,
        h: 24,
        paint: {
          kind: 'group',
          bits: [
            { x: pad, y: factY + 2, w: termW, h: 20, r: 0, paint: text(term, 14, 20, 500, v('ink-secondary')) },
            { x: W - pad - factW, y: factY, w: factW, h: 24, r: 0, paint: { kind: 'text', text: copy.fact, size: 16, line: 24, weight: 500, color: v('ink-primary'), tabular: true } },
          ],
        },
        context: ['surface', 'status-line', 'detail', 'primary'],
        frame: { x: -10, y: factY - 34, w: W + 20, h: 24 + 68 },
        dims: [
          { kind: 'h', id: 'fact-row.width', label: 'Width', x1: pad, x2: W - pad, ya: factY, yb: factY, edge: factY, side: 'above' },
        ],
      },
      {
        ...end,
        id: 'primary',
        level: at.commit,
        label: 'Commit button',
        x: pad,
        y: btnY,
        w: W - 2 * pad,
        h: 48,
        r: md,
        paint: {
          kind: 'group',
          bits: [
            { x: pad, y: btnY, w: W - 2 * pad, h: 48, r: md, paint: { kind: 'box', fill: v('brand-primary') } },
            { x: pad, y: btnY + 12, w: W - 2 * pad, h: 24, r: 0, paint: { kind: 'text', text: copy.commit, size: 16, line: 24, weight: 500, color: v('brand-ink'), align: 'center' } },
          ],
        },
        context: ['surface'],
        frame: { x: -10, y: btnY - 34, w: W + 20, h: 48 + 34 + 26 },
        dims: [
          { kind: 'h', id: 'primary.width', label: 'Width', token: 'full', x1: pad, x2: W - pad, ya: btnY, yb: btnY, edge: btnY, side: 'above' },
          { kind: 'v', id: 'primary.height', label: 'Height', token: 'controlH', y1: btnY, y2: btnY + 48, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'r', id: 'primary.corner', label: 'Corner', token: 'radius.md', x: pad, y: btnY, r: md },
        ],
      },
    ];
  },
};

export default datePicker;
