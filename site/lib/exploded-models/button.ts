import { none, v, type Dim, type Model, type Rect } from '../exploded-types';

const ARROW = 'M3.5 9h11M10 4.5 14.5 9 10 13.5';

const button: Model = {
  id: 'button',
  name: 'Button',
  names: [
    { id: 'end-icon', label: 'End icon' },
    { id: 'label', label: 'Label' },
    { id: 'focus-ring', label: 'Focus ring' },
    { id: 'press-layer', label: 'Press layer' },
    { id: 'container', label: 'Container' },
    { id: 'hit-area', label: 'Tap area' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'focused', label: 'Focused' },
  ],
  build(env, state) {
    const H = 48;
    const pad = 16;
    const gap = 8;
    const icon = 18;
    const line = 24;
    const textWidth = env.text('Continue', 16, 500);
    const W = pad + textWidth + gap + icon + pad;
    const r = Math.min(env.radius('md'), H / 2);
    const lx = pad;
    const ly = (H - line) / 2;
    const ix = pad + textWidth + gap;
    const iy = (H - icon) / 2;
    const whole: Rect = { x: -4, y: -4, w: W + 8, h: H + 8 };
    const size = (prefix: string, token?: string): Dim[] => [
      { kind: 'h', id: `${prefix}.width`, label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
      { kind: 'v', id: `${prefix}.height`, label: 'Height', token, y1: 0, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
    ];
    const base = { side: 'start' as const, x: 0, y: 0, w: W, h: H, r, frame: whole };
    return [
      { ...base, id: 'hit-area', label: 'Tap area', level: 0, r: 0, paint: none, context: ['container'], dims: size('hit-area', 'at least 48') },
      {
        ...base,
        id: 'container',
        label: 'Container',
        level: 1,
        paint: { kind: 'box', fill: v('brand-primary') },
        context: [],
        dims: [...size('container', 'controlH'), { kind: 'r', id: 'container.corner', label: 'Corner', token: 'radius.md', x: 0, y: 0, r }],
      },
      {
        ...base,
        id: 'press-layer',
        label: 'Press layer',
        level: 2,
        paint: state === 'pressed' ? { kind: 'box', fill: v('brand-press') } : none,
        context: ['container'],
        dims: size('press-layer'),
      },
      {
        ...base,
        id: 'focus-ring',
        label: 'Focus ring',
        level: 3,
        x: -4,
        y: -4,
        w: W + 8,
        h: H + 8,
        r: r + 4,
        paint: state === 'focused' ? { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } } : none,
        context: ['container'],
        frame: { x: -8, y: -8, w: 46, h: 40 },
        dims: [
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', x: -4, y: -4, r: r + 4 },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', x1: -4, x2: -2, y: 19 },
          { kind: 'in', id: 'focus-ring.gap', label: 'Gap', token: 's1 / 2', x1: -2, x2: 0, y: 26 },
        ],
      },
      {
        ...base,
        id: 'label',
        label: 'Label',
        level: 4,
        x: lx,
        y: ly,
        w: textWidth,
        h: line,
        r: 0,
        paint: { kind: 'text', text: 'Continue', size: 16, line: 24, weight: 500, color: v('brand-ink') },
        context: ['container'],
        dims: [
          { kind: 'h', id: 'label.width', label: 'Width', x1: lx, x2: lx + textWidth, ya: ly, yb: ly, edge: 0, side: 'above' },
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'label 16/24', y1: ly, y2: ly + line, xa: lx, xb: lx, edge: 0, side: 'start' },
          { kind: 'h', id: 'label.inset', label: 'Inset', token: 's4', x1: 0, x2: lx, ya: H, yb: ly + line, edge: H, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'end-icon',
        label: 'End icon',
        level: 5,
        x: ix,
        y: iy,
        w: icon,
        h: icon,
        r: 0,
        paint: { kind: 'icon', d: ARROW, view: 18, stroke: 1.8, color: v('brand-ink') },
        context: ['container', 'label'],
        frame: { x: ix - gap - 18, y: -4, w: 18 + gap + icon + pad + 6, h: H + 8 },
        dims: [
          { kind: 'h', id: 'end-icon.size', label: 'Size', x1: ix, x2: ix + icon, ya: iy, yb: iy, edge: 0, side: 'above' },
          { kind: 'h', id: 'end-icon.gap', label: 'Gap', token: 's2', x1: ix - gap, x2: ix, ya: ly + line, yb: iy + icon, edge: H, side: 'below' },
          { kind: 'h', id: 'end-icon.inset', label: 'Inset', token: 's4', x1: ix + icon, x2: W, ya: iy + icon, yb: H, edge: H, side: 'below' },
        ],
      },
    ];
  },
};

export default button;
