import { none, v, type Model, type Rect } from '../exploded-types';

/** A row with a label and a line under it, and the switch at its end: the spec's numbers at the
    comfortable density. */
const switchRow: Model = {
  id: 'switch',
  name: 'Switch',
  names: [
    { id: 'loading-indicator', label: 'Loading indicator', side: 'end' },
    { id: 'thumb', label: 'Thumb', side: 'end' },
    { id: 'track-fill', label: 'Track fill', side: 'end' },
    { id: 'track-outline', label: 'Track outline', side: 'end' },
    { id: 'switch', label: 'Switch', side: 'end' },
    { id: 'label', label: 'Label' },
    { id: 'supporting-text', label: 'Supporting text' },
    { id: 'focus-ring', label: 'Focus ring' },
    { id: 'row', label: 'Row' },
  ],
  gap: 30,
  states: [
    { id: 'off', label: 'Off' },
    { id: 'on', label: 'On' },
    { id: 'focused', label: 'Focused' },
    { id: 'loading', label: 'Loading' },
  ],
  build(env, state) {
    const on = state === 'on' || state === 'loading';
    const W = 328;
    const padX = 20;
    const padY = 12;
    const labelText = 'Payday alerts';
    const supportText = 'A note the morning you are paid.';
    const labelW = env.text(labelText, 16, 400);
    const supportW = env.text(supportText, 14, 400);
    const labelY = padY;
    const supportY = labelY + 24 + 1;
    const H = padY + 24 + 1 + 20 + padY;
    const trackW = 42;
    const trackH = 25;
    const tx = W - padX - trackW;
    const ty = padY + 2;
    const thumb = 19;
    const thumbX = on ? tx + trackW - 2 - thumb : tx + 2;
    const thumbY = ty + (trackH - thumb) / 2;
    const spin = 11;
    /** The row's box for the focus ring: padScreen - s2 in from each side, corners md - 6. */
    const boxX = padX - 8;
    const boxR = Math.max(0, env.radius('md') - 6);
    const whole: Rect = { x: 0, y: 0, w: W, h: H };
    /** The switch with a little room round it: what the plate frames for its small pieces. */
    const close: Rect = { x: tx - 16, y: ty - 8, w: trackW + 26, h: trackH + 16 };
    const base = { side: 'start' as const, r: 0, frame: whole };
    const end = { side: 'end' as const, r: 0, frame: close };
    return [
      {
        ...base,
        id: 'row',
        label: 'Row',
        level: 0,
        ...whole,
        paint: none,
        context: ['label', 'supporting-text', 'track-outline', 'track-fill', 'thumb'],
        dims: [
          { kind: 'h', id: 'row.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'row.height', label: 'Height', token: 'at least rowH', y1: 0, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'row.pad', label: 'Side padding', token: 'padScreen', x1: 0, x2: padX, ya: H, yb: labelY + 24, edge: H, side: 'below' },
          { kind: 'v', id: 'row.padTop', label: 'Top padding', token: 's3', y1: 0, y2: padY, xa: W, xb: tx + trackW, edge: W, side: 'end' },
        ],
      },
      {
        ...base,
        id: 'focus-ring',
        label: 'Focus ring',
        level: 1,
        x: boxX - 4,
        y: -4,
        w: W - 2 * boxX + 8,
        h: H + 8,
        r: boxR + 4,
        paint: state === 'focused' ? { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } } : none,
        context: ['label', 'supporting-text'],
        frame: { x: -8, y: -8, w: 96, h: H + 16 },
        dims: [
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', x: boxX - 4, y: -4, r: boxR + 4 },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', x1: boxX - 4, x2: boxX - 2, y: H / 2 },
          { kind: 'in', id: 'focus-ring.gap', label: 'Gap', token: 's1 / 2', x1: boxX - 2, x2: boxX, y: H / 2 + 12 },
          { kind: 'h', id: 'focus-ring.inset', label: 'Inset', token: 'padScreen - s2', x1: 0, x2: boxX, ya: H, yb: H, edge: H, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'supporting-text',
        label: 'Supporting text',
        level: 2,
        x: padX,
        y: supportY,
        w: supportW,
        h: 20,
        paint: { kind: 'text', text: supportText, size: 14, line: 20, weight: 400, color: v('ink-secondary') },
        context: ['label'],
        dims: [
          { kind: 'v', id: 'supporting-text.line', label: 'Line height', token: 'bodySmall 14/20', y1: supportY, y2: supportY + 20, xa: padX, xb: padX, edge: padX, side: 'start' },
          { kind: 'v', id: 'supporting-text.gap', label: 'Gap', token: 'listRowLineGap', y1: labelY + 24, y2: supportY, xa: padX + labelW, xb: padX + supportW, edge: padX + supportW, side: 'end' },
          { kind: 'h', id: 'supporting-text.inset', label: 'Inset', token: 'padScreen', x1: 0, x2: padX, ya: supportY + 20, yb: supportY + 20, edge: supportY + 20, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'label',
        label: 'Label',
        level: 2,
        x: padX,
        y: labelY,
        w: labelW,
        h: 24,
        paint: { kind: 'text', text: labelText, size: 16, line: 24, weight: 400, color: v(state === 'loading' ? 'ink-quaternary' : 'ink-primary') },
        context: ['supporting-text'],
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'body 16/24', y1: labelY, y2: labelY + 24, xa: padX, xb: padX, edge: padX, side: 'start' },
          { kind: 'h', id: 'label.inset', label: 'Inset', token: 'padScreen', x1: 0, x2: padX, ya: labelY, yb: labelY, edge: labelY, side: 'above' },
          { kind: 'h', id: 'label.gap', label: 'Gap to switch', token: 's3', x1: tx - 12, x2: tx, ya: ty, yb: ty, edge: ty, side: 'above' },
        ],
      },
      {
        ...end,
        id: 'switch',
        label: 'Switch',
        level: 2,
        x: tx,
        y: ty,
        w: trackW,
        h: trackH,
        r: trackH / 2,
        paint: none,
        context: ['track-outline', 'track-fill', 'thumb'],
        dims: [
          { kind: 'h', id: 'switch.width', label: 'Width', x1: tx, x2: tx + trackW, ya: ty, yb: ty, edge: ty, side: 'above' },
          { kind: 'v', id: 'switch.height', label: 'Height', y1: ty, y2: ty + trackH, xa: tx, xb: tx, edge: tx, side: 'start' },
          { kind: 'h', id: 'switch.inset', label: 'End inset', token: 'padScreen', x1: tx + trackW, x2: W, ya: ty + trackH, yb: ty + trackH, edge: ty + trackH, side: 'below' },
        ],
      },
      {
        ...end,
        id: 'track-outline',
        label: 'Track outline',
        level: 3,
        x: tx,
        y: ty,
        w: trackW,
        h: trackH,
        r: trackH / 2,
        paint: { kind: 'box', ring: { w: 1, color: v(on ? 'wayfinding-active' : 'hairlines-line-control') } },
        context: ['track-fill'],
        dims: [
          { kind: 'in', id: 'track-outline.stroke', label: 'Stroke', token: 's1 / 4', x1: tx, x2: tx + 1, y: ty + trackH / 2 },
          { kind: 'h', id: 'track-outline.width', label: 'Width', x1: tx, x2: tx + trackW, ya: ty, yb: ty, edge: ty, side: 'above' },
        ],
      },
      {
        ...end,
        id: 'track-fill',
        label: 'Track fill',
        level: 4,
        x: tx + 1,
        y: ty + 1,
        w: trackW - 2,
        h: trackH - 2,
        r: (trackH - 2) / 2,
        paint: { kind: 'box', fill: v(on ? 'wayfinding-active' : 'surfaces-surface2') },
        context: ['track-outline'],
        dims: [
          { kind: 'h', id: 'track-fill.width', label: 'Width', x1: tx + 1, x2: tx + trackW - 1, ya: ty + 1, yb: ty + 1, edge: ty, side: 'above' },
          { kind: 'v', id: 'track-fill.height', label: 'Height', y1: ty + 1, y2: ty + trackH - 1, xa: tx + trackW - 1, xb: tx + trackW - 1, edge: tx + trackW, side: 'end' },
          { kind: 'in', id: 'track-fill.inset', label: 'Inset', x1: tx, x2: tx + 1, y: ty + trackH / 2 },
        ],
      },
      {
        ...end,
        id: 'thumb',
        label: 'Thumb',
        level: 5,
        x: thumbX,
        y: thumbY,
        w: thumb,
        h: thumb,
        r: thumb / 2,
        paint: { kind: 'box', fill: v(on ? 'wayfinding-on-active' : 'surfaces-surface') },
        context: ['track-outline', 'track-fill'],
        dims: [
          { kind: 'h', id: 'thumb.size', label: 'Size', x1: thumbX, x2: thumbX + thumb, ya: thumbY, yb: thumbY, edge: ty, side: 'above' },
          on
            ? { kind: 'h', id: 'thumb.inset', label: 'Inset', x1: thumbX + thumb, x2: tx + trackW, ya: ty + trackH, yb: ty + trackH, edge: ty + trackH, side: 'below' }
            : { kind: 'h', id: 'thumb.inset', label: 'Inset', x1: tx, x2: thumbX, ya: ty + trackH, yb: ty + trackH, edge: ty + trackH, side: 'below' },
          on
            ? { kind: 'h', id: 'thumb.travel', label: 'Travel', x1: tx + 2, x2: thumbX, ya: ty + trackH, yb: thumbY + thumb, edge: ty + trackH, side: 'below' }
            : { kind: 'h', id: 'thumb.travel', label: 'Travel', x1: thumbX + thumb, x2: tx + trackW - 2, ya: thumbY + thumb, yb: ty + trackH, edge: ty + trackH, side: 'below' },
        ],
      },
      {
        ...end,
        id: 'loading-indicator',
        label: 'Loading indicator',
        level: 6,
        x: thumbX + (thumb - spin) / 2,
        y: thumbY + (thumb - spin) / 2,
        w: spin,
        h: spin,
        r: spin / 2,
        paint: state === 'loading' ? { kind: 'arc', stroke: 2, color: v('wayfinding-active') } : none,
        context: ['track-outline', 'track-fill', 'thumb'],
        dims: [
          { kind: 'h', id: 'loading-indicator.size', label: 'Size', x1: thumbX + (thumb - spin) / 2, x2: thumbX + (thumb + spin) / 2, ya: thumbY + 4, yb: thumbY + 4, edge: ty, side: 'above' },
          { kind: 'in', id: 'loading-indicator.pad', label: 'Padding', token: 's1', x1: thumbX, x2: thumbX + 4, y: thumbY + thumb / 2 },
        ],
      },
    ];
  },
};

export default switchRow;
