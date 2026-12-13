import { none, v, type Bit, type Dim, type Model, type Paint, type Piece, type Rect } from '../exploded-types';

/** A small calendar glyph on a 24 grid. */
const CALENDAR = 'M5 6h14v13H5ZM5 10h14M9 4v4M15 4v4';

/** One group of a list at a phone's width: a date well at the start, two entries beside it with a
    hairline between them, and the hairline that closes the group. The second group and the rest of
    the list stay out of the drawing. The states are the same list with an icon in the well, with the
    group pressed, and with nothing to show. */
const list: Model = {
  id: 'list',
  name: 'List',
  names: [
    { id: 'leading', label: 'Leading' },
    { id: 'entries', label: 'Entries', side: 'end' },
    { id: 'empty-label', label: 'Empty label' },
    { id: 'entry-line', label: 'Entry line', side: 'end' },
    { id: 'group', label: 'Group' },
    { id: 'group-line', label: 'Group line' },
  ],
  gap: 40,
  shade: 0.25,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'icon', label: 'Icon' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'empty', label: 'Empty' },
  ],
  build(env, state) {
    const empty = state === 'empty';
    const icon = state === 'icon';
    const pressed = state === 'pressed';

    const W = 360;
    const pad = 20;
    const top = 12;
    const gapX = 12;
    const rowH = 64;
    const H = rowH + 1 + rowH;
    const leadW = icon ? 22 : 48;
    const leadH = icon ? 22 : 50;
    const entX = pad + leadW + gapX;
    const entW = W - entX;
    const lineY = rowH;
    const md = env.radius('md');

    const text = (t: string, y: number, ink: string): Bit => ({
      x: entX,
      y,
      w: env.text(t, 14, 400),
      h: 20,
      r: 0,
      paint: { kind: 'text', text: t, size: 14, line: 20, weight: 400, color: v(ink) },
    });
    const rows: Array<[string, string]> = [
      ['Morning run', '7:00'],
      ['Call plumber', '10:30'],
    ];
    const entryBits: Bit[] = rows.flatMap(([a, b], i) => [
      text(a, i * (rowH + 1) + 12, 'ink-primary'),
      text(b, i * (rowH + 1) + 32, 'ink-secondary'),
    ]);

    const dowW = env.text('Mon', 12, 500);
    const dateW = env.text('14', 20, 500);
    const leadPaint: Paint = icon
      ? { kind: 'icon', d: CALENDAR, view: 24, stroke: 1.8, color: v('ink-secondary') }
      : {
          kind: 'group',
          bits: [
            { x: pad, y: top, w: 48, h: 50, r: md, paint: { kind: 'box', fill: v('brand-primary') } },
            { x: pad + (48 - dowW) / 2, y: top + 8.2, w: dowW, h: 12.6, r: 0, paint: { kind: 'text', text: 'Mon', size: 12, line: 12.6, weight: 500, color: v('brand-ink') } },
            { x: pad + (48 - dateW) / 2, y: top + 20.8, w: dateW, h: 21, r: 0, paint: { kind: 'text', text: '14', size: 20, line: 21, weight: 500, color: v('brand-ink') } },
          ],
        };

    const emptyText = 'Nothing to show';
    const emptyW = env.text(emptyText, 14, 400);
    const emptyY = H + 1 + 16;

    const groupWash: Paint = pressed ? { kind: 'box', fill: `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)` } : none;

    const leadingFrame: Rect = { x: -20, y: -8, w: 230, h: 76 };
    const leadingDims: Dim[] = [
      { kind: 'h', id: 'leading.start', label: 'Start padding', token: 'padScreen', x1: 0, x2: pad, ya: top + leadH, yb: top + leadH, edge: top + leadH, side: 'below', level: 1 },
      { kind: 'v', id: 'leading.top', label: 'Top padding', token: 's3', y1: 0, y2: top, xa: pad, xb: pad, edge: pad, side: 'start' },
      { kind: 'h', id: 'leading.gap', label: 'Gap', token: 's3', x1: pad + leadW, x2: entX, ya: top, yb: top, edge: top, side: 'above' },
    ];
    if (!icon) {
      leadingDims.push({ kind: 'h', id: 'leading.width', label: 'Width', x1: pad, x2: pad + leadW, ya: top + leadH, yb: top + leadH, edge: top + leadH, side: 'below' });
    }

    const pieces: Piece[] = [
      {
        id: 'group',
        label: 'Group',
        side: 'start',
        level: 0,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: 0,
        paint: empty ? none : groupWash,
        context: ['leading', 'entries', 'entry-line'],
        frame: { x: -24, y: -8, w: W + 48, h: H + 16 },
        dims: [
          { kind: 'h', id: 'group.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'group.height', label: 'Height', y1: 0, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'leading',
        label: 'Leading',
        side: 'start',
        level: 2,
        x: pad,
        y: top,
        w: leadW,
        h: leadH,
        r: icon ? 0 : md,
        paint: empty ? none : leadPaint,
        context: ['group', 'entries'],
        frame: leadingFrame,
        dims: leadingDims,
      },
      {
        id: 'entries',
        label: 'Entries',
        side: 'end',
        level: 1.2,
        x: entX,
        y: 0,
        w: entW,
        h: H,
        r: 0,
        paint: empty ? none : { kind: 'group', bits: entryBits },
        context: ['group', 'entry-line'],
        frame: { x: -24, y: -8, w: W + 48, h: H + 16 },
        dims: [
          { kind: 'h', id: 'entries.width', label: 'Width', x1: entX, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'entries.height', label: 'Height', y1: 0, y2: H, xa: entX, xb: entX, edge: entX, side: 'start' },
        ],
      },
      {
        id: 'entry-line',
        label: 'Entry line',
        side: 'end',
        level: 0.4,
        x: entX,
        y: lineY,
        w: entW,
        h: 1,
        r: 0,
        paint: empty ? none : { kind: 'box', fill: v('hairlines-line') },
        context: [],
        frame: { x: entX - 30, y: lineY - 24, w: entW + 60, h: 49 },
        dims: [
          { kind: 'h', id: 'entry-line.width', label: 'Width', x1: entX, x2: W, ya: lineY + 1, yb: lineY + 1, edge: lineY + 1, side: 'below' },
          { kind: 'v', id: 'entry-line.height', label: 'Line', y1: lineY, y2: lineY + 1, xa: entX, xb: entX, edge: entX, side: 'start' },
        ],
      },
      {
        id: 'group-line',
        label: 'Group line',
        side: 'start',
        level: 0,
        x: 0,
        y: H,
        w: W,
        h: 1,
        r: 0,
        paint: empty ? none : { kind: 'box', fill: v('hairlines-line') },
        context: ['group'],
        frame: { x: -24, y: H - 32, w: W + 48, h: 65 },
        dims: [
          { kind: 'h', id: 'group-line.width', label: 'Width', x1: 0, x2: W, ya: H + 1, yb: H + 1, edge: H + 1, side: 'below' },
          { kind: 'v', id: 'group-line.height', label: 'Line', y1: H, y2: H + 1, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'empty-label',
        label: 'Empty label',
        side: 'start',
        level: 0.8,
        x: (W - emptyW) / 2,
        y: emptyY,
        w: emptyW,
        h: 20,
        r: 0,
        paint: empty ? { kind: 'text', text: emptyText, size: 14, line: 20, weight: 400, color: v('ink-secondary') } : none,
        context: [],
        frame: { x: (W - emptyW) / 2 - 60, y: emptyY - 28, w: emptyW + 120, h: 76 },
        dims: [
          { kind: 'v', id: 'empty-label.pad', label: 'Padding', token: 's4', y1: emptyY - 16, y2: emptyY, xa: (W - emptyW) / 2, xb: (W - emptyW) / 2, edge: (W - emptyW) / 2, side: 'start' },
          { kind: 'v', id: 'empty-label.line', label: 'Line height', token: 'bodySmall 14/20', y1: emptyY, y2: emptyY + 20, xa: (W + emptyW) / 2, xb: (W + emptyW) / 2, edge: (W + emptyW) / 2, side: 'end' },
        ],
      },
    ];
    return pieces;
  },
};

export default list;
