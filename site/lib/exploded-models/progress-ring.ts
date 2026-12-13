import { none, v, type Model, type Piece, type Rect } from '../exploded-types';

/** The ring at its default size: a state changes the width of the band, or the value. The arc is drawn by the view at a fixed sweep, so a full ring is not drawn. */
const progressRing: Model = {
  id: 'progress-ring',
  name: 'Progress ring',
  names: [
    { id: 'center-slot', label: 'Centre' },
    { id: 'progress-arc', label: 'Arc', side: 'end' },
    { id: 'track', label: 'Track' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'thin', label: 'Thin' },
    { id: 'empty', label: 'Empty' },
  ],
  gap: 40,
  build(env, state) {
    const thin = state === 'thin';
    const empty = state === 'empty';
    const S = 160;
    const T = thin ? 8 : 12;
    const whole: Rect = { x: 0, y: 0, w: S, h: S };
    const frame: Rect = { x: -4, y: -4, w: S + 8, h: S + 8 };

    // The readout is two lines, centred in the ring.
    const number = empty ? '0%' : '73%';
    const caption = empty ? 'not started' : 'on track';
    const nw = env.text(number, 20, 500);
    const cw = env.text(caption, 14, 400);
    const W = Math.max(nw, cw);
    const H = 44;
    const centre: Rect = { x: (S - W) / 2, y: (S - H) / 2, w: W, h: H };
    // A thin ring has no text: the slot keeps its place, empty.
    const slot = { x: (160 - 50.92) / 2, y: (160 - H) / 2, w: 50.92, h: H };
    const slotAt: Rect = thin ? { x: (S - slot.w) / 2, y: (S - H) / 2, w: slot.w, h: H } : centre;

    const track: Piece = {
      id: 'track',
      label: 'Track',
      level: 0,
      side: 'start',
      ...whole,
      r: S / 2,
      paint: { kind: 'box', ring: { w: T, color: v('neutral-soft') } },
      context: [],
      frame,
      dims: [
        { kind: 'h', id: 'track.size', label: 'Size', x1: 0, x2: S, ya: 0, yb: 0, edge: 0, side: 'above' },
        { kind: 'in', id: 'track.thickness', label: 'Thickness', x1: 0, x2: T, y: S / 2 },
      ],
    };
    const arc: Piece = {
      id: 'progress-arc',
      label: 'Arc',
      level: 1,
      side: 'end',
      ...whole,
      r: S / 2,
      paint: empty ? none : { kind: 'arc', stroke: T, color: v('brand-primary') },
      context: ['track'],
      frame,
      dims: [
        { kind: 'h', id: 'progress-arc.size', label: 'Size', x1: 0, x2: S, ya: 0, yb: 0, edge: 0, side: 'above' },
        { kind: 'in', id: 'progress-arc.thickness', label: 'Thickness', x1: 0, x2: T, y: S / 2 },
      ],
    };
    const text = (t: string, size: number, line: number, weight: number, color: string, y: number) => ({
      x: slotAt.x + (slotAt.w - env.text(t, size, weight)) / 2,
      y: slotAt.y + y,
      w: env.text(t, size, weight),
      h: line,
      r: 0,
      paint: { kind: 'text' as const, text: t, size, line, weight, color },
    });
    const center: Piece = {
      id: 'center-slot',
      label: 'Centre',
      level: 3,
      side: 'start',
      ...slotAt,
      r: 0,
      paint: thin
        ? none
        : {
            kind: 'group',
            bits: [
              text(number, 20, 24, 500, v('ink-primary'), 0),
              text(caption, 14, 20, 400, v('ink-secondary'), 24),
            ],
          },
      context: ['track'],
      frame,
      dims: [
        { kind: 'h', id: 'center-slot.hole', label: 'Hole width', x1: T, x2: S - T, ya: S - T, yb: S - T, edge: S, side: 'below' },
        { kind: 'v', id: 'center-slot.holeh', label: 'Hole height', y1: T, y2: S - T, xa: T, xb: T, edge: 0, side: 'start' },
      ],
    };
    return [track, arc, center];
  },
};

export default progressRing;
