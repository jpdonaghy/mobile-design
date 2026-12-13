import { none, v, type Bit, type Model, type Rect, type Solo } from '../exploded-types';

/** The glyphs, as lines on a 24 grid: a link, a download arrow onto its tray, a cross, and the
    paper plane that says where a row leads. */
const LINK = 'M10 8H7a4 4 0 0 0 0 8h3M14 8h3a4 4 0 0 1 0 8h-3M8.5 12h7';
const DOWNLOAD = 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14';
const CROSS = 'M6.5 6.5l11 11M17.5 6.5l-11 11';
const SEND = 'M4.5 4.5 20 12 4.5 19.5 6.5 12ZM6.5 12H12';

/** A share of a token, as the press wash is written. */
const share = (name: string, pct: number) => `color-mix(in srgb, ${v(name)} ${pct}%, transparent)`;

/** The sheet's list as the page shows it, at a phone's width and the comfortable density: three
    rows between inset hairlines, flush under the sheet's head. The top row has every piece a
    row can have: a leading glyph, its label, a second line and a mark at the end. The last row is
    the risky one. The top row's pieces come apart; the other rows' stay where they are. The scrim,
    the sheet's surface, its grabber and its head belong to the sheet and are not drawn. */
const actionSheet: Model = {
  id: 'action-sheet',
  name: 'Action sheet',
  names: [
    { id: 'trailing', label: 'Trailing', side: 'end' },
    { id: 'label', label: 'Label', side: 'end' },
    { id: 'subtitle', label: 'Subtitle', side: 'end' },
    { id: 'press-layer', label: 'Press layer', side: 'end' },
    { id: 'row', label: 'Row', side: 'end' },
    { id: 'leading', label: 'Leading' },
    { id: 'focus-ring', label: 'Focus ring' },
    { id: 'divider', label: 'Divider' },
  ],
  gap: 44,
  // The sheet's surface is the route's and is not drawn, so the rows stand straight over the
  // floor: a whole shadow there would be a dark slab under their text.
  shade: 0.35,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'focused', label: 'Focused' },
    { id: 'off', label: 'Turned off' },
  ],
  build(env, state) {
    const pressed = state === 'pressed';
    /** The top row, turned off. */
    const off = state === 'off';

    // Across: the dividers keep the gutter of 20; the content stands 4 inside it, at 24. From there
    // the 20 glyph and 14 to the text; from the end 24 and the 18 mark.
    const W = 390;
    const pad = 20;
    const inner = pad + 4;
    const glyph = 20;
    const trail = 18;
    const textX = inner + glyph + 14;
    const trailX = W - inner - trail;
    /** The row's box for the focus ring: padScreen - s2 in from each side, corners md - 6. */
    const boxX = pad - 8;
    const boxR = Math.max(0, env.radius('md') - 6);

    // Down: the top row, 12 + label 24 + 1 + second line 20 + 12; a hairline; two rows of the
    // least height. The head above is the sheet's.
    const row1: Rect = { x: 0, y: 0, w: W, h: 12 + 24 + 1 + 20 + 12 };
    const div1 = row1.y + row1.h;
    const row2: Rect = { x: 0, y: div1 + 1, w: W, h: 56 };
    const div2 = row2.y + row2.h;
    const row3: Rect = { x: 0, y: div2 + 1, w: W, h: 56 };
    const listEnd = row3.y + row3.h;
    /** What the sheet keeps under the last row when it has no footer: s6. */
    const footRoom = 24;
    const rows = [row1, row2, row3];
    /** Where a row's first line stands: 12 down from its top. */
    const lineY = (r: Rect) => r.y + 12;
    const subY = lineY(row1) + 24 + 1;

    const labels = ['Open in browser', 'Download PDF', 'Delete'];
    const subtitle = 'You may need to sign in again';
    const labelW = labels.map((text) => env.text(text, 16, 500));
    const subW = env.text(subtitle, 14, 400);

    // Inks: the risky row in the negative colour; a row turned off in the quietest ink.
    const labelInk = (i: number) => v(i === 0 && off ? 'ink-quaternary' : i === 2 ? 'negative-color' : 'ink-primary');
    const glyphInk = (i: number) => v(i === 0 && off ? 'ink-quaternary' : i === 2 ? 'negative-color' : 'ink-tertiary');
    const glyphs = [LINK, DOWNLOAD, CROSS];

    const leadBit = (i: number): Bit => ({
      x: inner,
      y: lineY(rows[i]!) + 2,
      w: glyph,
      h: glyph,
      r: 0,
      paint: { kind: 'icon', d: glyphs[i]!, view: 24, stroke: 1.8, color: glyphInk(i) },
    });
    const labelBit = (i: number): Bit => ({
      x: textX,
      y: lineY(rows[i]!),
      w: labelW[i]!,
      h: 24,
      r: 0,
      paint: { kind: 'text', text: labels[i]!, size: 16, line: 24, weight: 500, color: labelInk(i) },
    });
    const rowPaint = (_i: number): Solo => none;

    // How far forward each piece stands. The rows stand lowest,
    // with the hairlines between them and the lower rows' glyphs and labels lying on them. The top
    // row comes apart from there: its press wash a whole row's height over the rows, the focus ring
    // as far again over the wash, then what the row shows, each line over the one under it, and
    // the end mark highest of the row.
    const at = {
      row: 1.2,
      press: 2.55,
      subtitle: 3.75,
      focus: 3.8,
      label: 4.25,
      trailing: 4.6,
    };

    const l1 = labelBit(0);
    const g1 = leadBit(0);
    // The lower rows' glyphs and labels are always drawn under the top row's on the plate, so a
    // plate for one of those frames every row whole, close to the start where the text is.
    const lines: Rect = { x: -12, y: row1.y - 4, w: textX + labelW[0]! + 24, h: listEnd - row1.y + 8 };
    const words: Rect = { x: pad - 8, y: row1.y - 4, w: textX + Math.max(labelW[0]!, subW) + 12 - (pad - 8), h: listEnd - row1.y + 8 };

    return [
      {
        id: 'row',
        label: 'Row',
        side: 'end',
        level: at.row,
        x: 0,
        y: row1.y,
        w: W,
        h: listEnd - row1.y,
        r: 0,
        paint: { kind: 'group', each: true, bits: rows.map((r, i) => ({ ...r, r: 0, paint: rowPaint(i) })) },
        context: ['divider', 'leading', 'label', 'subtitle', 'trailing'],
        frame: { x: -12, y: row1.y - 14, w: W + 24, h: listEnd - row1.y + 28 + footRoom },
        dims: [
          { kind: 'h', id: 'row.width', label: 'Width', x1: 0, x2: W, ya: row1.y, yb: row1.y, edge: row1.y, side: 'above' },
          { kind: 'v', id: 'row.height', label: 'Height', token: 'rowH', y1: row2.y, y2: row2.y + row2.h, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'v', id: 'row.padTop', label: 'Top padding', token: 's3', y1: row2.y, y2: lineY(row2), xa: 0, xb: inner, edge: 0, side: 'start' },
          { kind: 'h', id: 'row.pad', label: 'Side padding', token: 'padScreen + s1', x1: 0, x2: inner, ya: listEnd, yb: lineY(row3) + 21, edge: listEnd, side: 'below' },
          { kind: 'v', id: 'row.foot', label: 'Room under', token: 's6', y1: listEnd, y2: listEnd + footRoom, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        id: 'press-layer',
        label: 'Press layer',
        side: 'end',
        level: at.press,
        ...row1,
        r: 0,
        anchor: { x: W, y: row1.y },
        paint: pressed ? { kind: 'box', fill: share('ink-primary', 6) } : none,
        context: ['row', 'leading', 'label', 'subtitle', 'trailing'],
        frame: { x: -12, y: row1.y - 14, w: W + 24, h: row1.h + 26 },
        dims: [
          { kind: 'h', id: 'press-layer.width', label: 'Width', x1: 0, x2: W, ya: row1.y, yb: row1.y, edge: row1.y, side: 'above' },
          { kind: 'v', id: 'press-layer.height', label: 'Height', y1: row1.y, y2: row1.y + row1.h, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        side: 'start',
        id: 'focus-ring',
        label: 'Focus ring',
        level: at.focus,
        x: boxX - 4,
        y: row1.y - 4,
        w: W - 2 * boxX + 8,
        h: row1.h + 8,
        r: boxR + 4,
        paint: state === 'focused' ? { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } } : none,
        context: ['row'],
        frame: { x: -12, y: row1.y - 12, w: 96, h: row1.h + 24 },
        dims: [
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', x: boxX - 4, y: row1.y - 4, r: boxR + 4 },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', x1: boxX - 4, x2: boxX - 2, y: row1.y + row1.h / 2 },
          { kind: 'in', id: 'focus-ring.gap', label: 'Gap', token: 's1 / 2', x1: boxX - 2, x2: boxX, y: row1.y + row1.h / 2 + 12 },
          { kind: 'h', id: 'focus-ring.inset', label: 'Inset', token: 'padScreen - s2', x1: 0, x2: boxX, ya: row1.y + row1.h, yb: row1.y + row1.h, edge: row1.y + row1.h, side: 'below' },
        ],
      },
      {
        id: 'divider',
        label: 'Divider',
        side: 'start',
        level: at.row,
        x: pad,
        y: div1,
        w: W - 2 * pad,
        h: div2 + 1 - div1,
        r: 0,
        anchor: { x: pad, y: div1 },
        paint: {
          kind: 'group',
          each: true,
          bits: [div1, div2].map((y) => ({ x: pad, y, w: W - 2 * pad, h: 1, r: 0, paint: { kind: 'box', fill: v('hairlines-line') } as Solo })),
        },
        context: ['row'],
        frame: { x: -12, y: div1 - 20, w: 70, h: 41 },
        dims: [
          { kind: 'h', id: 'divider.inset', label: 'Inset', token: 'padScreen', x1: 0, x2: pad, ya: div1, yb: div1, edge: div1, side: 'above' },
          { kind: 'v', id: 'divider.line', label: 'Line', y1: div1, y2: div1 + 1, xa: pad, xb: pad, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'leading',
        label: 'Leading',
        side: 'start',
        level: at.label,
        x: inner,
        y: lineY(row1),
        w: glyph,
        h: 24,
        r: 0,
        paint: { kind: 'group', each: true, bits: [g1] },
        rest: { level: at.row, bits: [leadBit(1), leadBit(2)] },
        seat: { x: inner + glyph / 2, y: lineY(row1) + 12 },
        context: ['row', 'label'],
        frame: lines,
        dims: [
          { kind: 'h', id: 'leading.size', label: 'Size', token: 's5', x1: inner, x2: inner + glyph, ya: g1.y, yb: g1.y, edge: lineY(row1), side: 'above' },
          { kind: 'h', id: 'leading.gap', label: 'Gap', token: 's3 + s1/2', x1: inner + glyph, x2: textX, ya: g1.y + glyph, yb: lineY(row1) + 24, edge: lineY(row1) + 24, side: 'below' },
          { kind: 'h', id: 'leading.pad', label: 'Side padding', token: 'padScreen + s1', x1: 0, x2: inner, ya: lineY(row1) + 24, yb: lineY(row1) + 24, edge: lineY(row1) + 24, side: 'below' },
          { kind: 'v', id: 'leading.line', label: 'First line', token: 'label 16/24', y1: lineY(row1), y2: lineY(row1) + 24, xa: inner, xb: inner, edge: inner, side: 'start' },
        ],
      },
      {
        id: 'label',
        label: 'Label',
        side: 'end',
        level: at.label,
        x: textX,
        y: lineY(row1),
        w: labelW[0]!,
        h: 24,
        r: 0,
        paint: { kind: 'group', each: true, bits: [l1] },
        rest: { level: at.row, bits: [labelBit(1), labelBit(2)] },
        seat: { x: textX + labelW[0]! / 2, y: lineY(row1) + 12 },
        context: ['row', 'leading', 'subtitle'],
        frame: words,
        dims: [
          { kind: 'h', id: 'label.width', label: 'Width', x1: textX, x2: textX + labelW[0]!, ya: lineY(row1), yb: lineY(row1), edge: lineY(row1), side: 'above' },
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'label 16/24', y1: lineY(row1), y2: lineY(row1) + 24, xa: textX + labelW[0]!, xb: textX + labelW[0]!, edge: textX + labelW[0]!, side: 'end' },
          { kind: 'v', id: 'label.padTop', label: 'Top padding', token: 's3', y1: row1.y, y2: lineY(row1), xa: textX, xb: textX, edge: textX, side: 'start' },
        ],
      },
      {
        id: 'subtitle',
        label: 'Subtitle',
        side: 'end',
        level: at.subtitle,
        x: textX,
        y: subY,
        w: subW,
        h: 20,
        r: 0,
        paint: { kind: 'text', text: subtitle, size: 14, line: 20, weight: 400, color: v(off ? 'ink-quaternary' : 'ink-secondary') },
        context: ['row', 'leading', 'label'],
        frame: words,
        dims: [
          { kind: 'v', id: 'subtitle.gap', label: 'Gap', token: 'listRowLineGap', y1: subY - 1, y2: subY, xa: textX + labelW[0]!, xb: textX + subW, edge: textX + Math.max(labelW[0]!, subW), side: 'end' },
          { kind: 'v', id: 'subtitle.line', label: 'Line height', token: 'bodySmall 14/20', y1: subY, y2: subY + 20, xa: textX, xb: textX, edge: textX, side: 'start' },
          { kind: 'v', id: 'subtitle.bottom', label: 'Bottom padding', token: 's3', y1: subY + 20, y2: div1, xa: textX + subW, xb: textX + subW, edge: textX + Math.max(labelW[0]!, subW), side: 'end' },
        ],
      },
      {
        id: 'trailing',
        label: 'Trailing',
        side: 'end',
        level: at.trailing,
        x: trailX,
        y: lineY(row1),
        w: trail,
        h: 24,
        r: 0,
        paint: { kind: 'group', bits: [{ x: trailX, y: lineY(row1) + 3, w: trail, h: trail, r: 0, paint: { kind: 'icon', d: SEND, view: 24, stroke: 1.8, color: v('ink-quaternary') } }] },
        context: ['row'],
        frame: { x: trailX - 52, y: row1.y - 10, w: W - trailX + 64, h: 24 + 12 + 30 },
        dims: [
          { kind: 'h', id: 'trailing.size', label: 'Size', token: 'listRowIcon', x1: trailX, x2: trailX + trail, ya: lineY(row1) + 3, yb: lineY(row1) + 3, edge: lineY(row1), side: 'above' },
          { kind: 'h', id: 'trailing.pad', label: 'Side padding', token: 'padScreen + s1', x1: trailX + trail, x2: W, ya: lineY(row1) + 24, yb: lineY(row1) + 24, edge: lineY(row1) + 24, side: 'below' },
          { kind: 'v', id: 'trailing.line', label: 'First line', token: 'label 16/24', y1: lineY(row1), y2: lineY(row1) + 24, xa: trailX, xb: trailX, edge: trailX, side: 'start' },
        ],
      },
    ];
  },
};

export default actionSheet;
