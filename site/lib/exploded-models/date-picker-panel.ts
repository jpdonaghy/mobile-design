import { none, v, type Bit, type Model, type Piece, type Rect, type Solo } from '../exploded-types';

/** The idle policy line, and the refusal that takes its place for a while. */
const IDLE = 'Requires 7 days notice. Open through Nov 30.';
const REFUSAL = 'Oct 27 · Blackout · Inventory week';

/** The date picker panel as the specimen's time-off form has it, at a phone's width: the weekday
    band, October and November 2026, and the notes under them. October starts on a Thursday and
    weeks start on Sunday. Days before the 8th are out of the window, the 1st is today, the 26th
    to the 30th are blocked. The states are the same panel used: the 12th to the 16th chosen; the
    12th tapped again, which leaves the 16th as a lone start; a tap on a blocked day refused; and
    nothing chosen, where the fact goes.
    There is a day cell, a circle and a number for every day: one day's come apart (the 16th,
    where the range ends) and the others stay on the months. */
const datePickerPanel: Model = {
  id: 'date-picker-panel',
  name: 'Date picker panel',
  names: [
    { id: 'number', label: 'Number', side: 'end' },
    { id: 'shape', label: 'Circle', side: 'end' },
    { id: 'day-cell', label: 'Day', side: 'end' },
    { id: 'range-band', label: 'Band', side: 'end' },
    { id: 'divider', label: 'Divider', side: 'end' },
    { id: 'fact-row', label: 'Fact', side: 'end' },
    { id: 'weekday-band', label: 'Weekdays' },
    { id: 'month-heading', label: 'Month name' },
    { id: 'month-block', label: 'Month' },
    { id: 'voice-line', label: 'Note' },
    { id: 'tail', label: 'Notes' },
  ],
  gap: 34,
  shade: 0.35,
  states: [
    { id: 'range', label: 'Range' },
    { id: 'start', label: 'Start only' },
    { id: 'refused', label: 'Refused' },
    { id: 'empty', label: 'Empty' },
  ],
  build(env, state) {
    const W = 390;
    const pad = 20;
    const col = (W - 2 * pad) / 7;
    const cellH = 52;
    const shape = 38;
    const ink = v('ink-primary');
    const quiet = v('ink-secondary');

    // Top to bottom: the weekday band (s2 above, s3 below), then each month: after the first a
    // divider and s5, the heading, s2, its weeks, s4. Then the notes: s2, the note, s2, the fact.
    const dowY = 8;
    const monthsTop = dowY + 16 + 12;
    const spec = [
      { name: 'October 2026', lead: 4, days: 31 },
      { name: 'November 2026', lead: 0, days: 30 },
    ];
    let at = monthsTop;
    const months = spec.map((m, i) => {
      const top = at;
      const headY = top + (i > 0 ? 1 + 20 : 0);
      const gridY = headY + 24 + 8;
      const rows = Math.ceil((m.lead + m.days) / 7);
      const end = gridY + rows * cellH + 16;
      at = end;
      return { ...m, top, headY, gridY, rows, end, headW: env.text(m.name, 20, 500) };
    });
    const [oct, nov] = months as [(typeof months)[number], (typeof months)[number]];
    const dividerY = nov.top;
    const tailY = nov.end;
    const voiceY = tailY + 8;
    const factY = voiceY + 20 + 8;

    // What is chosen, what the notes say.
    const range = state === 'range' || state === 'refused' ? { from: 12, to: 16 } : null;
    const picked = new Set(range ? [range.from, range.to] : state === 'start' ? [16] : []);
    const voice = state === 'refused' ? REFUSAL : IDLE;
    const fact =
      state === 'empty' ? null : range ? { term: 'Balance after', value: '−1 day', negative: true } : { term: 'Balance after', value: '3 days', negative: false };
    const tailH = 8 + 20 + (fact ? 8 + 24 : 0);
    const voiceW = env.text(voice, 14, 400);

    // The days. Only October has days out of the window, blocked days, today and a selection.
    type Day = { m: 0 | 1; d: number };
    const all: Day[] = [
      ...Array.from({ length: oct.days }, (_, i) => ({ m: 0 as const, d: i + 1 })),
      ...Array.from({ length: nov.days }, (_, i) => ({ m: 1 as const, d: i + 1 })),
    ];
    /** The day whose pieces come apart. */
    const one: Day = { m: 0, d: 16 };
    const isOne = (day: Day) => day.m === one.m && day.d === one.d;
    const others = all.filter((day) => !isOne(day));
    const dead = (day: Day) => day.m === 0 && day.d < 8;
    const barred = (day: Day) => day.m === 0 && day.d >= 26 && day.d <= 30;
    const today = (day: Day) => day.m === 0 && day.d === 1;
    const chosen = (day: Day) => day.m === 0 && picked.has(day.d);
    const spans = (day: Day) => day.m === 0 && range !== null && day.d > range.from && day.d < range.to;
    const cell = (day: Day): Rect => {
      const m = months[day.m]!;
      const k = day.d + m.lead - 1;
      return { x: pad + (k % 7) * col, y: m.gridY + Math.floor(k / 7) * cellH, w: col, h: cellH };
    };
    const disc = (day: Day): Rect => ({ x: cell(day).x + (col - shape) / 2, y: cell(day).y + (cellH - shape) / 2, w: shape, h: shape });
    const figure = (day: Day): Rect => ({ ...disc(day), y: disc(day).y + 7, h: 24 });
    const shapeOf = (day: Day): Solo =>
      chosen(day) ? { kind: 'box', fill: v('selection-indicator') } : today(day) ? { kind: 'box', ring: { w: 1, color: ink } } : none;
    const numberOf = (day: Day): Solo => ({
      kind: 'text',
      text: String(day.d),
      size: 16,
      line: 24,
      weight: 500,
      align: 'center',
      tabular: true,
      strike: barred(day),
      color: v(chosen(day) ? 'selection-on-indicator' : spans(day) ? 'selection-on-range' : dead(day) ? 'ink-quaternary' : barred(day) ? 'ink-tertiary' : 'ink-primary'),
    });

    // The band runs from the middle of the 12th to the middle of the 16th, one week. The 16th's
    // half comes apart with its day; the rest of the run stays.
    const c1 = cell(one);
    const d1 = disc(one);
    const f1 = figure(one);
    const half: Rect = { x: c1.x, y: d1.y, w: col / 2, h: shape };
    const run: Rect = { x: c1.x - 3 * col - col / 2, y: d1.y, w: 3 * col + col / 2, h: shape };
    const band: Solo = range ? { kind: 'box', fill: v('selection-range') } : none;

    // How far forward each piece stands. The notes stand lowest. Over them stands November's
    // block, where its top edge falls on the top of its first week rather than under its heading.
    // On one plane lie every other day of both months, November's heading and the band's run.
    // Both months' days share that plane, so the divider has only the 37 px strip between the
    // months: a level 0.4 off the days moves it 20 px, onto October's last week or onto
    // November's heading. So it stands level with October's block, beside it, a little under the
    // days: it lies on the line where the two blocks meet, clear of the week above and of the
    // heading below. October's heading and then the weekday band, the top of the panel, stand
    // over the days. The 16th's own pieces rise from the days in the spec's order, band, cell,
    // circle, number, clear of October's block, of the weekday band's last letter and of one
    // another.
    const days = 2.4;
    const lv = {
      tail: 0,
      fact: 0.6,
      voice: 1.0,
      novBlock: 1.32,
      octBlock: 2.25,
      divider: 2.25,
      heading: 3.4,
      weekdays: 4.2,
      band: 6.6,
      cell: 8.1,
      shape: 9.1,
      number: 9.8,
    };
    const seat = { x: c1.x + col / 2, y: c1.y + cellH / 2 };
    /** The 16th with a little of the 15th and the 17th, and room on the right for a measure past
        the grid: drawn four times over, the plate runs from under the 1st's ring to over the last
        week, so no circle or number is cut by its edge. */
    const oneDay: Rect = { x: c1.x - 23, y: c1.y - 24, w: 116, h: cellH + 48 };
    /** The band's week, from the 12th's circle to past the grid's end. */
    const week: Rect = { x: c1.x - 3 * col - col / 2 + 21, y: c1.y - 24, w: 220, h: cellH + 48 };
    const notes: Rect = { x: 5, y: tailY - 10, w: W - 10, h: 8 + 20 + 8 + 24 + 20 };
    /** The bottom of October's last week. */
    const lastWeek = oct.gridY + oct.rows * cellH;

    const text = (value: string, size: number, line: number, weight: number, color: string): Solo => ({ kind: 'text', text: value, size, line, weight, color });
    const base = { side: 'start' as const, r: 0 };
    const end = { side: 'end' as const, r: 0 };

    const pieces: Piece[] = [
      {
        ...base,
        id: 'weekday-band',
        label: 'Weekdays',
        level: lv.weekdays,
        x: pad,
        y: dowY,
        w: W - 2 * pad,
        h: 16,
        paint: {
          kind: 'group',
          bits: ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, k): Bit => ({
            x: pad + k * col,
            y: dowY,
            w: col,
            h: 16,
            r: 0,
            paint: { kind: 'text', text: day, size: 12, line: 16, weight: 400, color: quiet, align: 'center' },
          })),
        },
        context: [],
        frame: { x: 5, y: -10, w: W - 10, h: monthsTop + 20 },
        dims: [
          { kind: 'h', id: 'weekday-band.column', label: 'Column', token: 'a seventh', x1: pad, x2: pad + col, ya: dowY, yb: dowY, edge: 0, side: 'above' },
          { kind: 'v', id: 'weekday-band.padTop', label: 'Top padding', token: 's2', y1: 0, y2: dowY, xa: pad, xb: pad, edge: 0, side: 'start' },
          { kind: 'v', id: 'weekday-band.line', label: 'Line height', token: 'weekday 12/16', y1: dowY, y2: dowY + 16, xa: pad, xb: pad, edge: 0, side: 'start', level: 1 },
          { kind: 'v', id: 'weekday-band.below', label: 'Gap below', token: 's3', y1: dowY + 16, y2: monthsTop, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
        ],
      },
      {
        ...base,
        id: 'month-block',
        label: 'Month',
        level: lv.octBlock,
        x: 0,
        y: oct.top,
        w: W,
        h: oct.end - oct.top,
        paint: { kind: 'group', each: true, bits: [{ x: 0, y: oct.top, w: W, h: oct.end - oct.top, r: 0, paint: none }] },
        rest: { level: lv.novBlock, bits: [{ x: 0, y: nov.top, w: W, h: nov.end - nov.top, r: 0, paint: none }] },
        context: ['month-heading', 'range-band', 'day-cell', 'shape', 'number'],
        // Set high, so the plate's lower edge falls under November's heading and over its weeks.
        frame: { x: 5, y: oct.top - 36, w: W - 10, h: oct.end - oct.top + 20 },
        dims: [
          { kind: 'h', id: 'month-block.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: oct.top, yb: oct.top, edge: oct.top, side: 'above' },
          { kind: 'v', id: 'month-block.bottom', label: 'Bottom padding', token: 's4', y1: oct.end - 16, y2: oct.end, xa: W - pad, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        ...base,
        id: 'month-heading',
        label: 'Month name',
        level: lv.heading,
        x: pad,
        y: oct.headY,
        w: W - 2 * pad,
        h: 24,
        anchor: { x: pad, y: oct.headY },
        paint: { kind: 'group', each: true, bits: [{ x: pad, y: oct.headY, w: oct.headW, h: 24, r: 0, paint: text(oct.name, 20, 24, 500, ink) }] },
        rest: { level: days, bits: [{ x: pad, y: nov.headY, w: nov.headW, h: 24, r: 0, paint: text(nov.name, 20, 24, 500, ink) }] },
        context: ['month-block', 'day-cell', 'shape', 'number'],
        frame: { x: -10, y: oct.headY - 14, w: pad + oct.headW + 70, h: oct.gridY + 2 * cellH - 6 - (oct.headY - 14) },
        dims: [
          { kind: 'v', id: 'month-heading.line', label: 'Line height', token: 'title 20/24', y1: oct.headY, y2: oct.headY + 24, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'month-heading.gap', label: 'To the days', token: 's2', y1: oct.headY + 24, y2: oct.gridY, xa: pad + oct.headW, xb: pad + oct.headW, edge: pad + oct.headW, side: 'end' },
          { kind: 'h', id: 'month-heading.inset', label: 'Inset', token: 'padScreen', x1: 0, x2: pad, ya: oct.headY, yb: oct.headY, edge: oct.headY, side: 'above' },
        ],
      },
      {
        ...end,
        id: 'divider',
        label: 'Divider',
        level: lv.divider,
        x: pad,
        y: dividerY,
        w: W - 2 * pad,
        h: 1,
        paint: { kind: 'box', fill: v('hairlines-line') },
        context: ['month-block', 'month-heading', 'day-cell', 'number'],
        frame: { x: -10, y: dividerY - 16, w: 230, h: 16 + 1 + 20 + 24 + 12 },
        dims: [
          { kind: 'v', id: 'divider.before', label: 'Above', token: 's4', y1: lastWeek, y2: dividerY, xa: 200, xb: 200, edge: 200, side: 'end' },
          { kind: 'v', id: 'divider.line', label: 'Line', y1: dividerY, y2: dividerY + 1, xa: 200, xb: 200, edge: 200, side: 'end' },
          { kind: 'v', id: 'divider.after', label: 'Below', token: 's5', y1: dividerY + 1, y2: nov.headY, xa: 200, xb: pad + nov.headW, edge: 200, side: 'end' },
          { kind: 'h', id: 'divider.inset', label: 'Inset', token: 'padScreen', x1: 0, x2: pad, ya: dividerY, yb: dividerY, edge: lastWeek, side: 'above' },
        ],
      },
      {
        ...end,
        id: 'range-band',
        label: 'Band',
        level: lv.band,
        ...half,
        paint: { kind: 'group', each: true, bits: [{ ...half, r: 0, paint: band }] },
        rest: { level: days, bits: range ? [{ ...run, r: 0, paint: band }] : [] },
        seat,
        context: ['day-cell', 'shape', 'number'],
        frame: week,
        dims: [
          { kind: 'h', id: 'range-band.half', label: 'To the middle', token: 'half a cell', x1: half.x, x2: half.x + half.w, ya: half.y, yb: half.y, edge: c1.y, side: 'above' },
          { kind: 'v', id: 'range-band.height', label: 'Height', y1: half.y, y2: half.y + shape, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
        ],
      },
      {
        ...end,
        id: 'day-cell',
        label: 'Day',
        level: lv.cell,
        ...c1,
        paint: { kind: 'group', each: true, bits: [{ ...c1, r: 0, paint: none }] },
        rest: { level: days, bits: others.map((day) => ({ ...cell(day), r: 0, paint: none })) },
        seat,
        context: ['range-band', 'shape', 'number'],
        frame: oneDay,
        dims: [
          { kind: 'h', id: 'day-cell.width', label: 'Width', token: 'a seventh', x1: c1.x, x2: c1.x + col, ya: c1.y, yb: c1.y, edge: c1.y, side: 'above' },
          { kind: 'v', id: 'day-cell.height', label: 'Height', token: 'standardTapTarget + s1', y1: c1.y, y2: c1.y + cellH, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
        ],
      },
      {
        ...end,
        id: 'shape',
        label: 'Circle',
        level: lv.shape,
        ...d1,
        r: shape / 2,
        paint: { kind: 'group', each: true, bits: [{ ...d1, r: shape / 2, paint: shapeOf(one) }] },
        rest: { level: days, bits: others.filter((day) => shapeOf(day).kind !== 'none').map((day) => ({ ...disc(day), r: shape / 2, paint: shapeOf(day) })) },
        seat,
        context: ['day-cell', 'range-band', 'number'],
        frame: oneDay,
        dims: [
          { kind: 'h', id: 'shape.size', label: 'Size', x1: d1.x, x2: d1.x + shape, ya: d1.y + shape, yb: d1.y + shape, edge: c1.y + cellH, side: 'below' },
          { kind: 'v', id: 'shape.inset', label: 'From the cell', y1: c1.y, y2: d1.y, xa: c1.x + col, xb: d1.x + shape / 2, edge: c1.x + col, side: 'end' },
          { kind: 'r', id: 'shape.corner', label: 'Corner', token: 'radius.pill', x: d1.x, y: d1.y, r: shape / 2 },
        ],
      },
      {
        ...end,
        id: 'number',
        label: 'Number',
        level: lv.number,
        ...f1,
        paint: { kind: 'group', each: true, bits: [{ ...f1, r: 0, paint: numberOf(one) }] },
        rest: { level: days, bits: others.map((day) => ({ ...figure(day), r: 0, paint: numberOf(day) })) },
        seat,
        context: ['day-cell', 'range-band', 'shape'],
        frame: oneDay,
        dims: [
          { kind: 'v', id: 'number.line', label: 'Line height', token: 'label 16/24', y1: f1.y, y2: f1.y + 24, xa: d1.x + shape, xb: d1.x + shape, edge: c1.x + col, side: 'end' },
          { kind: 'h', id: 'number.box', label: 'Centred in', x1: d1.x, x2: d1.x + shape, ya: d1.y + shape, yb: d1.y + shape, edge: c1.y + cellH, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'tail',
        label: 'Notes',
        level: lv.tail,
        x: 0,
        y: tailY,
        w: W,
        h: tailH,
        paint: none,
        context: ['voice-line', 'fact-row'],
        frame: notes,
        dims: [
          { kind: 'v', id: 'tail.padTop', label: 'Top padding', token: 's2', y1: tailY, y2: voiceY, xa: 0, xb: pad, edge: 0, side: 'start' },
          { kind: 'h', id: 'tail.pad', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: tailY + tailH, yb: tailY + tailH, edge: tailY + tailH, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'voice-line',
        label: 'Note',
        level: lv.voice,
        x: pad,
        y: voiceY,
        w: W - 2 * pad,
        h: 20,
        paint: { kind: 'group', bits: [{ x: pad, y: voiceY, w: voiceW, h: 20, r: 0, paint: text(voice, 14, 20, 400, quiet) }] },
        context: ['tail', 'fact-row'],
        frame: notes,
        dims: [
          { kind: 'v', id: 'voice-line.padTop', label: 'Top padding', token: 's2', y1: tailY, y2: voiceY, xa: 0, xb: pad, edge: 0, side: 'start' },
          { kind: 'v', id: 'voice-line.line', label: 'Line height', token: 'bodySmall 14/20', y1: voiceY, y2: voiceY + 20, xa: pad, xb: pad, edge: 0, side: 'start' },
          ...(fact
            ? [{ kind: 'v' as const, id: 'voice-line.gap', label: 'To the fact', token: 's2', y1: voiceY + 20, y2: factY, xa: pad + voiceW, xb: W - pad, edge: W - pad, side: 'end' as const }]
            : []),
        ],
      },
      {
        ...end,
        id: 'fact-row',
        label: 'Fact',
        level: lv.fact,
        x: pad,
        y: factY,
        w: W - 2 * pad,
        h: 24,
        paint: fact
          ? {
              kind: 'group',
              bits: [
                { x: pad, y: factY + 3, w: env.text(fact.term, 14, 500), h: 20, r: 0, paint: text(fact.term, 14, 20, 500, quiet) },
                {
                  x: W - pad - env.text(fact.value.replace(/[0-9]/g, '4'), 16, 500),
                  y: factY,
                  w: env.text(fact.value.replace(/[0-9]/g, '4'), 16, 500),
                  h: 24,
                  r: 0,
                  paint: { kind: 'text', text: fact.value, size: 16, line: 24, weight: 500, tabular: true, color: v(fact.negative ? 'negative-color' : 'ink-primary') },
                },
              ],
            }
          : none,
        context: ['tail', 'voice-line'],
        frame: notes,
        dims: [
          { kind: 'h', id: 'fact-row.width', label: 'Width', x1: pad, x2: W - pad, ya: factY + 24, yb: factY + 24, edge: factY + 24, side: 'below' },
          { kind: 'v', id: 'fact-row.line', label: 'Line height', token: 'label 16/24', y1: factY, y2: factY + 24, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
        ],
      },
    ];
    return pieces;
  },
};

export default datePickerPanel;
