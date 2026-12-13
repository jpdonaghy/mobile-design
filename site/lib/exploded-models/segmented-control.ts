import { none, v, type Bit, type Model, type Rect } from '../exploded-types';

const LABELS = ['List', 'Board', 'Map'];

/** Three views with the thumb under one of them: the spec's numbers, at the width the
    component's own page shows it. A state moves the thumb, and the thumb slides there. */
const segmentedControl: Model = {
  id: 'segmented-control',
  name: 'Segmented control',
  names: [
    { id: 'label', label: 'Label', side: 'end' },
    { id: 'segment', label: 'Segment', side: 'end' },
    { id: 'thumb', label: 'Thumb' },
    { id: 'track', label: 'Track' },
    { id: 'frame', label: 'Frame' },
  ],
  states: [
    { id: 'first', label: 'First' },
    { id: 'second', label: 'Second' },
    { id: 'third', label: 'Third' },
    { id: 'pressed', label: 'Pressed' },
  ],
  build(env, state) {
    const W = 360;
    const H = 48;
    const trackH = 44;
    const inset = 3;
    const n = LABELS.length;
    const share = (W - 2 * inset) / n;
    const trackY = (H - trackH) / 2;
    const thumbH = trackH - 2 * inset;
    const thumbY = trackY + inset;
    const trackR = Math.min(env.radius('md'), trackH / 2);
    const thumbR = Math.min(Math.max(0, env.radius('md') - inset), thumbH / 2);
    const chosen = state === 'second' ? 1 : state === 'third' ? 2 : 0;
    /** The segment under the finger: the one after the chosen one. */
    const pressed = state === 'pressed' ? 1 : -1;
    const at = (i: number) => inset + i * share;
    const thumbX = at(chosen);
    const line = 20;
    const labelY = (H - line) / 2;
    const widths = LABELS.map((text) => env.text(text, 14, 500));
    const labelX = (i: number) => at(i) + (share - widths[i]!) / 2;
    const whole: Rect = { x: 0, y: 0, w: W, h: H };
    /** One segment with a little room round it: what the plate frames for the pieces in it. */
    const close = (i: number): Rect => ({ x: at(i) - 12, y: -4, w: share + 24, h: H + 8 });
    const segments: Bit[] = LABELS.map((_, i) => ({ x: at(i), y: 0, w: share, h: H, r: 0, paint: none }));
    // The press tint is the segment's, cut to the thumb's shape.
    if (pressed >= 0) {
      segments.push({ x: at(pressed), y: thumbY, w: share, h: thumbH, r: thumbR, paint: { kind: 'box', fill: `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)` } });
    }
    return [
      {
        id: 'frame',
        label: 'Frame',
        level: 0,
        side: 'start',
        ...whole,
        r: 0,
        paint: none,
        context: ['track', 'thumb', 'label'],
        frame: whole,
        dims: [
          { kind: 'h', id: 'frame.width', label: 'Width', token: 'full', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'frame.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'track',
        label: 'Track',
        level: 1,
        side: 'start',
        x: 0,
        y: trackY,
        w: W,
        h: trackH,
        r: trackR,
        paint: { kind: 'box', fill: v('surfaces-surface2') },
        context: [],
        frame: whole,
        dims: [
          { kind: 'h', id: 'track.width', label: 'Width', token: 'full', x1: 0, x2: W, ya: trackY, yb: trackY, edge: trackY, side: 'above' },
          { kind: 'v', id: 'track.height', label: 'Height', y1: trackY, y2: trackY + trackH, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'r', id: 'track.corner', label: 'Corner', token: 'radius.md', x: 0, y: trackY, r: trackR },
        ],
      },
      {
        id: 'thumb',
        label: 'Thumb',
        level: 2,
        side: 'start',
        x: thumbX,
        y: thumbY,
        w: share,
        h: thumbH,
        r: thumbR,
        paint: { kind: 'box', fill: v('surfaces-paper'), ring: { w: 1, color: v('hairlines-line') } },
        context: ['track'],
        frame: close(chosen),
        dims: [
          { kind: 'h', id: 'thumb.width', label: 'Width', token: 'one share', x1: thumbX, x2: thumbX + share, ya: thumbY, yb: thumbY, edge: trackY, side: 'above' },
          { kind: 'v', id: 'thumb.height', label: 'Height', y1: thumbY, y2: thumbY + thumbH, xa: thumbX + share, xb: thumbX + share, edge: thumbX + share, side: 'end' },
          { kind: 'v', id: 'thumb.inset', label: 'Inset', y1: thumbY + thumbH, y2: trackY + trackH, xa: thumbX, xb: thumbX, edge: thumbX, side: 'start' },
          { kind: 'r', id: 'thumb.corner', label: 'Corner', token: 'radius.md - 3', x: thumbX, y: thumbY, r: thumbR },
        ],
      },
      {
        id: 'segment',
        label: 'Segment',
        level: 3,
        side: 'end',
        ...whole,
        x: inset,
        w: W - 2 * inset,
        r: 0,
        anchor: { x: W - inset, y: H / 2 },
        paint: { kind: 'group', each: true, bits: segments },
        context: ['track', 'thumb', 'label'],
        frame: whole,
        dims: [
          { kind: 'h', id: 'segment.width', label: 'Width', token: 'one share', x1: at(chosen), x2: at(chosen) + share, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'segment.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: H, xa: inset, xb: inset, edge: 0, side: 'start' },
          { kind: 'h', id: 'segment.inset', label: 'Inset', x1: 0, x2: inset, ya: H, yb: H, edge: H, side: 'below' },
        ],
      },
      {
        id: 'label',
        label: 'Label',
        level: 4,
        side: 'end',
        x: labelX(0),
        y: labelY,
        w: labelX(n - 1) + widths[n - 1]! - labelX(0),
        h: line,
        r: 0,
        anchor: { x: labelX(n - 1) + widths[n - 1]!, y: labelY + line / 2 },
        paint: {
          kind: 'group',
          each: true,
          bits: LABELS.map((text, i) => ({
            x: labelX(i),
            y: labelY,
            w: widths[i]!,
            h: line,
            r: 0,
            paint: { kind: 'text', text, size: 14, line, weight: 500, color: v(i === chosen ? 'ink-primary' : 'ink-secondary') },
          })),
        },
        context: ['track', 'thumb'],
        frame: close(chosen),
        dims: [
          { kind: 'h', id: 'label.width', label: 'Width', x1: labelX(chosen), x2: labelX(chosen) + widths[chosen]!, ya: labelY, yb: labelY, edge: trackY, side: 'above' },
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'labelSmall 14/20', y1: labelY, y2: labelY + line, xa: labelX(chosen), xb: labelX(chosen), edge: at(chosen), side: 'start' },
          { kind: 'h', id: 'label.pad', label: 'Side padding', token: 's2', x1: at(chosen), x2: at(chosen) + 8, ya: thumbY + thumbH, yb: thumbY + thumbH, edge: trackY + trackH, side: 'below' },
        ],
      },
    ];
  },
};

export default segmentedControl;
