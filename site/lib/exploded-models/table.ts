import { none, v, type Bit, type Dim, type Model, type Piece, type Rect, type Solo } from '../exploded-types';

/** The table as a ledger, as the "total" variant above shows it: a header row, a line under it,
    two body rows with a line between them, then the total's heavier rule, the total row on the
    canvas fill and a closing line. It runs the whole width of a screen (390, as the live view
    gives it) and has no surface, shadow or corner of its own. Three equal columns: date,
    description, amount. The states tighten the rows and move the description to the middle. */
const table: Model = {
  id: 'table',
  name: 'Table',
  names: [
    { id: 'header-row', label: 'Header row', side: 'end' },
    { id: 'header-hairline', label: 'Header line' },
    { id: 'body-row', label: 'Row', side: 'end' },
    { id: 'row-hairline', label: 'Row line' },
    { id: 'total-rule', label: 'Total rule', side: 'end' },
    { id: 'total-row', label: 'Total row' },
    { id: 'closing-hairline', label: 'Closing line', side: 'end' },
  ],
  gap: 34,
  // No surface of its own: the text would otherwise lie on a dark slab.
  shade: 0.25,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'dense', label: 'Dense' },
    { id: 'centred', label: 'Centred' },
  ],
  build(env, state) {
    const dense = state === 'dense';
    const centred = state === 'centred';

    const W = 390;
    const pad = 20;
    const line = 20;
    const vpad = dense ? 8 : 12;
    const hair = 1;
    const strong = 1.5;
    const headH = vpad * 2 + line;
    const rowH = dense ? vpad * 2 + line : 56;
    const colW = (W - 2 * pad) / 3;
    const col = [pad, pad + colW, pad + 2 * colW];

    // Down: header, its line, row one, the line between, row two, the total's rule, the total
    // row, the closing line.
    const headY = 0;
    const hhY = headY + headH;
    const row1Y = hhY + hair;
    const rhY = row1Y + rowH;
    const row2Y = rhY + hair;
    const trY = row2Y + rowH;
    const totY = trY + strong;
    const clY = totY + rowH;

    const ink2 = v('ink-secondary');
    const ink1 = v('ink-primary');
    const text = (t: string, color: string, weight = 500, tabular = false): Solo => ({ kind: 'text', text: t, size: 14, line, weight, color, tabular });
    const width = (t: string) => env.text(t, 14, 500);

    /** The three cells of one row at y: the text of each, where its column puts it. */
    const cells = (y: number, h: number, values: [string, string, string], colors: [string, string, string]): Bit[] => {
      const ty = y + (h - line) / 2;
      const w = values.map(width);
      const xs = [col[0]!, centred ? col[1]! + (colW - w[1]!) / 2 : col[1]!, col[2]! + colW - w[2]!];
      const out: Bit[] = [{ x: 0, y, w: W, h, r: 0, paint: none }];
      values.forEach((t, i) => {
        if (t) out.push({ x: xs[i]!, y: ty, w: w[i]!, h: line, r: 0, paint: text(t, colors[i]!, 500, i === 2) });
      });
      return out;
    };

    const head = cells(headY, headH, ['Date', 'Description', 'Amount'], [ink2, ink2, ink2]);
    const body1 = cells(row1Y, rowH, ['May 12', 'Direct deposit', '$3,737.00'], [ink2, ink2, ink1]);
    const body2 = cells(row2Y, rowH, ['May 14', 'Groceries', '$84.15'], [ink2, ink2, ink1]);
    const total = cells(totY, rowH, ['', 'Total', '$5,000.55'], [ink1, ink1, ink1]);
    total.splice(0, 1, { x: 0, y: totY, w: W, h: rowH, r: 0, paint: { kind: 'box', fill: v('surfaces-canvas') } });

    // How far forward each stands: top to bottom, the highest first. The second row stays on its
    // plane while the first comes apart.
    const at = { head: 5.6, hh: 4.8, body: 4.0, rh: 3.2, rest: 2.4, tr: 1.6, tot: 0.8, cl: 0 };

    const whole = (y: number, h: number): Rect => ({ x: -8, y: y - 10, w: W + 16, h: h + 20 });
    // A line crosses the whole width, so its width gets no figure (the sample's width is no spec
    // value); the stroke and the side margin the text keeps from the screen's edge do.
    const lineDims = (id: string, y: number, thick: number, token: string, side: 'above' | 'below'): Dim[] => [
      { kind: 'v', id: `${id}.weight`, label: 'Line', token, y1: y, y2: y + thick, xa: 0, xb: 0, edge: 0, side: 'start' },
      { kind: 'h', id: `${id}.inset`, label: 'Text inset', token: 'padScreen', x1: 0, x2: pad, ya: side === 'below' ? y + thick : y, yb: side === 'below' ? y + thick : y, edge: side === 'below' ? y + thick : y, side },
    ];

    const pieces: Piece[] = [
      {
        id: 'header-row',
        label: 'Header row',
        side: 'end',
        level: at.head,
        x: 0,
        y: headY,
        w: W,
        h: headH,
        r: 0,
        paint: { kind: 'group', bits: head },
        context: ['header-hairline'],
        frame: whole(headY, headH),
        dims: [
          { kind: 'v', id: 'header-row.height', label: 'Height', y1: headY, y2: headY + headH, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'header-row.pad', label: 'Vertical padding', token: dense ? 's2' : 's3', y1: headY, y2: headY + vpad, xa: col[2]! + colW, xb: col[2]! + colW, edge: W, side: 'end' },
          { kind: 'h', id: 'header-row.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: headY + headH, yb: headY + vpad + line, edge: headY + headH, side: 'below' },
        ],
      },
      {
        id: 'header-hairline',
        label: 'Header line',
        side: 'start',
        level: at.hh,
        x: 0,
        y: hhY,
        w: W,
        h: hair,
        r: 0,
        paint: { kind: 'box', fill: v('hairlines-line') },
        context: ['header-row'],
        frame: { x: -8, y: headY - 10, w: W + 16, h: headH + hair + 30 },
        dims: lineDims('header-hairline', hhY, hair, 'hairlines.line', 'below'),
      },
      {
        id: 'body-row',
        label: 'Row',
        side: 'end',
        level: at.body,
        x: 0,
        y: row1Y,
        w: W,
        h: rowH,
        r: 0,
        paint: { kind: 'group', each: true, bits: body1 },
        rest: { level: at.rest, bits: body2 },
        context: ['row-hairline'],
        frame: whole(row1Y, rowH),
        dims: [
          { kind: 'v', id: 'body-row.height', label: 'Height', token: dense ? undefined : 'rowH', y1: row1Y, y2: row1Y + rowH, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'body-row.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: row1Y, yb: row1Y, edge: row1Y, side: 'above' },
          { kind: 'v', id: 'body-row.line', label: 'Line height', token: 'labelSmall 14/20', y1: row1Y + (rowH - line) / 2, y2: row1Y + (rowH + line) / 2, xa: col[2]! + colW, xb: col[2]! + colW, edge: W, side: 'end' },
        ],
      },
      {
        id: 'row-hairline',
        label: 'Row line',
        side: 'start',
        level: at.rh,
        x: 0,
        y: rhY,
        w: W,
        h: hair,
        r: 0,
        paint: { kind: 'box', fill: v('hairlines-line') },
        context: ['body-row'],
        frame: { x: -8, y: row1Y - 10, w: W + 16, h: rowH + hair + 30 },
        dims: lineDims('row-hairline', rhY, hair, 'hairlines.line', 'below'),
      },
      {
        id: 'total-rule',
        label: 'Total rule',
        side: 'end',
        level: at.tr,
        x: 0,
        y: trY,
        w: W,
        h: strong,
        r: 0,
        paint: { kind: 'box', fill: v('hairlines-line-strong') },
        context: ['total-row'],
        frame: { x: -8, y: trY - 30, w: W + 16, h: strong + rowH + 40 },
        dims: lineDims('total-rule', trY, strong, 'hairlines.lineStrong', 'above'),
      },
      {
        id: 'total-row',
        label: 'Total row',
        side: 'start',
        level: at.tot,
        x: 0,
        y: totY,
        w: W,
        h: rowH,
        r: 0,
        ground: true,
        paint: { kind: 'group', bits: total },
        context: ['total-rule', 'closing-hairline'],
        frame: whole(totY, rowH),
        dims: [
          { kind: 'v', id: 'total-row.height', label: 'Height', token: dense ? undefined : 'rowH', y1: totY, y2: totY + rowH, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'total-row.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: totY + rowH, yb: totY + (rowH + line) / 2, edge: totY + rowH, side: 'below' },
          { kind: 'v', id: 'total-row.line', label: 'Line height', token: 'labelSmall 14/20', y1: totY + (rowH - line) / 2, y2: totY + (rowH + line) / 2, xa: col[2]! + colW, xb: col[2]! + colW, edge: W, side: 'end' },
        ],
      },
      {
        id: 'closing-hairline',
        label: 'Closing line',
        side: 'end',
        level: at.cl,
        x: 0,
        y: clY,
        w: W,
        h: hair,
        r: 0,
        paint: { kind: 'box', fill: v('hairlines-line') },
        context: ['total-row'],
        frame: { x: -8, y: totY - 10, w: W + 16, h: rowH + hair + 30 },
        dims: lineDims('closing-hairline', clY, hair, 'hairlines.line', 'below'),
      },
    ];
    return pieces;
  },
};

export default table;
