import { v, type Model, type Paint, type Rect } from '../exploded-types';

/** A tick, as a line on a 15 grid. */
const TICK = 'M3 8l3 3 6-7';

const badge: Model = {
  id: 'badge',
  name: 'Badge',
  names: [
    { id: 'label', label: 'Label', side: 'end' },
    { id: 'icon', label: 'Icon', side: 'end' },
    { id: 'dot', label: 'Dot' },
    { id: 'container', label: 'Pill' },
  ],
  states: [
    { id: 'soft', label: 'Soft' },
    { id: 'solid', label: 'Solid' },
    { id: 'outline', label: 'Outline' },
  ],
  gap: 36,
  build(env, state) {
    const padX = 10;
    const H = 22;
    const dotD = 8;
    const dotGap = 5;
    const icon = 15;
    const iconGap = 4;
    const line = 12;
    const text = 'Paid';
    const lw = env.text(text, 12, 500);
    const dotX = padX;
    const iconX = dotX + dotD + dotGap;
    const labelX = iconX + icon + iconGap;
    const W = labelX + lw + padX;
    const dotY = (H - dotD) / 2;
    const iconY = (H - icon) / 2;
    const labelY = (H - line) / 2;
    const r = H / 2;

    const solid = state === 'solid';
    const outline = state === 'outline';
    const fg = solid ? v('brand-ink') : v('positive-color');
    const dotColor = solid ? v('brand-ink') : v('positive-color');
    const pill: Paint = solid
      ? { kind: 'box', fill: v('positive-color') }
      : outline
        ? { kind: 'box', ring: { w: 1, color: v('positive-color') } }
        : { kind: 'box', fill: v('positive-soft') };

    const whole: Rect = { x: -4, y: -4, w: W + 8, h: H + 8 };
    const base = { side: 'start' as const, r: 0 };
    return [
      {
        ...base,
        id: 'container',
        label: 'Pill',
        level: 0,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r,
        paint: pill,
        context: [],
        frame: whole,
        dims: [
          { kind: 'v', id: 'container.height', label: 'Height', token: 'md 22', y1: 0, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'r', id: 'container.corner', label: 'Corner', token: 'radius.pill', x: 0, y: 0, r },
          ...(outline ? [{ kind: 'in' as const, id: 'container.border', label: 'Border', x1: W - 1, x2: W, y: H / 2 }] : []),
        ],
      },
      {
        ...base,
        id: 'dot',
        label: 'Dot',
        level: 0.8,
        x: dotX,
        y: dotY,
        w: dotD,
        h: dotD,
        r: dotD / 2,
        paint: { kind: 'box', fill: dotColor },
        context: ['container', 'icon'],
        frame: { x: -4, y: -4, w: iconX + icon + 8, h: H + 8 },
        dims: [
          { kind: 'h', id: 'dot.size', label: 'Size', token: 'badgeDotLarge', x1: dotX, x2: dotX + dotD, ya: dotY, yb: dotY, edge: 0, side: 'above' },
          { kind: 'h', id: 'dot.inset', label: 'Inset', token: 'badgePadMdX', x1: 0, x2: dotX, ya: dotY + dotD, yb: dotY + dotD, edge: H, side: 'below' },
          { kind: 'h', id: 'dot.gap', label: 'Gap', token: 'badgeGap', x1: dotX + dotD, x2: iconX, ya: dotY + dotD, yb: dotY + dotD, edge: H, side: 'below', level: 1 },
        ],
      },
      {
        ...base,
        id: 'icon',
        label: 'Icon',
        level: 1.6,
        side: 'end',
        x: iconX,
        y: iconY,
        w: icon,
        h: icon,
        paint: { kind: 'icon', d: TICK, view: 15, stroke: 1.5, color: fg },
        context: ['container', 'label'],
        frame: { x: dotX + dotD, y: -4, w: W - dotX - dotD + 4, h: H + 8 },
        dims: [
          { kind: 'h', id: 'icon.size', label: 'Size', token: 'label + badgePadSmY', x1: iconX, x2: iconX + icon, ya: iconY, yb: iconY, edge: 0, side: 'above' },
          { kind: 'h', id: 'icon.gap', label: 'Gap', token: 's1', x1: iconX + icon, x2: labelX, ya: iconY + icon, yb: iconY + icon, edge: H, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'label',
        label: 'Label',
        level: 2.4,
        side: 'end',
        x: labelX,
        y: labelY,
        w: lw,
        h: line,
        paint: { kind: 'text', text, size: 12, line, weight: 500, color: fg },
        context: ['container'],
        frame: { x: labelX - 8, y: -4, w: lw + 8 + padX + 8, h: H + 8 },
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'badge 12/12', y1: labelY, y2: labelY + line, xa: labelX, xb: labelX, edge: labelX, side: 'start' },
          { kind: 'h', id: 'label.inset', label: 'Side padding', token: 'badgePadMdX', x1: labelX + lw, x2: W, ya: labelY + line, yb: labelY + line, edge: H, side: 'below' },
          { kind: 'v', id: 'label.above', label: 'Top padding', token: 'badgePadMdY', y1: 0, y2: labelY, xa: labelX + lw, xb: labelX + lw, edge: labelX + lw, side: 'end' },
        ],
      },
    ];
  },
};

export default badge;
