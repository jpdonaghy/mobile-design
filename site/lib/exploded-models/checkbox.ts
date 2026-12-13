import { none, v, type Bit, type Model, type Rect } from '../exploded-types';

const CHECK = 'M2.5 6.5 5 9l4.5-5.5';

/** A row with a box, a label and a line of supporting text: the spec's numbers at the
    comfortable density. */
const checkbox: Model = {
  id: 'checkbox',
  name: 'Checkbox',
  names: [
    { id: 'label', label: 'Label', side: 'end' },
    { id: 'indicator', label: 'Box' },
    { id: 'supporting-text', label: 'Supporting text', side: 'end' },
    { id: 'focus-ring', label: 'Focus ring' },
    { id: 'row', label: 'Row' },
  ],
  gap: 36,
  states: [
    { id: 'unchecked', label: 'Unchecked' },
    { id: 'checked', label: 'Checked' },
    { id: 'error', label: 'Error' },
    { id: 'focused', label: 'Focused' },
  ],
  build(env, state) {
    const checked = state === 'checked';
    const W = 360;
    const padX = 20;
    const padY = 12;
    const box = 22;
    const gapX = 12;
    const labelText = 'Notify my manager';
    const supportText = 'They get a short note when you submit.';
    const labelW = env.text(labelText, 16, 500);
    const supportW = env.text(supportText, 14, 400);
    const H = padY + 24 + 1 + 20 + padY;
    const bx = padX;
    const by = padY + 2;
    const tx = bx + box + gapX;
    const labelY = padY;
    const supportY = labelY + 24 + 1;
    const glyph = 12;
    const gx = bx + (box - glyph) / 2;
    const gy = by + (box - glyph) / 2;
    /** The row's box for the focus ring: padScreen - s2 in from each side, corners md - 6. */
    const boxX = padX - 8;
    const boxR = Math.max(0, env.radius('md') - 6);
    const whole: Rect = { x: 0, y: 0, w: W, h: H };
    // The two lines of text, and the box beside them: close enough to read, with both lines whole.
    const words: Rect = { x: bx - 6, y: 0, w: tx + Math.max(labelW, supportW) + 12 - (bx - 6), h: H };
    const xs = env.radius('xs');
    const closeBox: Rect = { x: 0, y: 0, w: 76, h: H };
    const border = checked
      ? v('brand-primary')
      : state === 'error'
        ? v('negative-color')
        : v('hairlines-line-control');
    const bits: Bit[] = [
      {
        x: bx,
        y: by,
        w: box,
        h: box,
        r: xs,
        paint: { kind: 'box', fill: checked ? v('brand-primary') : undefined, ring: { w: 2, color: border } },
      },
      {
        x: gx,
        y: gy,
        w: glyph,
        h: glyph,
        r: 0,
        paint: checked ? { kind: 'icon', d: CHECK, view: 12, stroke: 1.8, color: v('brand-ink') } : none,
      },
    ];
    const base = { side: 'start' as const, r: 0, frame: whole };
    const end = { side: 'end' as const, r: 0, frame: whole };
    return [
      {
        ...base,
        id: 'row',
        label: 'Row',
        level: 0,
        ...whole,
        paint: none,
        context: ['indicator', 'label', 'supporting-text'],
        dims: [
          { kind: 'h', id: 'row.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'row.height', label: 'Height', token: 'at least rowH', y1: 0, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'row.pad', label: 'Side padding', token: 'padScreen', x1: 0, x2: padX, ya: H, yb: H, edge: H, side: 'below' },
          { kind: 'v', id: 'row.padTop', label: 'Top padding', token: 's3', y1: 0, y2: padY, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        ...base,
        id: 'focus-ring',
        label: 'Focus ring',
        level: 1,
        x: boxX - 4,
        y: 0 - 4,
        w: W - 2 * boxX + 8,
        h: H + 8,
        r: boxR + 4,
        paint: state === 'focused' ? { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } } : none,
        context: ['indicator', 'label'],
        frame: { x: -8, y: -8, w: 96, h: H + 16 },
        dims: [
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', x: boxX - 4, y: 0 - 4, r: boxR + 4 },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', x1: boxX - 4, x2: boxX - 2, y: H / 2 },
          { kind: 'in', id: 'focus-ring.gap', label: 'Gap', token: 's1 / 2', x1: boxX - 2, x2: boxX, y: H / 2 + 12 },
          { kind: 'h', id: 'focus-ring.inset', label: 'Inset', token: 'padScreen - s2', x1: 0, x2: boxX, ya: 0 + H, yb: 0 + H, edge: 0 + H, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'indicator',
        label: 'Box',
        level: 2,
        x: bx,
        y: by,
        w: box,
        h: box,
        r: 6,
        paint: { kind: 'group', bits },
        context: ['row', 'label'],
        frame: closeBox,
        dims: [
          { kind: 'h', id: 'indicator.width', label: 'Width', x1: bx, x2: bx + box, ya: by, yb: by, edge: by, side: 'above' },
          { kind: 'v', id: 'indicator.height', label: 'Height', y1: by, y2: by + box, xa: bx, xb: bx, edge: bx, side: 'start' },
          { kind: 'in', id: 'indicator.border', label: 'Border', token: 's1 / 2', x1: bx, x2: bx + 2, y: by + box / 2 },
          { kind: 'r', id: 'indicator.corner', label: 'Corner', token: 'radius.xs', x: bx, y: by, r: xs },
        ],
      },
      {
        ...end,
        id: 'label',
        label: 'Label',
        level: 3,
        x: tx,
        y: labelY,
        w: labelW,
        h: 24,
        paint: { kind: 'text', text: labelText, size: 16, line: 24, weight: 500, color: v('ink-primary') },
        context: ['indicator', 'supporting-text'],
        frame: words,
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'label 16/24', y1: labelY, y2: labelY + 24, xa: tx + labelW, xb: tx + labelW, edge: tx + labelW, side: 'end' },
          { kind: 'h', id: 'label.gap', label: 'Gap to box', token: 's3', x1: bx + box, x2: tx, ya: by, yb: labelY, edge: labelY, side: 'above' },
        ],
      },
      {
        ...end,
        id: 'supporting-text',
        label: 'Supporting text',
        level: 2,
        x: tx,
        y: supportY,
        w: supportW,
        h: 20,
        paint: { kind: 'text', text: supportText, size: 14, line: 20, weight: 400, color: v('ink-secondary') },
        context: ['label'],
        frame: words,
        dims: [
          { kind: 'v', id: 'supporting-text.line', label: 'Line height', token: 'bodySmall 14/20', y1: supportY, y2: supportY + 20, xa: tx + supportW, xb: tx + supportW, edge: tx + supportW, side: 'end' },
          { kind: 'v', id: 'supporting-text.gap', label: 'Gap', token: 'listRowLineGap', y1: labelY + 24, y2: supportY, xa: tx, xb: tx, edge: tx, side: 'start' },
        ],
      },
    ];
  },
};

export default checkbox;
