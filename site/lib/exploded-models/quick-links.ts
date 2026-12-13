import { none, v, type Bit, type Dim, type Model, type Paint, type Piece, type Rect } from '../exploded-types';

/** The glyphs, as lines on a 20 grid: a page, a receipt and a magnifier. */
const PAGE = 'M5 2.5h6.5L15 6v11.5H5ZM11.5 2.5V6H15M7.5 10h5M7.5 13.5h5';
const RECEIPT = 'M5 2.5h10v15l-1.67-1.5-1.66 1.5L10 16l-1.67 1.5L6.67 16 5 17.5ZM7.5 7h5M7.5 10.5h5';
const MAGNIFIER = 'M9 3.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11ZM13.2 13.2l3.8 3.8';

/** One link of the rail, as its page shows it: 48 of tap room round a 44 pill, the pill's
    hairline inside its edge and 16 of padding inside that, a 20 icon, the label, and either a
    count after the label or a dot on the icon's corner. The pill's shadow is a blur and cannot
    be drawn here: the floor's own stands for it. */
const quickLinks: Model = {
  id: 'quick-links',
  name: 'Quick links',
  names: [
    { id: 'count', label: 'Count', side: 'end' },
    { id: 'label', label: 'Label', side: 'end' },
    { id: 'unread-dot', label: 'Unread dot', side: 'end' },
    { id: 'icon', label: 'Icon' },
    { id: 'press-layer', label: 'Press wash', side: 'end' },
    { id: 'pill', label: 'Pill' },
    { id: 'touch-target-padding', label: 'Tap area', side: 'end' },
  ],
  states: [
    { id: 'rest', label: 'With a count' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'unread', label: 'Something new' },
    { id: 'icon-only', label: 'Icon only' },
  ],
  gap: 26,
  build(env, state) {
    const unread = state === 'unread';
    const iconOnly = state === 'icon-only';
    const counted = !unread && !iconOnly;
    const tap = 48;
    const H = 44;
    const top = (tap - H) / 2;
    const line = 1;
    const pad = 16;
    const inset = line + pad;
    const icon = 20;
    const gap = 8;
    const lineH = 16;
    const text = unread ? 'Tax withholding' : iconOnly ? 'Search' : 'Documents';
    const lw = env.text(text, 13, 500);
    const digits = '3';
    const countH = 24;
    const countPad = 8;
    const cw = Math.max(countH, env.text(digits, 11, 700) + 2 * countPad);
    const dot = 8;
    const ring = 2;

    const ix = inset;
    const iy = top + (H - icon) / 2;
    const labelX = ix + icon + gap;
    const ly = top + (H - lineH) / 2;
    const cx = labelX + lw + gap;
    const cy = top + (H - countH) / 2;
    // The dot's box starts 2 above the icon and ends 3 past its end edge.
    const dx = ix + icon + 3 - dot;
    const dy = iy - 2;
    const W = iconOnly ? inset + icon + inset : counted ? cx + cw + inset : labelX + lw + inset;
    const r = H / 2;

    const glyph = unread ? RECEIPT : iconOnly ? MAGNIFIER : PAGE;
    const wash = `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)`;
    const whole: Rect = { x: -4, y: -4, w: W + 8, h: tap + 8 };
    const pillFrame: Rect = { x: -4, y: top - 4, w: W + 8, h: H + 8 };
    const base = { side: 'start' as const, r: 0, frame: whole };

    const countBits: Bit[] = [
      { x: cx, y: cy, w: cw, h: countH, r: countH / 2, paint: { kind: 'box', fill: v('brand-primary') } },
      { x: cx, y: cy + (countH - lineH) / 2, w: cw, h: lineH, r: 0, paint: { kind: 'text', text: digits, size: 11, line: lineH, weight: 700, color: v('brand-ink'), align: 'center', tabular: true } },
    ];
    const dotBits: Bit[] = [
      { x: dx - ring, y: dy - ring, w: dot + 2 * ring, h: dot + 2 * ring, r: dot / 2 + ring, paint: { kind: 'box', fill: v('surfaces-surface') } },
      { x: dx, y: dy, w: dot, h: dot, r: dot / 2, paint: { kind: 'box', fill: v('info-color') } },
    ];
    const group = (bits: Bit[]): Paint => ({ kind: 'group', bits });
    const labelGap: Dim[] = counted
      ? [{ kind: 'h', id: 'label.gap', label: 'Gap to the count', token: 's2', x1: labelX + lw, x2: cx, ya: ly + lineH, yb: cy + countH, edge: top + H, side: 'below' }]
      : [{ kind: 'h', id: 'label.end', label: 'Padding', token: 's4', x1: labelX + lw, x2: W - line, ya: ly + lineH, yb: ly + lineH, edge: top + H, side: 'below' }];

    const pieces: Piece[] = [
      {
        ...base,
        id: 'touch-target-padding',
        label: 'Tap area',
        level: 0,
        side: 'end',
        x: 0,
        y: 0,
        w: W,
        h: tap,
        paint: none,
        context: ['pill'],
        dims: [
          { kind: 'h', id: 'touch-target-padding.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'touch-target-padding.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: tap, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'touch-target-padding.inset', label: 'Padding', y1: 0, y2: top, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        ...base,
        id: 'pill',
        label: 'Pill',
        level: 1,
        x: 0,
        y: top,
        w: W,
        h: H,
        r,
        paint: { kind: 'box', fill: v('surfaces-surface'), ring: { w: line, color: v('hairlines-line-strong') } },
        context: [],
        frame: pillFrame,
        dims: [
          { kind: 'h', id: 'pill.width', label: 'Width', x1: 0, x2: W, ya: top, yb: top, edge: top, side: 'above' },
          { kind: 'v', id: 'pill.height', label: 'Height', y1: top, y2: top + H, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'r', id: 'pill.corner', label: 'Corner', token: 'radius.pill', x: 0, y: top, r },
          { kind: 'in', id: 'pill.border', label: 'Hairline', token: 'hairlines.lineStrong', x1: W - line, x2: W, y: top + H / 2 },
        ],
      },
      {
        ...base,
        id: 'press-layer',
        label: 'Press wash',
        level: 2,
        side: 'end',
        x: 0,
        y: top,
        w: W,
        h: H,
        r,
        paint: state === 'pressed' ? { kind: 'box', fill: wash } : none,
        context: ['pill'],
        frame: pillFrame,
        dims: [
          { kind: 'h', id: 'press-layer.width', label: 'Width', x1: 0, x2: W, ya: top, yb: top, edge: top, side: 'above' },
          { kind: 'v', id: 'press-layer.height', label: 'Height', y1: top, y2: top + H, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        ...base,
        id: 'icon',
        label: 'Icon',
        level: 3,
        x: ix,
        y: iy,
        w: icon,
        h: icon,
        paint: { kind: 'icon', d: glyph, view: 20, stroke: 1.5, color: v('ink-tertiary') },
        context: iconOnly ? ['pill'] : ['pill', 'label'],
        // The icon with the whole label beside it: a label cut short would look like a mistake.
        frame: iconOnly ? pillFrame : { x: -4, y: top - 4, w: labelX + lw + 8, h: H + 8 },
        dims: [
          { kind: 'h', id: 'icon.size', label: 'Size', x1: ix, x2: ix + icon, ya: iy, yb: iy, edge: top, side: 'above' },
          { kind: 'h', id: 'icon.inset', label: 'Padding', token: 's4', x1: line, x2: ix, ya: iy + icon, yb: iy + icon, edge: top + H, side: 'below' },
          ...(iconOnly
            ? [{ kind: 'h' as const, id: 'icon.end', label: 'Padding at the end', token: 's4', x1: ix + icon, x2: W - line, ya: iy + icon, yb: iy + icon, edge: top + H, side: 'below' as const, level: 1 }]
            : [{ kind: 'h' as const, id: 'icon.gap', label: 'Gap', token: 's2', x1: ix + icon, x2: labelX, ya: iy + icon, yb: ly + lineH, edge: top + H, side: 'below' as const, level: 1 }]),
        ],
      },
      {
        ...base,
        id: 'unread-dot',
        label: 'Unread dot',
        level: 4,
        side: 'end',
        x: dx - ring,
        y: dy - ring,
        w: dot + 2 * ring,
        h: dot + 2 * ring,
        r: dot / 2 + ring,
        paint: group(dotBits),
        context: ['pill', 'icon'],
        frame: { x: -4, y: top - 4, w: ix + icon + 3 + 28, h: H + 8 },
        dims: [
          { kind: 'h', id: 'unread-dot.size', label: 'Size', x1: dx, x2: dx + dot, ya: dy, yb: dy, edge: top, side: 'above' },
          { kind: 'h', id: 'unread-dot.ring', label: 'Ring', x1: dx + dot, x2: dx + dot + ring, ya: dy + dot / 2, yb: dy + dot / 2, edge: top, side: 'above', level: 1 },
          { kind: 'v', id: 'unread-dot.above', label: 'Above the icon', y1: dy, y2: iy, xa: dx + dot / 2, xb: ix + icon, edge: dx + dot + 10, side: 'end' },
          { kind: 'h', id: 'unread-dot.past', label: 'Past the icon', x1: ix + icon, x2: dx + dot, ya: iy + icon, yb: dy + dot, edge: top + H, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'label',
        label: 'Label',
        level: unread ? 5 : 4,
        side: 'end',
        x: labelX,
        y: ly,
        w: lw,
        h: lineH,
        paint: { kind: 'text', text, size: 13, line: lineH, weight: 500, color: v('ink-primary') },
        context: counted ? ['pill', 'count'] : ['pill'],
        frame: { x: labelX - 14, y: top, w: W - labelX + 14 + 4, h: H },
        dims: [
          { kind: 'h', id: 'label.width', label: 'Width', x1: labelX, x2: labelX + lw, ya: ly, yb: ly, edge: top, side: 'above' },
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'quickLink 13/16', y1: ly, y2: ly + lineH, xa: labelX, xb: labelX, edge: labelX - 14, side: 'start' },
          ...labelGap,
        ],
      },
      {
        ...base,
        id: 'count',
        label: 'Count',
        level: 5,
        side: 'end',
        x: cx,
        y: cy,
        w: cw,
        h: countH,
        r: countH / 2,
        paint: group(countBits),
        context: ['pill', 'label'],
        // The count with the whole label before it and the pill's end after it.
        frame: { x: labelX - 4, y: top - 4, w: W - labelX + 8, h: H + 8 },
        dims: [
          { kind: 'h', id: 'count.width', label: 'Width', x1: cx, x2: cx + cw, ya: cy, yb: cy, edge: top, side: 'above' },
          { kind: 'v', id: 'count.height', label: 'Height', y1: cy, y2: cy + countH, xa: cx + cw, xb: cx + cw, edge: W + 4, side: 'end' },
          { kind: 'h', id: 'count.gap', label: 'Gap', token: 's2', x1: cx - gap, x2: cx, ya: ly + lineH, yb: cy + countH, edge: top + H, side: 'below' },
          { kind: 'h', id: 'count.end', label: 'Padding', token: 's4', x1: cx + cw, x2: W - line, ya: cy + countH, yb: cy + countH, edge: top + H, side: 'below', level: 1 },
        ],
      },
    ];
    // Every form lists every piece. The ones a form does not have stay where they would stand.
    const gone = [...(counted ? ['unread-dot'] : ['count']), ...(unread ? [] : ['unread-dot']), ...(iconOnly ? ['label'] : [])];
    return pieces.map((piece) => (gone.includes(piece.id) ? { ...piece, absent: true } : piece));
  },
};

export default quickLinks;
