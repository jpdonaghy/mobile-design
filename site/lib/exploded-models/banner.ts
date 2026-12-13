import { none, v, type Bit, type Model, type Piece, type Rect } from '../exploded-types';

const CIRCLE = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z';
/** The tone glyphs, as lines on a 24 grid. */
const GLYPH = {
  info: `${CIRCLE}M12 11v5.5M12 7.8v.2`,
  success: `${CIRCLE}M8 12.3l2.8 2.7L16 9.6`,
  warning: 'M12 4 21 19.5H3ZM12 10v4.5M12 17v.2',
  danger: `${CIRCLE}M9 9l6 6M15 9l-6 6`,
};
const CLOSE = 'M4 4l11 11M15 4 4 15';

const TONES = {
  info: { color: 'info-color', soft: 'info-soft', glyph: GLYPH.info },
  success: { color: 'positive-color', soft: 'positive-soft', glyph: GLYPH.success },
  warning: { color: 'warning-color', soft: 'warning-soft', glyph: GLYPH.warning },
  danger: { color: 'negative-color', soft: 'negative-soft', glyph: GLYPH.danger },
} as const;

/** One banner with every piece at once: an icon, a title, the updated line, a message of two
    lines, an action link and a dismiss button. The spec's numbers at the width the gallery gives
    it. The states are its tones, and the link pressed. */
const banner: Model = {
  id: 'banner',
  name: 'Banner',
  names: [
    { id: 'title', label: 'Title' },
    { id: 'updated', label: 'Updated', side: 'end' },
    { id: 'message', label: 'Message' },
    { id: 'action-link', label: 'Link', side: 'end' },
    { id: 'leading-icon', label: 'Icon' },
    { id: 'dismiss-button', label: 'Dismiss', side: 'end' },
    { id: 'text-column', label: 'Text' },
    { id: 'container', label: 'Container' },
  ],
  gap: 40,
  states: [
    { id: 'info', label: 'Info' },
    { id: 'success', label: 'Success' },
    { id: 'warning', label: 'Warning' },
    { id: 'danger', label: 'Danger' },
    { id: 'link-pressed', label: 'Link pressed' },
  ],
  build(env, state) {
    const tone = TONES[state === 'success' || state === 'warning' || state === 'danger' ? state : 'info'];
    const pressed = state === 'link-pressed';
    const color = v(tone.color);

    const W = 420;
    const pad = 14;
    const icon = 22;
    const iconGap = 10;
    const dismiss = 48;
    const dismissEnd = 4;
    const textX = pad + icon + iconGap;
    const textW = W - dismissEnd - dismiss - 4 - textX;
    const dismissX = W - dismissEnd - dismiss;
    const dismissY = pad - 6;

    const title = 'Earthquake reported nearby';
    const updated = 'Updated 2 min ago';
    const message = 'Are you safe? Follow local guidance and check in with your manager.';
    const action = 'Check in';

    /** The message wraps in the text column, as the widget sets it. */
    const lines: string[] = [];
    for (const word of message.split(' ')) {
      const last = lines[lines.length - 1];
      if (last !== undefined && env.text(`${last} ${word}`, 12, 400) <= textW) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }

    const titleY = pad;
    const updatedY = titleY + 20 + 2;
    const messageY = updatedY + 16 + 2;
    const messageH = lines.length * 16;
    const linkY = messageY + messageH + 4;
    const linkH = 24;
    const colH = linkY + linkH - pad;
    const H = pad + colH + pad;

    const titleW = env.text(title, 14, 500);
    const updatedW = env.text(updated, 12, 500);
    const linkW = env.text(action, 12, 500);
    const rMd = env.radius('md');
    const rSm = env.radius('sm');

    const whole: Rect = { x: -8, y: -8, w: W + 16, h: H + 16 };
    const base = { side: 'start' as const, r: 0, frame: whole };
    const end = { side: 'end' as const, r: 0, frame: whole };
    const colFrame: Rect = { x: textX - 24, y: -6, w: textW + 48, h: H + 12 };
    const tag = (kind: 'h' | 'v') => kind;
    void tag;

    const msgBits: Bit[] = lines.map((text, i) => ({
      x: textX,
      y: messageY + i * 16,
      w: env.text(text, 12, 400),
      h: 16,
      r: 0,
      paint: { kind: 'text', text, size: 12, line: 16, weight: 400, color },
    }));

    const linkBits: Bit[] = [
      ...(pressed
        ? [{ x: textX, y: linkY, w: linkW, h: linkH, r: rSm, paint: { kind: 'box', fill: `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)` } } as Bit]
        : []),
      { x: textX, y: linkY + 4, w: linkW, h: 16, r: 0, paint: { kind: 'text', text: action, size: 12, line: 16, weight: 500, color: v('wayfinding-link') } },
      { x: textX, y: linkY + 4 + 14, w: linkW, h: 1, r: 0, paint: { kind: 'box', fill: v('wayfinding-link') } },
    ];

    const pieces: Piece[] = [
      {
        ...base,
        id: 'container',
        label: 'Container',
        level: 0,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: rMd,
        paint: { kind: 'box', fill: v(tone.soft) },
        context: [],
        dims: [
          { kind: 'h', id: 'container.width', label: 'Width', token: 'parent width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'container.height', label: 'Height', y1: 0, y2: H, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'r', id: 'container.corner', label: 'Corner', token: 'radius.md', x: 0, y: 0, r: rMd },
        ],
      },
      {
        ...base,
        id: 'leading-icon',
        label: 'Icon',
        level: 1,
        x: pad,
        y: pad,
        w: icon,
        h: icon,
        frame: { x: -8, y: -8, w: textX + 24, h: 60 },
        paint: { kind: 'icon', d: tone.glyph, view: 24, stroke: 1.8, color },
        context: ['container', 'text-column'],
        dims: [
          { kind: 'h', id: 'leading-icon.size', label: 'Size', x1: pad, x2: pad + icon, ya: pad, yb: pad, edge: 0, side: 'above' },
          { kind: 'h', id: 'leading-icon.inset', label: 'Side padding', x1: 0, x2: pad, ya: pad + icon, yb: pad + icon, edge: pad + icon, side: 'below' },
          { kind: 'v', id: 'leading-icon.top', label: 'Top padding', y1: 0, y2: pad, xa: pad, xb: pad, edge: 0, side: 'start' },
          { kind: 'h', id: 'leading-icon.gap', label: 'Gap', x1: pad + icon, x2: textX, ya: pad + icon, yb: pad + icon, edge: pad + icon, side: 'below', level: 1 },
        ],
      },
      {
        ...base,
        id: 'text-column',
        label: 'Text',
        level: 0.7,
        x: textX,
        y: pad,
        w: textW,
        h: colH,
        frame: colFrame,
        paint: none,
        context: ['container'],
        dims: [
          { kind: 'h', id: 'text-column.width', label: 'Width', token: 'fills the rest', x1: textX, x2: textX + textW, ya: pad, yb: pad, edge: 0, side: 'above' },
          { kind: 'v', id: 'text-column.height', label: 'Height', y1: pad, y2: pad + colH, xa: textX, xb: textX, edge: textX, side: 'start' },
          { kind: 'h', id: 'text-column.gap', label: 'Gap to dismiss', token: 's1', x1: textX + textW, x2: dismissX, ya: pad + colH, yb: pad + colH, edge: H, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'title',
        label: 'Title',
        level: 3.2,
        x: textX,
        y: titleY,
        w: titleW,
        h: 20,
        frame: { x: textX - 40, y: titleY - 34, w: titleW + 90, h: 20 + 2 + 16 + 62 },
        paint: { kind: 'text', text: title, size: 14, line: 20, weight: 500, color },
        context: ['container', 'updated'],
        dims: [
          { kind: 'h', id: 'title.width', label: 'Width', x1: textX, x2: textX + titleW, ya: titleY, yb: titleY, edge: titleY, side: 'above' },
          { kind: 'v', id: 'title.line', label: 'Line height', token: 'labelSmall 14/20', y1: titleY, y2: titleY + 20, xa: textX, xb: textX, edge: textX, side: 'start' },
          { kind: 'v', id: 'title.gap', label: 'Gap to updated', token: 's1/2', y1: titleY + 20, y2: updatedY, xa: textX + titleW, xb: textX + titleW, edge: textX + titleW, side: 'end' },
        ],
      },
      {
        ...end,
        id: 'updated',
        label: 'Updated',
        level: 2.6,
        x: textX,
        y: updatedY,
        w: updatedW,
        h: 16,
        // On its own on the plate: the title is 2 above it and the message 4 below, and a measure
        // drawn between them would run over one or the other.
        frame: { x: textX - 40, y: updatedY - 32, w: updatedW + 90, h: 16 + 64 },
        paint: { kind: 'text', text: updated, size: 12, line: 16, weight: 500, color },
        context: ['container'],
        dims: [
          { kind: 'h', id: 'updated.width', label: 'Width', x1: textX, x2: textX + updatedW, ya: updatedY, yb: updatedY, edge: updatedY, side: 'above' },
          { kind: 'v', id: 'updated.line', label: 'Line height', token: 'metadata 12/16', y1: updatedY, y2: updatedY + 16, xa: textX + updatedW, xb: textX + updatedW, edge: textX + updatedW, side: 'end' },
        ],
      },
      {
        ...base,
        id: 'message',
        label: 'Message',
        level: 2,
        x: textX,
        y: messageY,
        w: textW,
        h: messageH,
        frame: colFrame,
        paint: { kind: 'group', bits: msgBits },
        context: ['container', 'action-link'],
        dims: [
          { kind: 'h', id: 'message.width', label: 'Width', x1: textX, x2: textX + textW, ya: messageY, yb: messageY, edge: messageY, side: 'above' },
          { kind: 'v', id: 'message.height', label: 'Two lines', token: 'metadata 12/16', y1: messageY, y2: messageY + messageH, xa: textX + textW, xb: textX + textW, edge: textX + textW, side: 'end' },
          { kind: 'v', id: 'message.gap', label: 'Gap to link', token: 's1', y1: messageY + messageH, y2: linkY, xa: textX, xb: textX, edge: textX, side: 'start' },
        ],
      },
      {
        ...end,
        id: 'action-link',
        label: 'Link',
        level: 1.4,
        x: textX,
        y: linkY,
        w: linkW,
        h: linkH,
        r: rSm,
        frame: { x: textX - 40, y: linkY - 2, w: linkW + 80, h: linkH + 4 },
        paint: { kind: 'group', bits: linkBits },
        context: ['container'],
        dims: [
          { kind: 'h', id: 'action-link.width', label: 'Width', x1: textX, x2: textX + linkW, ya: linkY + linkH, yb: linkY + linkH, edge: linkY + linkH, side: 'below' },
          { kind: 'v', id: 'action-link.height', label: 'Height', token: 's6', y1: linkY, y2: linkY + linkH, xa: textX + linkW, xb: textX + linkW, edge: textX + linkW, side: 'end' },
          { kind: 'v', id: 'action-link.gap', label: 'Gap to message', token: 's1', y1: linkY - 4, y2: linkY, xa: textX, xb: textX, edge: textX, side: 'start' },
        ],
      },
      {
        ...end,
        id: 'dismiss-button',
        label: 'Dismiss',
        level: 1,
        x: dismissX,
        y: dismissY,
        w: dismiss,
        h: dismiss,
        frame: { x: dismissX - 40, y: -8, w: dismiss + 40 + dismissEnd + 8, h: dismiss + 24 },
        paint: {
          kind: 'group',
          bits: [
            { x: dismissX + (dismiss - 19) / 2, y: dismissY + (dismiss - 19) / 2, w: 19, h: 19, r: 0, paint: { kind: 'icon', d: CLOSE, view: 19, stroke: 1.8, color: v('ink-secondary') } },
          ],
        },
        context: ['container', 'text-column'],
        dims: [
          { kind: 'h', id: 'dismiss-button.width', label: 'Width', token: 'standardTapTarget', x1: dismissX, x2: dismissX + dismiss, ya: dismissY, yb: dismissY, edge: 0, side: 'above' },
          { kind: 'v', id: 'dismiss-button.height', label: 'Height', y1: dismissY, y2: dismissY + dismiss, xa: dismissX + dismiss, xb: dismissX + dismiss, edge: dismissX + dismiss, side: 'end' },
          { kind: 'h', id: 'dismiss-button.inset', label: 'Inset', token: 's1', x1: dismissX + dismiss, x2: W, ya: dismissY + dismiss, yb: dismissY + dismiss, edge: dismissY + dismiss, side: 'below' },
          { kind: 'v', id: 'dismiss-button.top', label: 'Top gap', y1: 0, y2: dismissY, xa: dismissX, xb: dismissX, edge: dismissX, side: 'start' },
        ],
      },
    ];
    return pieces;
  },
};

export default banner;
