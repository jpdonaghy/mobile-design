import { v, type Bit, type Model, type Rect } from '../exploded-types';

/** A small question with two answers: the dialog's container and what sits in it, at the
    comfortable density. The scrim belongs to the route and is not drawn. */
const confirmDialog: Model = {
  id: 'confirm-dialog',
  name: 'Confirm dialog',
  names: [
    { id: 'title', label: 'Title', side: 'end' },
    { id: 'message', label: 'Message' },
    { id: 'actions', label: 'Actions', side: 'end' },
    { id: 'container', label: 'Container' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'destructive', label: 'Destructive' },
    { id: 'stacked', label: 'Stacked' },
    { id: 'focused', label: 'Focused' },
  ],
  gap: 40,
  build(env, state) {
    const destructive = state === 'destructive';
    const stacked = state === 'stacked';
    const focused = state === 'focused';
    const W = 312;
    const pad = 24;
    const inner = W - 2 * pad;
    const titleH = 28;
    const msgH = 40;
    const btnH = 48;
    const btnGap = 8;
    const ty = pad;
    const my = ty + titleH + 8;
    const ay = my + msgH + 24;
    const aH = stacked ? btnH * 2 + btnGap : btnH;
    const H = ay + aH + pad;
    const rLg = env.radius('lg');
    const rMd = env.radius('md');
    const title = 'Save your changes?';
    const message = 'Your edits to this booking will replace the old ones.';
    const confirmLabel = destructive ? 'Discard' : 'Save';
    const cancelLabel = 'Not now';
    /** The message wraps in the content width, as the widget sets it. */
    const lines: string[] = [];
    for (const word of message.split(' ')) {
      const last = lines[lines.length - 1];
      if (last !== undefined && env.text(`${last} ${word}`, 14, 400) <= inner) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    const msgBits: Bit[] = lines.map((text, i) => ({
      x: pad,
      y: my + i * 20,
      w: env.text(text, 14, 400),
      h: 20,
      r: 0,
      paint: { kind: 'text', text, size: 14, line: 20, weight: 400, color: v('ink-secondary') },
    }));
    // The headline style is set a little tight: -0.01 em, which is -0.24 at 24.
    const titleW = env.text(title, 24, 700, -0.24);
    const half = (inner - btnGap) / 2;

    const confirmBox: Rect = stacked ? { x: pad, y: ay, w: inner, h: btnH } : { x: pad + half + btnGap, y: ay, w: half, h: btnH };
    const cancelBox: Rect = stacked ? { x: pad, y: ay + btnH + btnGap, w: inner, h: btnH } : { x: pad, y: ay, w: half, h: btnH };
    const fill = destructive ? v('priority-critical-fill') : v('brand-primary');
    const ink = destructive ? v('priority-critical-ink') : v('brand-ink');
    const labelBit = (b: Rect, text: string, color: string): Bit => ({
      x: b.x,
      y: b.y + 12,
      w: b.w,
      h: 24,
      r: 0,
      paint: { kind: 'text', text, size: 16, line: 24, weight: 500, color, align: 'center' },
    });
    const bits: Bit[] = [
      { ...confirmBox, r: rMd, paint: { kind: 'box', fill } },
      labelBit(confirmBox, confirmLabel, ink),
      { ...cancelBox, r: rMd, paint: { kind: 'box', ring: { w: 1, color: v('hairlines-line-strong') } } },
      labelBit(cancelBox, cancelLabel, v('ink-primary')),
    ];
    if (focused) {
      bits.push({
        x: cancelBox.x - 4,
        y: cancelBox.y - 4,
        w: cancelBox.w + 8,
        h: cancelBox.h + 8,
        r: rMd + 4,
        paint: { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } },
      });
    }

    const whole: Rect = { x: -8, y: -8, w: W + 16, h: H + 16 };
    const gapBetween = stacked
      ? { kind: 'v' as const, id: 'actions.gap', label: 'Gap between', token: 's2', y1: ay + btnH, y2: ay + btnH + btnGap, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' as const }
      : { kind: 'h' as const, id: 'actions.gap', label: 'Gap between', token: 's2', x1: pad + half, x2: pad + half + btnGap, ya: ay + btnH, yb: ay + btnH, edge: ay + btnH, side: 'below' as const };

    return [
      {
        id: 'container',
        label: 'Container',
        level: 0,
        side: 'start',
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: rLg,
        ground: true,
        paint: { kind: 'box', fill: v('surfaces-surface') },
        context: [],
        frame: whole,
        dims: [
          { kind: 'h', id: 'container.width', label: 'Width', token: 'dialogMaxWidth', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'container.height', label: 'Height', y1: 0, y2: H, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'r', id: 'container.corner', label: 'Corner', token: 'radius.lg', x: 0, y: 0, r: rLg },
        ],
      },
      {
        id: 'title',
        label: 'Title',
        level: 3,
        side: 'end',
        x: pad,
        y: ty,
        w: titleW,
        h: titleH,
        r: 0,
        paint: { kind: 'text', text: title, size: 24, line: titleH, weight: 700, color: v('ink-primary'), track: -0.24 },
        context: ['container'],
        frame: { x: -8, y: -8, w: W + 16, h: 68 },
        dims: [
          { kind: 'h', id: 'title.width', label: 'Width', x1: pad, x2: pad + titleW, ya: ty, yb: ty, edge: 0, side: 'above' },
          { kind: 'v', id: 'title.line', label: 'Line height', token: 'headlineSmall 24/28', y1: ty, y2: ty + titleH, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'h', id: 'title.inset', label: 'Inset', token: 's6', x1: 0, x2: pad, ya: ty + titleH, yb: ty + titleH, edge: ty + titleH, side: 'below' },
        ],
      },
      {
        id: 'message',
        label: 'Message',
        level: 2,
        side: 'start',
        x: pad,
        y: my,
        w: inner,
        h: msgH,
        r: 0,
        paint: { kind: 'group', bits: msgBits },
        context: ['container'],
        frame: { x: -8, y: my - 24, w: W + 16, h: msgH + 48 },
        dims: [
          { kind: 'h', id: 'message.width', label: 'Width', x1: pad, x2: pad + inner, ya: my, yb: my, edge: my, side: 'above' },
          { kind: 'v', id: 'message.height', label: 'Height', token: 'two lines of 14/20', y1: my, y2: my + msgH, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
          { kind: 'v', id: 'message.gap', label: 'Gap above', token: 's2', y1: ty + titleH, y2: my, xa: pad, xb: pad, edge: pad, side: 'start' },
        ],
      },
      {
        id: 'actions',
        label: 'Actions',
        level: 1,
        side: 'end',
        x: pad,
        y: ay,
        w: inner,
        h: aH,
        r: rMd,
        paint: { kind: 'group', bits },
        context: ['container'],
        frame: { x: -8, y: ay - 36, w: W + 16, h: aH + 36 + 16 },
        dims: [
          { kind: 'v', id: 'actions.height', label: 'Button height', token: 'controlH', y1: ay, y2: ay + btnH, xa: pad, xb: pad, edge: pad, side: 'start' },
          gapBetween,
          { kind: 'v', id: 'actions.above', label: 'Gap above', token: 's6', y1: my + msgH, y2: ay, xa: pad, xb: pad, edge: pad, side: 'start', level: 1 },
          { kind: 'r', id: 'actions.corner', label: 'Corner', token: 'radius.md', x: confirmBox.x, y: confirmBox.y, r: rMd },
        ],
      },
    ];
  },
};

export default confirmDialog;
