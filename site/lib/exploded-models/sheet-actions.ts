import { v, type Bit, type Model, type Rect } from '../exploded-types';

/** The footer of a sheet: a line of status, a row of the caller's, the main button and the quiet
    one under it, all full width, at the comfortable density. The sheet owns the surface and the outer margins, so none is drawn. */
const sheetActions: Model = {
  id: 'sheet-actions',
  name: 'Sheet actions',
  names: [
    { id: 'status-line', label: 'Status line' },
    { id: 'detail', label: 'Detail', side: 'end' },
    { id: 'primary', label: 'Main action', side: 'end' },
    { id: 'secondary', label: 'Quiet action' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Main pressed' },
    { id: 'quiet', label: 'Quiet pressed' },
    { id: 'focused', label: 'Focused' },
    { id: 'loading', label: 'Loading' },
  ],
  gap: 40,
  shade: 0.35,
  build(env, state) {
    const W = 360;
    const statusH = 20;
    const gapS = 8;
    const detailH = 24;
    const btnH = 48;
    const detailY = statusH + gapS;
    const py = detailY + detailH + gapS;
    const sy = py + btnH + gapS;
    const rMd = env.radius('md');
    const secLabel = 'Back';
    const priLabel = 'Create workspace';
    const sec: Rect = { x: 0, y: sy, w: W, h: btnH };
    const pri: Rect = { x: 0, y: py, w: W, h: btnH };
    const term = 'Total days';
    const termW = env.text(term, 14, 500);
    const factW = env.text('3', 16, 500);

    const loading = state === 'loading';
    const priFill = state === 'pressed' ? v('brand-press') : v('brand-primary');
    const priInk = loading ? `color-mix(in srgb, ${v('brand-ink')} 45%, transparent)` : v('brand-ink');
    const secWash = state === 'quiet' ? `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)` : undefined;

    const secBits: Bit[] = [
      { ...sec, r: rMd, paint: { kind: 'box', fill: secWash, ring: { w: 1, color: v('hairlines-line-strong') } } },
      { x: sec.x, y: sec.y + 12, w: sec.w, h: 24, r: 0, paint: { kind: 'text', text: secLabel, size: 16, line: 24, weight: 500, color: v('ink-primary'), align: 'center' } },
    ];

    const labelW = env.text(priLabel, 16, 500);
    const priBits: Bit[] = [{ ...pri, r: rMd, paint: { kind: 'box', fill: priFill } }];
    if (loading) {
      const total = 18 + 8 + labelW;
      const x0 = pri.x + (pri.w - total) / 2;
      priBits.push({ x: x0, y: pri.y + 15, w: 18, h: 18, r: 9, paint: { kind: 'arc', stroke: 2, color: priInk } });
      priBits.push({ x: x0 + 26, y: pri.y + 12, w: labelW, h: 24, r: 0, paint: { kind: 'text', text: priLabel, size: 16, line: 24, weight: 500, color: priInk } });
    } else {
      priBits.push({ x: pri.x, y: pri.y + 12, w: pri.w, h: 24, r: 0, paint: { kind: 'text', text: priLabel, size: 16, line: 24, weight: 500, color: priInk, align: 'center' } });
    }
    if (state === 'focused') {
      priBits.push({ x: pri.x - 4, y: pri.y - 4, w: pri.w + 8, h: pri.h + 8, r: rMd + 4, paint: { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } } });
    }

    const priBottom = py + btnH;
    const secBottom = sy + btnH;
    const detailBits: Bit[] = [
      { x: 0, y: detailY + 2, w: termW, h: 20, r: 0, paint: { kind: 'text', text: term, size: 14, line: 20, weight: 500, color: v('ink-secondary') } },
      { x: W - factW, y: detailY, w: factW, h: 24, r: 0, paint: { kind: 'text', text: '3', size: 16, line: 24, weight: 500, color: v('ink-primary'), tabular: true } },
    ];

    return [
      {
        id: 'status-line',
        label: 'Status line',
        level: 1.6,
        side: 'start',
        x: 0,
        y: 0,
        w: W,
        h: statusH,
        r: 0,
        paint: { kind: 'text', text: '3 selected', size: 14, line: 20, weight: 400, color: v('ink-secondary') },
        context: ['detail', 'primary'],
        frame: { x: -8, y: -10, w: W + 16, h: detailY + detailH + 18 },
        dims: [
          { kind: 'h', id: 'status-line.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'status-line.height', label: 'Line height', token: 'bodySmall 14/20', y1: 0, y2: statusH, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'status-line.gap', label: 'Gap below', token: 's2', y1: statusH, y2: detailY, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        id: 'detail',
        label: 'Detail',
        level: 1.2,
        side: 'end',
        x: 0,
        y: detailY,
        w: W,
        h: detailH,
        r: 0,
        paint: { kind: 'group', bits: detailBits },
        context: ['status-line', 'primary'],
        frame: { x: -8, y: detailY - 22, w: W + 16, h: detailH + gapS + 44 },
        dims: [
          { kind: 'h', id: 'detail.width', label: 'Width', x1: 0, x2: W, ya: detailY, yb: detailY, edge: detailY, side: 'above' },
          { kind: 'v', id: 'detail.gap', label: 'Gap below', token: 's2', y1: detailY + detailH, y2: py, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        id: 'primary',
        label: 'Main action',
        level: 0.6,
        side: 'end',
        ...pri,
        r: rMd,
        paint: { kind: 'group', bits: priBits },
        context: ['detail', 'secondary'],
        frame: { x: -8, y: py - 22, w: W + 16, h: btnH + gapS + 44 },
        dims: [
          { kind: 'v', id: 'primary.height', label: 'Height', token: 'controlH', y1: py, y2: priBottom, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'h', id: 'primary.inset', label: 'Side padding', token: 'padCard', x1: 0, x2: 20, ya: priBottom, yb: priBottom, edge: priBottom, side: 'below' },
          { kind: 'v', id: 'primary.gap', label: 'Gap to quiet', token: 's2', y1: priBottom, y2: sy, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'r', id: 'primary.corner', label: 'Corner', token: 'radius.md', x: 0, y: py, r: rMd },
        ],
      },
      {
        id: 'secondary',
        label: 'Quiet action',
        level: 0.2,
        side: 'start',
        ...sec,
        r: rMd,
        paint: { kind: 'group', bits: secBits },
        context: ['primary'],
        frame: { x: -8, y: sy - 22, w: W + 16, h: btnH + 44 },
        dims: [
          { kind: 'v', id: 'secondary.height', label: 'Height', token: 'controlH', y1: sy, y2: secBottom, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'secondary.inset', label: 'Side padding', token: 'padCard', x1: 0, x2: 20, ya: secBottom, yb: secBottom, edge: secBottom, side: 'below' },
          { kind: 'r', id: 'secondary.corner', label: 'Corner', token: 'radius.md', x: 0, y: sy, r: rMd },
        ],
      },
    ];
  },
};

export default sheetActions;
