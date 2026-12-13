import { none, v, type Bit, type Model, type Rect } from '../exploded-types';

/** Three answers with a second line each, one row taken apart and the other two flat in the
    group: the spec's numbers at the comfortable density. */
const choiceGroup: Model = {
  id: 'choice-group',
  name: 'Choice group',
  names: [
    { id: 'label', label: 'Label', side: 'end' },
    { id: 'indicator', label: 'Circle' },
    { id: 'supporting-text', label: 'Supporting text', side: 'end' },
    { id: 'focus-ring', label: 'Focus ring' },
    { id: 'hairline', label: 'Line', side: 'end' },
    { id: 'row', label: 'Row' },
    { id: 'group', label: 'Group' },
  ],
  gap: 36,
  shade: 0.25,
  states: [
    { id: 'unselected', label: 'Unselected' },
    { id: 'selected', label: 'Selected' },
    { id: 'error', label: 'Error' },
    { id: 'focused', label: 'Focused' },
  ],
  build(env, state) {
    const selected = state === 'selected' || state === 'focused';
    const W = 360;
    const padX = 20;
    const padY = 12;
    const ring = 22;
    const gapX = 12;
    const rowH = 69;
    /** The row's box for the focus ring: padScreen - s2 in from each side, corners md - 6. */
    const boxX = padX - 8;
    const boxR = Math.max(0, env.radius('md') - 6);
    const H = rowH * 3 + 2;
    const labelText = 'Email';
    const supportText = 'A summary arrives the same day.';
    const labelW = env.text(labelText, 16, 500);
    const supportW = env.text(supportText, 14, 400);
    const bx = padX;
    const by = padY + 2;
    const tx = bx + ring + gapX;
    const labelY = padY;
    const supportY = labelY + 24 + 1;
    const dot = 12;
    const border = selected
      ? v('brand-primary')
      : state === 'error'
        ? v('negative-color')
        : v('hairlines-line-control');
    const circle = (y0: number, on: boolean): Bit[] => [
      {
        x: bx,
        y: y0 + by,
        w: ring,
        h: ring,
        r: ring / 2,
        paint: { kind: 'box', ring: { w: 2, color: on ? v('brand-primary') : border === v('brand-primary') ? v('hairlines-line-control') : border } },
      },
      {
        x: bx + (ring - dot) / 2,
        y: y0 + by + (ring - dot) / 2,
        w: dot,
        h: dot,
        r: dot / 2,
        paint: on ? { kind: 'box', fill: v('brand-primary') } : none,
      },
    ];
    const rowBits = (y0: number, label: string, support: string): Bit[] => [
      ...circle(y0, false),
      { x: tx, y: y0 + labelY, w: env.text(label, 16, 500), h: 24, r: 0, paint: { kind: 'text', text: label, size: 16, line: 24, weight: 500, color: v('ink-primary') } },
      { x: tx, y: y0 + supportY, w: env.text(support, 14, 400), h: 20, r: 0, paint: { kind: 'text', text: support, size: 14, line: 20, weight: 400, color: v('ink-secondary') } },
    ];
    const line = (y0: number): Bit => ({ x: 0, y: y0, w: W, h: 1, r: 0, paint: { kind: 'box', fill: v('hairlines-line') } });
    const groupBits: Bit[] = [
      line(rowH + 1 + rowH),
      ...rowBits(rowH + 1, 'Text message', 'Short alerts, at most one a day.'),
      ...rowBits((rowH + 1) * 2, 'Letter in the post', 'It takes about a week to reach you.'),
    ];
    const whole: Rect = { x: 0, y: 0, w: W, h: H };
    const first: Rect = { x: 0, y: 0, w: W, h: rowH + 1 };
    const words: Rect = { x: bx - 6, y: 0, w: tx + supportW + 12 - (bx - 6), h: rowH };
    const closeCircle: Rect = { x: 0, y: 0, w: 76, h: rowH };
    const base = { side: 'start' as const, r: 0, frame: whole };
    const end = { side: 'end' as const, r: 0, frame: whole };
    const indicatorBits = circle(0, selected);
    return [
      {
        ...base,
        id: 'group',
        label: 'Group',
        level: 0,
        ...whole,
        paint: { kind: 'group', bits: groupBits },
        context: ['row', 'hairline', 'indicator', 'label', 'supporting-text'],
        dims: [
          { kind: 'h', id: 'group.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'group.height', label: 'Height', y1: 0, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        ...base,
        id: 'row',
        label: 'Row',
        level: 1,
        x: 0,
        y: 0,
        w: W,
        h: rowH,
        paint: none,
        context: ['indicator', 'label', 'supporting-text'],
        frame: first,
        dims: [
          { kind: 'h', id: 'row.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'row.height', label: 'Height', token: 'rowH + supporting text', y1: 0, y2: rowH, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'row.pad', label: 'Side padding', token: 'padScreen', x1: 0, x2: padX, ya: rowH, yb: rowH, edge: rowH, side: 'below' },
          { kind: 'v', id: 'row.padTop', label: 'Top padding', token: 's3', y1: 0, y2: padY, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        ...end,
        id: 'hairline',
        label: 'Line',
        level: 1.5,
        x: 0,
        y: rowH,
        w: W,
        h: 1,
        paint: { kind: 'box', fill: v('hairlines-line') },
        context: ['row'],
        frame: { x: 0, y: rowH - 30, w: W, h: 60 },
        dims: [
          { kind: 'h', id: 'hairline.width', label: 'Width', x1: 0, x2: W, ya: rowH + 1, yb: rowH + 1, edge: rowH + 1, side: 'below' },
          { kind: 'v', id: 'hairline.height', label: 'Height', y1: rowH, y2: rowH + 1, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        ...base,
        id: 'focus-ring',
        label: 'Focus ring',
        level: 2,
        x: boxX - 4,
        y: 0 - 4,
        w: W - 2 * boxX + 8,
        h: rowH + 8,
        r: boxR + 4,
        paint: state === 'focused' ? { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } } : none,
        context: ['indicator', 'label'],
        frame: { x: -8, y: -8, w: 96, h: rowH + 16 },
        dims: [
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', x: boxX - 4, y: 0 - 4, r: boxR + 4 },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', x1: boxX - 4, x2: boxX - 2, y: rowH / 2 },
          { kind: 'in', id: 'focus-ring.gap', label: 'Gap', token: 's1 / 2', x1: boxX - 2, x2: boxX, y: rowH / 2 + 12 },
          { kind: 'h', id: 'focus-ring.inset', label: 'Inset', token: 'padScreen - s2', x1: 0, x2: boxX, ya: 0 + rowH, yb: 0 + rowH, edge: 0 + rowH, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'indicator',
        label: 'Circle',
        level: 3,
        x: bx,
        y: by,
        w: ring,
        h: ring,
        r: ring / 2,
        paint: { kind: 'group', bits: indicatorBits },
        context: ['row', 'label'],
        frame: closeCircle,
        dims: [
          { kind: 'h', id: 'indicator.width', label: 'Width', x1: bx, x2: bx + ring, ya: by, yb: by, edge: by, side: 'above' },
          { kind: 'v', id: 'indicator.height', label: 'Height', y1: by, y2: by + ring, xa: bx, xb: bx, edge: bx, side: 'start' },
          { kind: 'in', id: 'indicator.border', label: 'Border', token: 's1 / 2', x1: bx, x2: bx + 2, y: by + ring / 2 },
          ...(selected
            ? [{ kind: 'h' as const, id: 'indicator.dot', label: 'Dot', token: 's3', x1: bx + (ring - dot) / 2, x2: bx + (ring + dot) / 2, ya: by + (ring + dot) / 2, yb: by + (ring + dot) / 2, edge: by + ring, side: 'below' as const }]
            : []),
        ],
      },
      {
        ...end,
        id: 'label',
        label: 'Label',
        level: 3.4,
        x: tx,
        y: labelY,
        w: labelW,
        h: 24,
        paint: { kind: 'text', text: labelText, size: 16, line: 24, weight: 500, color: v('ink-primary') },
        context: ['indicator', 'supporting-text'],
        frame: words,
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'label 16/24', y1: labelY, y2: labelY + 24, xa: tx + labelW, xb: tx + labelW, edge: tx + labelW + 14, side: 'end' },
          { kind: 'h', id: 'label.gap', label: 'Gap to circle', token: 's3', x1: bx + ring, x2: tx, ya: labelY, yb: labelY, edge: labelY, side: 'above' },
        ],
      },
      {
        ...end,
        id: 'supporting-text',
        label: 'Supporting text',
        level: 2.6,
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

export default choiceGroup;
