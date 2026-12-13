import { none, v, type Bit, type Model, type Rect } from '../exploded-types';

const N = 3;
const T = 48;
const MARK_H = 9;
const DOT = 9;
const PILL = 27;

/** Three pages in the standard density: the spec's numbers, at the width the component's own page
    shows it. Target, focus ring and mark repeat once a page; each is shown as the shapes
    themselves. A state moves the current page, presses a target or focuses one. */
const pageIndicator: Model = {
  id: 'page-indicator',
  name: 'Page indicator',
  names: [
    { id: 'mark', label: 'Mark', side: 'end' },
    { id: 'focus-ring', label: 'Focus ring', side: 'end' },
    { id: 'target', label: 'Target' },
    { id: 'row', label: 'Row' },
  ],
  shade: 0.3,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'next', label: 'Next page' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'focused', label: 'Focused' },
  ],
  build(_env, state) {
    const W = N * T;
    const cur = state === 'next' ? 1 : 0;
    const pressed = state === 'pressed' ? 1 : -1;
    const focused = state === 'focused' ? 1 : -1;
    const at = (i: number) => i * T;
    const markW = (i: number) => (i === cur ? PILL : DOT);
    const markX = (i: number) => at(i) + (T - markW(i)) / 2;
    const markY = (T - MARK_H) / 2;
    const whole: Rect = { x: 0, y: 0, w: W, h: T };
    /** One target with a little room round it. */
    const close = (i: number): Rect => ({ x: at(i) - 12, y: -4, w: T + 24, h: T + 8 });
    const wash = `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)`;

    const targets: Bit[] = Array.from({ length: N }, (_, i) => ({
      x: at(i),
      y: 0,
      w: T,
      h: T,
      r: T / 2,
      paint: i === pressed ? { kind: 'box', fill: wash } : none,
    }));
    const rings: Bit[] = Array.from({ length: N }, (_, i) => ({
      x: at(i),
      y: 0,
      w: T,
      h: T,
      r: T / 2,
      paint: i === focused ? { kind: 'box', fill: v('brand-soft'), ring: { w: 2, color: v('brand-primary') } } : none,
    }));
    const marks: Bit[] = Array.from({ length: N }, (_, i) => ({
      x: markX(i),
      y: markY,
      w: markW(i),
      h: MARK_H,
      r: MARK_H / 2,
      paint: { kind: 'box', fill: v(i === cur ? 'brand-primary' : 'hairlines-line-control') },
    }));
    /** The target the plate looks at: the one pressed or focused, else the current one. */
    const f = pressed >= 0 ? pressed : focused >= 0 ? focused : cur;
    return [
      {
        id: 'row',
        label: 'Row',
        level: 0,
        side: 'start',
        ...whole,
        r: 0,
        paint: none,
        context: ['target', 'mark'],
        frame: whole,
        dims: [
          { kind: 'h', id: 'row.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'row.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: T, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'target',
        label: 'Target',
        level: 1,
        side: 'start',
        ...whole,
        r: 0,
        anchor: { x: 0, y: T / 2 },
        paint: { kind: 'group', each: true, bits: targets },
        context: ['mark'],
        frame: close(f),
        dims: [
          { kind: 'h', id: 'target.width', label: 'Width', token: 'standardTapTarget', x1: at(f), x2: at(f) + T, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'target.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: T, xa: at(f), xb: at(f), edge: at(f), side: 'start' },
          { kind: 'r', id: 'target.corner', label: 'Wash corner', token: 'radius.pill', x: at(f), y: 0, r: T / 2 },
        ],
      },
      {
        id: 'focus-ring',
        label: 'Focus ring',
        level: 2,
        side: 'end',
        ...whole,
        r: 0,
        anchor: { x: W, y: T / 2 },
        paint: { kind: 'group', each: true, bits: rings },
        context: ['target', 'mark'],
        frame: close(f),
        dims: [
          { kind: 'h', id: 'focus-ring.width', label: 'Width', token: 'standardTapTarget', x1: at(f), x2: at(f) + T, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Border', token: 's1 / 2', x1: at(f), x2: at(f) + 2, y: T / 2 },
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', token: 'radius.pill', x: at(f), y: 0, r: T / 2 },
        ],
      },
      {
        id: 'mark',
        label: 'Mark',
        level: 3,
        side: 'end',
        ...whole,
        r: 0,
        anchor: { x: markX(N - 1) + DOT, y: markY + MARK_H / 2 },
        paint: { kind: 'group', each: true, bits: marks },
        context: ['target'],
        frame: close(cur),
        dims: [
          { kind: 'h', id: 'mark.width', label: 'Current width', token: 'pageIndicatorActiveMarkWidth', x1: markX(cur), x2: markX(cur) + PILL, ya: markY + MARK_H, yb: markY + MARK_H, edge: markY + MARK_H, side: 'below' },
          { kind: 'v', id: 'mark.height', label: 'Height', token: 'pageIndicatorMarkExtent', y1: markY, y2: markY + MARK_H, xa: markX(cur) + PILL, xb: markX(cur) + PILL, edge: markX(cur) + PILL, side: 'end' },
          { kind: 'r', id: 'mark.corner', label: 'Corner', token: 'radius.pill', x: markX(cur), y: markY, r: MARK_H / 2 },
        ],
      },
    ];
  },
};

export default pageIndicator;
