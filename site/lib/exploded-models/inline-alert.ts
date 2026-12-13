import { none, v, type Bit, type Model, type Piece, type Rect } from '../exploded-types';

const CIRCLE = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z';
/** The tone glyphs, as lines on a 24 grid. */
const GLYPH = {
  success: `${CIRCLE}M8 12.3l2.8 2.7L16 9.6`,
  warning: 'M12 4 21 19.5H3ZM12 10v4.5M12 17v.2',
  danger: `${CIRCLE}M9 9l6 6M15 9l-6 6`,
};

const TONES = {
  warning: { color: 'warning-color', glyph: GLYPH.warning },
  success: { color: 'positive-color', glyph: GLYPH.success },
  danger: { color: 'negative-color', glyph: GLYPH.danger },
} as const;

/** The field note with a link on its line, at the width the gallery gives it. The states are its
    tones, the link pressed, and the link left out. With the link on the message's line, the first
    line is 24 high: the icon stands 3 down and the message is centred in the line. The link stands
    in one place in every state, as an outline where it paints nothing. The alert has no surface of
    its own: it stands on its field's. */
const inlineAlert: Model = {
  id: 'inline-alert',
  name: 'Inline alert',
  names: [
    { id: 'link', label: 'Link', side: 'end' },
    { id: 'message', label: 'Message', side: 'end' },
    { id: 'icon', label: 'Icon' },
  ],
  gap: 40,
  shade: 0.25,
  states: [
    { id: 'warning', label: 'Warning' },
    { id: 'danger', label: 'Danger' },
    { id: 'success', label: 'Success' },
    { id: 'pressed', label: 'Link pressed' },
    { id: 'plain', label: 'No link' },
  ],
  build(env, state) {
    const tone = TONES[state === 'danger' || state === 'success' ? state : 'warning'];
    const pressed = state === 'pressed';
    const noLink = state === 'plain';
    const color = v(tone.color);

    const icon = 18;
    const gap = 8;
    const linkGap = 4;
    const lineH = 24;
    const iconY = (lineH - icon) / 2;
    const textX = icon + gap;
    const msg = "2 timecards couldn't load.";
    const action = 'Retry';
    const msgW = env.text(msg, 12, 400);
    const linkW = env.text(action, 12, 500);
    const msgY = (lineH - 16) / 2;
    const linkX = textX + msgW + linkGap;
    const rSm = env.radius('sm');
    const W = linkX + linkW;

    const at = { icon: 0.6, message: 1.2, link: 1.9 };

    const whole: Rect = { x: -24, y: -20, w: W + 48, h: lineH + 40 };
    const msgBits: Bit[] = [{ x: textX, y: msgY, w: msgW, h: 16, r: 0, paint: { kind: 'text', text: msg, size: 12, line: 16, weight: 400, color } }];
    const linkBits: Bit[] = [
      ...(pressed
        ? [{ x: linkX, y: 0, w: linkW, h: lineH, r: rSm, paint: { kind: 'box', fill: `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)` } } as Bit]
        : []),
      { x: linkX, y: 4, w: linkW, h: 16, r: 0, paint: { kind: 'text', text: action, size: 12, line: 16, weight: 500, color: v('wayfinding-link') } },
      { x: linkX, y: 4 + 14, w: linkW, h: 1, r: 0, paint: { kind: 'box', fill: v('wayfinding-link') } },
    ];

    const pieces: Piece[] = [
      {
        id: 'icon',
        label: 'Icon',
        side: 'start',
        level: at.icon,
        x: 0,
        y: iconY,
        w: icon,
        h: icon,
        r: 0,
        frame: { x: -24, y: -20, w: 64, h: lineH + 40 },
        paint: { kind: 'icon', d: tone.glyph, view: 24, stroke: 1.8, color },
        context: [],
        dims: [
          { kind: 'h', id: 'icon.size', label: 'Size', x1: 0, x2: icon, ya: iconY, yb: iconY, edge: iconY, side: 'above' },
          { kind: 'v', id: 'icon.inset', label: 'Top inset', token: '(24 − 18) / 2', y1: 0, y2: iconY, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'icon.gap', label: 'Gap', token: 's2', x1: icon, x2: textX, ya: iconY + icon, yb: iconY + icon, edge: iconY + icon, side: 'below' },
        ],
      },
      {
        id: 'message',
        label: 'Message',
        side: 'end',
        level: at.message,
        x: textX,
        y: msgY,
        w: msgW,
        h: 16,
        r: 0,
        frame: whole,
        paint: { kind: 'group', bits: msgBits },
        context: ['icon', 'link'],
        dims: [
          { kind: 'h', id: 'message.gap', label: 'Gap to icon', token: 's2', x1: icon, x2: textX, ya: iconY + icon, yb: lineH, edge: lineH, side: 'below' },
          { kind: 'h', id: 'message.link', label: 'Gap to link', token: 's1', x1: textX + msgW, x2: linkX, ya: lineH, yb: lineH, edge: lineH, side: 'below', level: 1 },
        ],
      },
      {
        id: 'link',
        label: 'Link',
        side: 'end',
        level: at.link,
        x: linkX,
        y: 0,
        w: linkW,
        h: lineH,
        r: rSm,
        frame: { x: linkX - 36, y: -20, w: linkW + 72, h: lineH + 40 },
        paint: noLink ? none : { kind: 'group', bits: linkBits },
        context: [],
        dims: [
          { kind: 'v', id: 'link.height', label: 'Height', token: 's6', y1: 0, y2: lineH, xa: linkX + linkW, xb: linkX + linkW, edge: linkX + linkW, side: 'end' },
          { kind: 'r', id: 'link.corner', label: 'Wash corner', token: 'radius.sm', x: linkX, y: 0, r: rSm },
        ],
      },
    ];
    return pieces;
  },
};

export default inlineAlert;
