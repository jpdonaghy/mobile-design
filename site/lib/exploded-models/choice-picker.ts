import { v, type Bit, type Model, type Piece, type Rect } from '../exploded-types';

/** One option of the picker with everything it can hold: the circle at the start, a label and a
    line under it, a value at the end, and extra content under the row, all inside the option's
    card. The spec's numbers at the comfortable density, at a phone's width. The states are the
    option unchosen, chosen (a quiet fill, a 2 border inside, a dot in the circle), and chosen in
    the flat variant, where the card gives way to a line. */
const choicePicker: Model = {
  id: 'choice-picker',
  name: 'Choice picker',
  names: [
    { id: 'state-indicator', label: 'Circle' },
    { id: 'trailing-text', label: 'Value', side: 'end' },
    { id: 'text-column', label: 'Text' },
    { id: 'embedded-content', label: 'Extra content', side: 'end' },
    { id: 'row-container', label: 'Row' },
  ],
  gap: 36,
  states: [
    { id: 'unselected', label: 'Unchosen' },
    { id: 'selected', label: 'Chosen' },
    { id: 'flat', label: 'Flat' },
  ],
  build(env, state) {
    const flat = state === 'flat';
    const selected = state !== 'unselected';
    const W = 360;
    // The card's padding: 14 across and 10 down; the flat row's 8 and 12.
    const padX = flat ? 8 : 14;
    const padY = flat ? 12 : 10;
    const dot = 22;
    const labelText = 'Checking';
    const subText = 'Ends in 4821';
    const valueText = '$3,737';
    const noteText = 'Enter an amount up to $480';
    const labelW = env.text(labelText, 16, 500);
    const subW = env.text(subText, 14, 400);
    const valueW = env.text(valueText, 12, 400);
    const textH = 24 + 2 + 20;
    const rowH = padY + textH + padY;
    // Across: the circle at the start, 12, the text column, and, 8 on, the value at the end.
    const dotX = padX;
    const dotY = rowH / 2 - dot / 2;
    const textX = dotX + dot + 12;
    const valueX = W - padX - valueW;
    const textW = valueX - 8 - textX;
    const valueY = rowH / 2 - 8;
    const subY = padY + 24 + 2;
    // The extra content: a card of its own under the row, 16 in from each side, with 12 under it.
    const exX = 16;
    const exW = W - 32;
    const exSurfaceH = 12 + 20 + 12;
    const exH = exSurfaceH + padY;
    const H = rowH + exH;
    const md = env.radius('md');
    const sm = env.radius('sm');
    const edge = selected && !flat ? 2 : 1;

    const whole: Rect = { x: -8, y: -8, w: W + 16, h: H + 16 };

    const textBits: Bit[] = [
      { x: textX, y: padY, w: labelW, h: 24, r: 0, paint: { kind: 'text', text: labelText, size: 16, line: 24, weight: 500, color: v('ink-primary') } },
      { x: textX, y: subY, w: subW, h: 20, r: 0, paint: { kind: 'text', text: subText, size: 14, line: 20, weight: 400, color: v('ink-secondary') } },
    ];
    // The circle: a ring of 2, and when chosen a dot of 12 in its middle, both in the one colour.
    const dotBits: Bit[] = [
      { x: dotX, y: dotY, w: dot, h: dot, r: dot / 2, paint: { kind: 'box', ring: { w: 2, color: selected ? v('selection-indicator') : v('hairlines-line-control') } } },
      ...(selected ? [{ x: dotX + 5, y: dotY + 5, w: 12, h: 12, r: 6, paint: { kind: 'box', fill: v('selection-indicator') } } as Bit] : []),
    ];
    const exBits: Bit[] = [
      { x: exX, y: rowH, w: exW, h: exSurfaceH, r: sm, paint: { kind: 'box', fill: v('surfaces-surface'), ring: { w: 1, color: v('hairlines-line') } } },
      { x: exX + 20, y: rowH + 12, w: exW - 40, h: 20, r: 0, paint: { kind: 'text', text: noteText, size: 14, line: 20, weight: 400, color: v('ink-secondary') } },
    ];

    const pieces: Piece[] = [
      {
        id: 'row-container',
        label: 'Row',
        side: 'start',
        level: 0,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: flat ? 0 : md,
        paint: flat
          ? { kind: 'group', bits: [{ x: 0, y: H - 1, w: W, h: 1, r: 0, paint: { kind: 'box', fill: v('hairlines-line') } }] }
          : { kind: 'box', fill: selected ? v('neutral-soft') : v('surfaces-surface'), ring: { w: edge, color: selected ? v('selection-outline') : v('hairlines-line') } },
        ground: true,
        context: ['text-column', 'trailing-text', 'state-indicator', 'embedded-content'],
        frame: whole,
        dims: [
          { kind: 'h', id: 'row-container.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          flat
            ? { kind: 'v', id: 'row-container.line', label: 'Line', token: 's1 / 2', y1: H - 1, y2: H, xa: W, xb: W, edge: W, side: 'end' }
            : { kind: 'r', id: 'row-container.corner', label: 'Corner', token: 'radius.md', x: 0, y: 0, r: md },
          flat
            ? { kind: 'h', id: 'row-container.side', label: 'Side padding', token: 's2', x1: 0, x2: padX, ya: H, yb: H, edge: H, side: 'below' }
            : { kind: 'in', id: 'row-container.border', label: 'Border', x1: W - edge, x2: W, y: rowH / 2 },
        ],
      },
      {
        id: 'text-column',
        label: 'Text',
        side: 'start',
        level: 1.5,
        x: textX,
        y: padY,
        w: textW,
        h: textH,
        r: 0,
        paint: { kind: 'group', bits: textBits },
        context: ['row-container', 'trailing-text'],
        frame: { x: -8, y: -8, w: textW + padX + 40, h: rowH + 16 },
        dims: [
          { kind: 'h', id: 'text-column.start', label: 'Gap after circle', token: 's3', x1: dotX + dot, x2: textX, ya: padY, yb: padY, edge: 0, side: 'above' },
          { kind: 'v', id: 'text-column.top', label: 'Top padding', token: flat ? 's3' : 's3 - s1/2', y1: 0, y2: padY, xa: textX + textW, xb: textX + textW, edge: textX + textW, side: 'end' },
          { kind: 'v', id: 'text-column.gap', label: 'Gap', y1: padY + 24, y2: subY, xa: textX + subW, xb: textX + subW, edge: textX + subW, side: 'end' },
        ],
      },
      {
        id: 'trailing-text',
        label: 'Value',
        side: 'end',
        level: 2.0,
        x: valueX,
        y: valueY,
        w: valueW,
        h: 16,
        r: 0,
        paint: { kind: 'text', text: valueText, size: 12, line: 16, weight: 400, color: v('ink-primary'), tabular: true },
        context: ['text-column'],
        frame: { x: valueX - 56, y: valueY - 30, w: W - valueX + 64, h: 76 },
        dims: [
          { kind: 'v', id: 'trailing-text.line', label: 'Line height', token: 'metadata 12/16', y1: valueY, y2: valueY + 16, xa: valueX, xb: valueX, edge: valueX, side: 'start' },
          { kind: 'h', id: 'trailing-text.gapStart', label: 'Gap before', token: 's2', x1: textX + textW, x2: valueX, ya: valueY + 16, yb: valueY + 16, edge: valueY + 16, side: 'below' },
          { kind: 'h', id: 'trailing-text.gapEnd', label: 'End padding', token: flat ? 's2' : 's4 - s1/2', x1: valueX + valueW, x2: W - padX, ya: valueY, yb: valueY, edge: valueY, side: 'above' },
        ],
      },
      {
        id: 'state-indicator',
        label: 'Circle',
        side: 'start',
        level: 2.5,
        x: dotX,
        y: dotY,
        w: dot,
        h: dot,
        r: dot / 2,
        paint: { kind: 'group', bits: dotBits },
        context: ['row-container', 'text-column'],
        frame: { x: -8, y: dotY - 30, w: dot + padX + 12 + 44, h: dot + 60 },
        dims: [
          { kind: 'h', id: 'state-indicator.size', label: 'Circle', token: 's5 + s1/2', x1: dotX, x2: dotX + dot, ya: dotY, yb: dotY, edge: dotY, side: 'above' },
          { kind: 'h', id: 'state-indicator.pad', label: 'Start padding', token: flat ? 's2' : 's4 - s1/2', x1: 0, x2: dotX, ya: dotY + dot, yb: dotY + dot, edge: dotY + dot, side: 'below' },
          { kind: 'in', id: 'state-indicator.border', label: 'Ring', token: 's1/2', x1: dotX, x2: dotX + 2, y: dotY + dot / 2 },
          ...(selected ? [{ kind: 'h', id: 'state-indicator.dot', label: 'Dot', token: 's3', x1: dotX + 5, x2: dotX + 17, ya: dotY + 17, yb: dotY + 17, edge: dotY + dot, side: 'below' } as const] : []),
        ],
      },
      {
        id: 'embedded-content',
        label: 'Extra content',
        side: 'end',
        level: 0.6,
        x: 0,
        y: rowH,
        w: W,
        h: exH,
        r: 0,
        anchor: { x: W, y: rowH + exSurfaceH / 2 },
        paint: { kind: 'group', bits: exBits },
        context: ['row-container'],
        frame: { x: -8, y: rowH - 18, w: W + 16, h: exH + 36 },
        dims: [
          { kind: 'h', id: 'embedded-content.start', label: 'Start padding', token: 's4', x1: 0, x2: exX, ya: rowH + exSurfaceH, yb: rowH + exSurfaceH, edge: rowH + exSurfaceH, side: 'below' },
          { kind: 'v', id: 'embedded-content.bottom', label: 'Bottom padding', token: 's3', y1: rowH + exSurfaceH, y2: H, xa: exX + exW, xb: exX + exW, edge: exX + exW, side: 'end' },
          { kind: 'h', id: 'embedded-content.inner', label: 'Inner padding', token: 's5', x1: exX, x2: exX + 20, ya: rowH, yb: rowH, edge: rowH, side: 'above' },
          { kind: 'r', id: 'embedded-content.corner', label: 'Corner', token: 'radius.sm', x: exX, y: rowH, r: sm },
        ],
      },
    ];
    return pieces;
  },
};

export default choicePicker;
