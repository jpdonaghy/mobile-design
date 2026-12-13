import { none, v, type Model, type Paint, type Rect } from '../exploded-types';

const CHECK = 'M10 2a8 8 0 1 0 0 16a8 8 0 1 0 0-16ZM6.5 10.2 9 12.7l4.5-5';
const CROSS = 'M3.5 3.5l9 9M12.5 3.5l-9 9';

/** The white of the inverse ink at a share, for the border, the action's edge and the press wash:
    the spec gives them as shares of that ink. */
const wash = (share: string) => `color-mix(in srgb, ${v('ink-on-inverse')} ${share}, transparent)`;

/** A dark pill with a glyph, a message, an action and a close: the spec's numbers at the
    comfortable density, with the close shown as for a toast that stays. */
const toast: Model = {
  id: 'toast',
  name: 'Toast',
  names: [
    { id: 'close', label: 'Close', side: 'end' },
    { id: 'action-pill', label: 'Action', side: 'end' },
    { id: 'message', label: 'Message', side: 'end' },
    { id: 'focus-ring', label: 'Focus ring', side: 'end' },
    { id: 'press-layer', label: 'Press layer', side: 'end' },
    { id: 'leading-glyph', label: 'Glyph' },
    { id: 'pill-surface', label: 'Pill' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'focused', label: 'Focused' },
    { id: 'working', label: 'Working' },
  ],
  build(env, state) {
    const working = state === 'working';
    const W = 360;
    const H = working ? 48 : 68;
    const padX = 16;
    const glyph = 20;
    const gap = 12;
    const line = 24;
    const tap = 44;
    const actionH = 40;
    const label = working ? 'Sending timesheet…' : 'Timesheet sent';
    const aw = env.text('Undo', 16, 500) + 24;
    /** The close and the action stand where they do with the pill at its full height. */
    const cx = W - padX - tap;
    const ax = cx - 8 - aw;
    const cy = (H - tap) / 2;
    const ay = (H - actionH) / 2;
    const msgX = padX + glyph + gap;
    const msgW = ax - gap - msgX;
    const msgY = (H - line) / 2;
    const gy = msgY + (line - glyph) / 2;
    const rPill = env.radius('lg');
    const whole: Rect = { x: -8, y: -8, w: W + 16, h: H + 16 };
    const aFrame: Rect = { x: ax - 40, y: -4, w: aw + 80, h: H + 8 };
    const base = { side: 'start' as const, r: 0, frame: whole };
    const end = { side: 'end' as const, r: 0, frame: whole };
    const actionBox = { x: ax, y: ay, w: aw, h: actionH };
    const closeBox = { x: cx, y: cy, w: tap, h: tap };
    const glyphPaint: Paint = working
      ? {
          kind: 'group',
          bits: [{ x: padX + 2, y: gy + 2, w: 16, h: 16, r: 0, paint: { kind: 'arc', stroke: 2, color: v('ink-on-inverse') } }],
        }
      : { kind: 'icon', d: CHECK, view: 20, stroke: 1.7, color: v('on-inverse-positive') };
    const shown = !working;
    return [
      {
        ...base,
        id: 'pill-surface',
        label: 'Pill',
        level: 0,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: rPill,
        paint: { kind: 'box', fill: v('surfaces-inverse'), ring: { w: 1, color: wash('8%') } },
        context: [],
        dims: [
          { kind: 'h', id: 'pill-surface.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'pill-surface.height', label: 'Height', token: 'at least 48', y1: 0, y2: H, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'r', id: 'pill-surface.corner', label: 'Corner', token: 'radius.lg', x: 0, y: 0, r: rPill },
          { kind: 'in', id: 'pill-surface.border', label: 'Border', x1: 0, x2: 1, y: H / 2 },
        ],
      },
      {
        ...end,
        id: 'press-layer',
        label: 'Press layer',
        level: 1,
        ...actionBox,
        r: actionH / 2,
        frame: aFrame,
        paint: state === 'pressed' ? { kind: 'box', fill: wash('calc(var(--aura-tint-opacity) * 100%)') } : none,
        context: ['pill-surface', 'action-pill'],
        dims: [
          { kind: 'h', id: 'press-layer.width', label: 'Width', x1: ax, x2: ax + aw, ya: ay, yb: ay, edge: 0, side: 'above' },
          { kind: 'v', id: 'press-layer.height', label: 'Height', y1: ay, y2: ay + actionH, xa: ax + aw, xb: ax + aw, edge: ax + aw, side: 'end' },
          { kind: 'r', id: 'press-layer.corner', label: 'Corner', token: 'radius.pill', x: ax, y: ay, r: actionH / 2 },
        ],
      },
      {
        ...end,
        id: 'focus-ring',
        label: 'Focus ring',
        level: 2,
        x: ax - 2,
        y: ay - 2,
        w: aw + 4,
        h: actionH + 4,
        r: actionH / 2 + 2,
        frame: aFrame,
        paint: state === 'focused' ? { kind: 'box', ring: { w: 2, color: v('ink-on-inverse') } } : none,
        context: ['pill-surface', 'action-pill'],
        dims: [
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', x: ax - 2, y: ay - 2, r: actionH / 2 + 2 },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', x1: ax - 2, x2: ax, y: H / 2 },
          { kind: 'h', id: 'focus-ring.width', label: 'Width', x1: ax - 2, x2: ax + aw + 2, ya: ay - 2, yb: ay - 2, edge: 0, side: 'above' },
        ],
      },
      {
        ...base,
        id: 'leading-glyph',
        label: 'Glyph',
        level: 3,
        x: padX,
        y: gy,
        w: glyph,
        h: glyph,
        frame: { x: -8, y: -8, w: 76, h: H + 16 },
        paint: glyphPaint,
        context: ['pill-surface', 'message'],
        dims: [
          { kind: 'h', id: 'leading-glyph.size', label: 'Size', x1: padX, x2: padX + glyph, ya: gy, yb: gy, edge: 0, side: 'above' },
          { kind: 'h', id: 'leading-glyph.inset', label: 'Inset', token: 's4', x1: 0, x2: padX, ya: H, yb: gy + glyph, edge: H, side: 'below' },
          { kind: 'h', id: 'leading-glyph.gap', label: 'Gap', token: 's3', x1: padX + glyph, x2: msgX, ya: gy + glyph, yb: msgY + line, edge: H, side: 'below', level: 1 },
        ],
      },
      {
        ...end,
        id: 'message',
        anchor: { x: msgX + env.text(label, 16, 400), y: msgY },
        label: 'Message',
        level: 3,
        x: msgX,
        y: msgY,
        w: msgW,
        h: line,
        frame: { x: msgX - 40, y: -8, w: msgW + 80, h: H + 16 },
        paint: { kind: 'text', text: label, size: 16, line, weight: 400, color: v('ink-on-inverse') },
        context: ['pill-surface', 'leading-glyph'],
        dims: [
          { kind: 'h', id: 'message.width', label: 'Width', x1: msgX, x2: msgX + msgW, ya: msgY, yb: msgY, edge: 0, side: 'above' },
          { kind: 'v', id: 'message.line', label: 'Line height', token: 'body 16/24', y1: msgY, y2: msgY + line, xa: msgX + msgW, xb: msgX + msgW, edge: msgX + msgW, side: 'end' },
          { kind: 'h', id: 'message.gap', label: 'Gap to action', token: 's3', x1: ax - gap, x2: ax, ya: msgY + line, yb: ay + actionH, edge: H, side: 'below' },
        ],
      },
      {
        ...end,
        id: 'action-pill',
        label: 'Action',
        level: 4,
        ...actionBox,
        r: actionH / 2,
        frame: aFrame,
        paint: shown
          ? {
              kind: 'group',
              bits: [
                { ...actionBox, r: actionH / 2, paint: { kind: 'box', ring: { w: 1, color: wash('40%') } } },
                { x: ax + 12, y: ay + 8, w: aw - 24, h: line, r: 0, paint: { kind: 'text', text: 'Undo', size: 16, line, weight: 500, color: v('ink-on-inverse') } },
              ],
            }
          : none,
        context: ['pill-surface', 'press-layer'],
        dims: [
          { kind: 'h', id: 'action-pill.width', label: 'Width', x1: ax, x2: ax + aw, ya: ay, yb: ay, edge: 0, side: 'above' },
          { kind: 'v', id: 'action-pill.height', label: 'Height', token: '40 in 44', y1: ay, y2: ay + actionH, xa: ax + aw, xb: ax + aw, edge: ax + aw, side: 'end' },
          { kind: 'h', id: 'action-pill.pad', label: 'Side padding', token: 's3', x1: ax, x2: ax + 12, ya: ay + actionH, yb: ay + actionH, edge: H, side: 'below' },
          { kind: 'h', id: 'action-pill.gap', label: 'Gap to close', token: 's2', x1: ax + aw, x2: cx, ya: ay + actionH, yb: cy + tap, edge: H, side: 'below', level: 1 },
        ],
      },
      {
        ...end,
        id: 'close',
        label: 'Close',
        level: 5,
        ...closeBox,
        frame: { x: cx - 48, y: -8, w: tap + 48 + padX + 8, h: H + 16 },
        paint: shown
          ? { kind: 'group', bits: [{ x: cx + 14, y: cy + 14, w: 16, h: 16, r: 0, paint: { kind: 'icon', d: CROSS, view: 16, stroke: 1.6, color: v('ink-on-inverse') } }] }
          : none,
        context: ['pill-surface', 'action-pill'],
        dims: [
          { kind: 'h', id: 'close.width', label: 'Tap area', token: 'touchTarget', x1: cx, x2: cx + tap, ya: cy, yb: cy, edge: 0, side: 'above' },
          { kind: 'v', id: 'close.height', label: 'Height', y1: cy, y2: cy + tap, xa: cx + tap, xb: cx + tap, edge: cx + tap, side: 'end' },
          { kind: 'h', id: 'close.inset', label: 'Inset', token: 's4', x1: cx + tap, x2: W, ya: cy + tap, yb: cy + tap, edge: H, side: 'below' },
        ],
      },
    ];
  },
};

export default toast;
