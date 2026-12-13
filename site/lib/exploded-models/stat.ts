import { none, v, type Model, type Piece } from '../exploded-types';

const CHEVRON = 'M6 2 18 12 6 22';

/** A tile that opens something, at the width of a grid cell: a label, a figure and a short line
    under it, with an arrow at the end. The states are the same tile changing: pressed, its status
    line tinted, and no figure yet. The flat kind and the centred one have the same pieces without
    the tile and the arrow, and are not drawn. */
const stat: Model = {
  id: 'stat',
  name: 'Stat',
  names: [
    { id: 'press-layer', label: 'Press layer', side: 'end' },
    { id: 'label', label: 'Label' },
    { id: 'chevron', label: 'Chevron', side: 'end' },
    { id: 'value', label: 'Value' },
    { id: 'sub', label: 'Sub line' },
    { id: 'container', label: 'Container' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'tinted', label: 'Tinted' },
    { id: 'empty', label: 'Empty' },
  ],
  gap: 40,
  build(env, state) {
    const W = 176;
    const H = 104;
    const padX = 12;
    const padY = 14;
    const gap1 = 4;
    const gap2 = 8;
    const chev = 22;
    const rMd = env.radius('md');
    const empty = state === 'empty';

    const chevX = W - padX - chev;
    const chevY = (H - chev) / 2;
    const slotW = chevX - gap2 - padX;
    const lY = padY;
    const vY = lY + 20 + gap1;
    const sY = vY + 28 + gap1;

    const label = 'Orders';
    const value = empty ? '—' : '1,284';
    const sub = '38 new today';
    const lW = env.text(label, 14, 500);
    // The figure is set tabular: a digit is measured as a 4.
    const vW = env.text(value.replace(/[0-9]/g, '4'), 24, 700, -0.24);
    const sW = env.text(sub, 14, 400);
    const subInk = state === 'tinted' ? v('positive-color') : v('ink-secondary');
    const valueInk = empty ? v('ink-secondary') : v('ink-primary');

    const whole = { x: -16, y: -16, w: W + 32, h: H + 32 };
    const wash = state === 'pressed' ? { kind: 'box' as const, fill: `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)` } : none;

    const pieces: Piece[] = [
      {
        id: 'container',
        label: 'Container',
        side: 'start',
        level: 0,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: rMd,
        ground: true,
        paint: { kind: 'box', fill: v('surfaces-surface2') },
        context: [],
        frame: whole,
        dims: [
          { kind: 'h', id: 'container.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'container.height', label: 'Height', y1: 0, y2: H, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'r', id: 'container.corner', label: 'Corner', token: 'radius.md', x: 0, y: 0, r: rMd },
        ],
      },
      {
        id: 'label',
        label: 'Label',
        side: 'start',
        level: 4.6,
        x: padX,
        y: lY,
        w: slotW,
        h: 20,
        r: 0,
        paint: { kind: 'group', bits: [
          { x: padX, y: lY, w: slotW, h: 20, r: 0, paint: none },
          { x: padX, y: lY, w: lW, h: 20, r: 0, paint: { kind: 'text', text: label, size: 14, line: 20, weight: 500, color: v('ink-secondary') } },
        ] },
        context: ['container'],
        frame: { x: -16, y: -16, w: W + 32, h: 72 },
        dims: [
          { kind: 'h', id: 'label.side', label: 'Side padding', token: 's3', x1: 0, x2: padX, ya: lY + 20, yb: lY + 20, edge: lY + 20, side: 'below' },
          { kind: 'v', id: 'label.top', label: 'Top padding', y1: 0, y2: lY, xa: padX, xb: padX, edge: 0, side: 'start' },
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'kicker 14/20', y1: lY, y2: lY + 20, xa: padX + slotW, xb: padX + slotW, edge: W, side: 'end' },
        ],
      },
      {
        id: 'value',
        label: 'Value',
        side: 'start',
        level: 3.7,
        x: padX,
        y: vY,
        w: slotW,
        h: 28,
        r: 0,
        paint: { kind: 'group', bits: [
          { x: padX, y: vY, w: slotW, h: 28, r: 0, paint: none },
          { x: padX, y: vY, w: vW, h: 28, r: 0, paint: { kind: 'text', text: value, size: 24, line: 28, weight: 700, color: valueInk, track: -0.24, tabular: !empty } },
        ] },
        context: ['container', 'label', 'sub'],
        frame: { x: -16, y: lY - 16, w: W + 32, h: 28 + 20 + 4 + 4 + 32 },
        dims: [
          { kind: 'v', id: 'value.gap', label: 'Gap above', token: 's1', y1: lY + 20, y2: vY, xa: padX + slotW, xb: padX + slotW, edge: W, side: 'end' },
          { kind: 'v', id: 'value.line', label: 'Line height', token: 'figure 24/28', y1: vY, y2: vY + 28, xa: padX, xb: padX, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'sub',
        label: 'Sub line',
        side: 'start',
        level: 2.8,
        x: padX,
        y: sY,
        w: slotW,
        h: 20,
        r: 0,
        paint: { kind: 'group', bits: [
          { x: padX, y: sY, w: slotW, h: 20, r: 0, paint: none },
          { x: padX, y: sY, w: sW, h: 20, r: 0, paint: { kind: 'text', text: sub, size: 14, line: 20, weight: 400, color: subInk } },
        ] },
        context: ['container', 'value'],
        frame: { x: -16, y: vY - 16, w: W + 32, h: H - vY + 32 },
        dims: [
          { kind: 'v', id: 'sub.gap', label: 'Gap above', token: 's1', y1: vY + 28, y2: sY, xa: padX + slotW, xb: padX + slotW, edge: W, side: 'end' },
          { kind: 'v', id: 'sub.bottom', label: 'Bottom padding', y1: sY + 20, y2: H, xa: padX, xb: padX, edge: 0, side: 'start' },
          { kind: 'v', id: 'sub.line', label: 'Line height', token: 'bodySmall 14/20', y1: sY, y2: sY + 20, xa: padX + slotW, xb: padX + slotW, edge: W, side: 'end', level: 1 },
        ],
      },
      {
        id: 'chevron',
        label: 'Chevron',
        side: 'end',
        level: 1.8,
        x: chevX,
        y: chevY,
        w: chev,
        h: chev,
        r: 0,
        paint: { kind: 'icon', d: CHEVRON, view: 24, stroke: 3, color: v('ink-tertiary') },
        context: ['container'],
        frame: { x: chevX - 40, y: chevY - 36, w: chev + 40 + 32, h: chev + 72 },
        dims: [
          { kind: 'h', id: 'chevron.size', label: 'Size', x1: chevX, x2: chevX + chev, ya: chevY, yb: chevY, edge: chevY, side: 'above' },
          { kind: 'h', id: 'chevron.end', label: 'End padding', token: 's3', x1: chevX + chev, x2: W, ya: chevY + chev, yb: chevY + chev, edge: chevY + chev, side: 'below' },
          { kind: 'h', id: 'chevron.gap', label: 'Gap before', token: 's2', x1: padX + slotW, x2: chevX, ya: chevY + chev, yb: chevY + chev, edge: chevY + chev, side: 'below', level: 1 },
        ],
      },
      {
        id: 'press-layer',
        label: 'Press layer',
        side: 'end',
        level: 6.8,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: rMd,
        paint: wash,
        context: ['container'],
        frame: whole,
        dims: [
          { kind: 'h', id: 'press-layer.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'press-layer.height', label: 'Height', y1: 0, y2: H, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'r', id: 'press-layer.corner', label: 'Corner', token: 'radius.md', x: 0, y: 0, r: rMd },
        ],
      },
    ];
    return pieces;
  },
};

export default stat;
