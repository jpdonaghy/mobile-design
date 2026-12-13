import { none, v, type Bit, type Dim, type Model, type Piece } from '../exploded-types';

const CHEVRON = 'M9.5 6.5 15 12l-5.5 5.5';

/** A card that opens a record, with a picture above its text and an arrow at the end: the
    comfortable density, at the width the gallery shows it. The picture is drawn as a flat
    fill of the quiet brand tint the specimen sets behind it. The shadow cannot be drawn. */
const card: Model = {
  id: 'card',
  name: 'Card',
  names: [
    { id: 'press-layer', label: 'Press layer', side: 'end' },
    { id: 'media', label: 'Picture' },
    { id: 'chevron', label: 'Arrow', side: 'end' },
    { id: 'body', label: 'Body' },
    { id: 'clip', label: 'Clip', side: 'end' },
    { id: 'surface', label: 'Surface' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
  ],
  gap: 40,
  build(env, state) {
    const W = 320;
    const mediaH = 120;
    const bodyH = 88;
    const H = mediaH + bodyH;
    const pad = 20;
    const gapS3 = 12;
    const chev = 22;
    const chevX = W - pad - chev;
    const chevY = mediaH + (bodyH - chev) / 2;
    const childEnd = chevX - gapS3;
    const rLg = env.radius('lg');

    const title = 'Tuesday morning shift';
    const detail = '8:00 to 16:30, front desk';
    const titleW = env.text(title, 16, 500);
    const detailW = env.text(detail, 14, 400);
    const ty = mediaH + pad;
    const dy = ty + 24 + 4;
    const bodyBits: Bit[] = [
      { x: pad, y: ty, w: titleW, h: 24, r: 0, paint: { kind: 'text', text: title, size: 16, line: 24, weight: 500, color: v('ink-primary') } },
      { x: pad, y: dy, w: detailW, h: 20, r: 0, paint: { kind: 'text', text: detail, size: 14, line: 20, weight: 400, color: v('ink-secondary') } },
    ];

    // The hover tint is the same wash at 4%, and the raised card differs only in its shadow, which
    // cannot be drawn: neither would show as a change here, so neither is a state.
    const wash = state === 'pressed' ? { kind: 'box' as const, fill: `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)` } : none;
    const ring = { w: 1, color: v('hairlines-line') };

    const whole = { x: -12, y: -12, w: W + 24, h: H + 24 };
    const cornerDim = (id: string): Dim => ({ kind: 'r', id, label: 'Corner', token: 'radius.lg', x: 0, y: 0, r: rLg });
    const sizeDims = (p: string, y1: number, y2: number, edgeAbove: number): Dim[] => [
      { kind: 'h', id: `${p}.width`, label: 'Width', x1: 0, x2: W, ya: edgeAbove, yb: edgeAbove, edge: edgeAbove, side: 'above' },
      { kind: 'v', id: `${p}.height`, label: 'Height', y1, y2, xa: W, xb: W, edge: W, side: 'end' },
    ];

    const pieces: Piece[] = [
      {
        id: 'surface',
        label: 'Surface',
        level: 0,
        side: 'start',
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: rLg,
        ground: true,
        paint: { kind: 'box', fill: v('surfaces-surface'), ring },
        context: [],
        frame: whole,
        dims: [...sizeDims('surface', 0, H, 0), cornerDim('surface.corner')],
      },
      {
        id: 'clip',
        label: 'Clip',
        level: 1,
        side: 'end',
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: rLg,
        paint: none,
        context: ['surface'],
        frame: whole,
        dims: [...sizeDims('clip', 0, H, 0), cornerDim('clip.corner')],
      },
      {
        id: 'media',
        label: 'Picture',
        level: 4,
        side: 'start',
        x: 0,
        y: 0,
        w: W,
        h: mediaH,
        r: rLg,
        corners: 'top',
        paint: { kind: 'box', fill: v('brand-soft') },
        context: ['surface'],
        frame: { x: -12, y: -12, w: W + 24, h: H + 24 },
        dims: [
          { kind: 'h', id: 'media.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'media.height', label: 'Height', y1: 0, y2: mediaH, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'r', id: 'media.corner', label: 'Corner', token: 'radius.lg', x: 0, y: 0, r: rLg },
        ],
      },
      {
        id: 'body',
        label: 'Body',
        level: 2,
        side: 'start',
        x: 0,
        y: mediaH,
        w: W,
        h: bodyH,
        r: 0,
        paint: { kind: 'group', bits: bodyBits },
        context: ['surface'],
        frame: { x: -12, y: mediaH - 28, w: W + 24, h: bodyH + 28 + 12 },
        dims: [
          { kind: 'v', id: 'body.height', label: 'Height', y1: mediaH, y2: H, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'h', id: 'body.padding', label: 'Padding', token: 'padCard', x1: 0, x2: pad, ya: ty, yb: ty, edge: mediaH, side: 'above' },
          { kind: 'v', id: 'body.inset', label: 'Padding top', token: 'padCard', y1: mediaH, y2: ty, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'body.gap', label: 'Gap between lines', token: 's1', y1: ty + 24, y2: dy, xa: pad + titleW, xb: pad + titleW, edge: pad + titleW, side: 'end' },
        ],
      },
      {
        id: 'chevron',
        label: 'Arrow',
        level: 3,
        side: 'end',
        x: chevX,
        y: chevY,
        w: chev,
        h: chev,
        r: 0,
        paint: { kind: 'icon', d: CHEVRON, view: 24, stroke: 1.75, color: v('ink-quaternary') },
        context: ['body'],
        frame: { x: 228, y: mediaH + 8, w: 104, h: bodyH - 8 },
        dims: [
          { kind: 'h', id: 'chevron.size', label: 'Width', x1: chevX, x2: chevX + chev, ya: chevY, yb: chevY, edge: chevY, side: 'above' },
          { kind: 'v', id: 'chevron.height', label: 'Height', y1: chevY, y2: chevY + chev, xa: chevX, xb: chevX, edge: chevX, side: 'start' },
          { kind: 'h', id: 'chevron.padding', label: 'Padding', token: 'padCard', x1: chevX + chev, x2: W, ya: chevY + chev, yb: chevY + chev, edge: chevY + chev, side: 'below' },
          { kind: 'h', id: 'chevron.gap', label: 'Gap', token: 's3', x1: childEnd, x2: chevX, ya: chevY + chev, yb: chevY + chev, edge: chevY + chev, side: 'below', level: 1 },
        ],
      },
      {
        id: 'press-layer',
        label: 'Press layer',
        level: 5,
        side: 'end',
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: rLg,
        paint: wash,
        context: ['surface'],
        frame: whole,
        dims: [...sizeDims('press-layer', 0, H, 0), cornerDim('press-layer.corner')],
      },
    ];
    return pieces;
  },
};

export default card;
