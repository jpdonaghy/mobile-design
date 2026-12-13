import { none, v, type Dim, type Model, type Paint, type Rect } from '../exploded-types';

/** The medium block, 48 by 50: a weekday over the day number, centred, no gap between them. The
    states are the block's tense, and the dot. The dashed outline is drawn as a solid line: the view
    has no dashes. */
const dateBlock: Model = {
  id: 'date-block',
  name: 'Date block',
  names: [
    { id: 'attention-dot', label: 'Dot', side: 'end' },
    { id: 'dow', label: 'Weekday', side: 'end' },
    { id: 'date', label: 'Number' },
    { id: 'outline', label: 'Outline', side: 'end' },
    { id: 'well', label: 'Well' },
  ],
  states: [
    { id: 'past', label: 'Past' },
    { id: 'today', label: 'Today' },
    { id: 'future', label: 'Future' },
    { id: 'attention', label: 'Dot' },
  ],
  gap: 36,
  build(env, state) {
    const today = state === 'today';
    const future = state === 'future' || state === 'attention';
    const dot = state === 'attention';
    const dowText = today ? 'Wed' : future ? 'Fri' : 'Mon';
    const dateText = today ? '17' : future ? '12' : '14';
    const W = 48;
    const H = 50;
    const r = env.radius('md');
    const fill = today ? v('brand-primary') : future ? v('surfaces-paper') : v('surfaces-surface2');
    const ink = today ? v('brand-ink') : v('ink-secondary');

    // Two lines of 12.6 and 21, centred as a column.
    const dowH = 12.6;
    const dateH = 21;
    const top = (H - dowH - dateH) / 2;
    const dowW = env.text(dowText, 12, 500);
    const dateW = env.text(dateText.replace(/[0-9]/g, '4'), 20, 500);
    const dowX = (W - dowW) / 2;
    const dateX = (W - dateW) / 2;
    const dowY = top;
    const dateY = top + dowH;
    const dotS = 6;
    const dotX = W - dotS;

    const whole: Rect = { x: -16, y: -16, w: W + 32, h: H + 32 };
    const well: Paint = { kind: 'box', fill };
    const outline: Paint = future ? { kind: 'box', ring: { w: 2, color: v('hairlines-line-strong') } } : none;

    const dowDims: Dim[] = [
      { kind: 'v', id: 'dow.line', label: 'Line height', y1: dowY, y2: dowY + dowH, xa: dowX, xb: dowX, edge: 0, side: 'start' },
      { kind: 'v', id: 'dow.top', label: 'Space above', y1: 0, y2: dowY, xa: dowX + dowW, xb: dowX + dowW, edge: W, side: 'end' },
    ];

    return [
      {
        id: 'well',
        label: 'Well',
        side: 'start',
        level: 0,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r,
        paint: well,
        context: [],
        frame: whole,
        dims: [
          { kind: 'h', id: 'well.width', label: 'Width', token: 's8 + s2', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'well.height', label: 'Height', token: 's8 + s2 + 2', y1: 0, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'r', id: 'well.corner', label: 'Corner', token: 'radius.md', x: 0, y: 0, r },
        ],
      },
      {
        id: 'outline',
        label: 'Outline',
        side: 'end',
        level: 0.6,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r,
        paint: outline,
        context: ['well'],
        frame: whole,
        dims: [
          { kind: 'in', id: 'outline.stroke', label: 'Stroke', token: 's1/2', x1: 0, x2: 2, y: H / 2 },
          { kind: 'r', id: 'outline.corner', label: 'Corner', token: 'radius.md', x: 0, y: 0, r },
        ],
      },
      {
        id: 'dow',
        label: 'Weekday',
        side: 'end',
        level: 2.2,
        x: dowX,
        y: dowY,
        w: dowW,
        h: dowH,
        r: 0,
        paint: { kind: 'text', text: dowText, size: 12, line: dowH, weight: 500, color: ink, align: 'center' },
        context: ['well', 'date'],
        frame: whole,
        dims: dowDims,
      },
      {
        id: 'date',
        label: 'Number',
        side: 'start',
        level: 1.5,
        x: dateX,
        y: dateY,
        w: dateW,
        h: dateH,
        r: 0,
        paint: { kind: 'text', text: dateText, size: 20, line: dateH, weight: 500, color: ink, align: 'center', tabular: true },
        context: ['well', 'dow'],
        frame: whole,
        dims: [
          { kind: 'v', id: 'date.line', label: 'Line height', token: 'title 20/21', y1: dateY, y2: dateY + dateH, xa: dateX, xb: dateX, edge: 0, side: 'start' },
          { kind: 'v', id: 'date.bottom', label: 'Space below', y1: dateY + dateH, y2: H, xa: dateX + dateW, xb: dateX + dateW, edge: W, side: 'end' },
        ],
      },
      {
        id: 'attention-dot',
        label: 'Dot',
        side: 'end',
        level: 3,
        x: dotX,
        y: 0,
        w: dotS,
        h: dotS,
        r: dotS / 2,
        paint: dot ? { kind: 'box', fill: v('warning-color'), ring: { w: 2, color: v('surfaces-paper') } } : none,
        context: ['well'],
        frame: { x: -8, y: -12, w: W + 24, h: H + 20 },
        dims: [
          { kind: 'h', id: 'attention-dot.size', label: 'Size', token: 'badgeDot', x1: dotX, x2: dotX + dotS, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'attention-dot.height', label: 'Height', token: 'badgeDot', y1: 0, y2: dotS, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
    ];
  },
};

export default dateBlock;
