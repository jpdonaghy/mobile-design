import { none, v, type Model, type Paint, type Rect } from '../exploded-types';

/** The chevron, the check and the warning's clock, stroked on the icon grid of 24. */
const CHEVRON = 'M9.5 6.5 15 12l-5.5 5.5';
const CHECK = 'M5 12.5 9.5 17 19 7.5';
const CLOCK = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18ZM12 7.5V12l3.5 2';

/** A share of a token, as the spec gives the borders and as the label fades. */
const share = (name: string, pct: number) => `color-mix(in srgb, ${v(name)} ${pct}%, transparent)`;

/** The slide confirm with its note above and its receipt below, at the width the specimen gives
    it: the spec's numbers. The states are the slide itself: the thumb starts home, goes part way
    while the label gives way, parks at the end with the spinner, then turns to done. The thumb,
    its glyph and the spinner move as one, and their plates follow them. */
const slideConfirm: Model = {
  id: 'slide-confirm',
  name: 'Slide to confirm',
  names: [
    { id: 'warning', label: 'Warning', side: 'end' },
    { id: 'spinner', label: 'Spinner' },
    { id: 'glyph', label: 'Glyph' },
    { id: 'thumb', label: 'Thumb' },
    { id: 'label', label: 'Label', side: 'end' },
    { id: 'focus-ring', label: 'Focus ring', side: 'end' },
    { id: 'track', label: 'Track' },
    { id: 'record-caption', label: 'Caption', side: 'end' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'sliding', label: 'Sliding' },
    { id: 'sending', label: 'Sending' },
    { id: 'done', label: 'Done' },
    { id: 'focused', label: 'Focused' },
  ],
  gap: 34,
  build(env, state) {
    const sending = state === 'sending';
    const done = state === 'done';
    const W = 360;

    // The warning: 9 above and below the clock, 12 at the sides, 10 down to the track.
    const warnPadX = 12;
    const warnPadY = 9;
    const clock = 20;
    const clockGap = 8;
    const warnH = warnPadY + clock + warnPadY;
    const warnR = env.radius('md');
    const warnText = 'Your shift starts at 9:00 AM';
    const smallLine = 12 * 1.2;
    const warnTextX = warnPadX + clock + clockGap;
    const warnTextY = warnPadY + (clock - smallLine) / 2;

    // The track, the thumb in it, and how far the thumb can go.
    const trackY = warnH + 10;
    const trackH = 60;
    const trackR = trackH / 2;
    const midY = trackY + trackH / 2;
    const thumb = 50;
    const inset = (trackH - thumb) / 2;
    const travel = W - trackH;
    /** Sliding is held at 30% of the way: the label is then at half strength, gone by 60%. */
    const progress = sending || done ? 1 : state === 'sliding' ? 0.3 : 0;
    const thumbX = inset + progress * travel;
    const thumbY = trackY + inset;
    const glyph = 22;
    const gx = thumbX + (thumb - glyph) / 2;
    const gy = thumbY + (thumb - glyph) / 2;
    const spin = 20;
    const sx = thumbX + (thumb - spin) / 2;
    const sy = thumbY + (thumb - spin) / 2;

    // The label is centred in the track less the track's height at each side.
    const labelLine = 15 * 1.2;
    const labelText = sending ? 'Clocking in' : 'Slide to clock in';
    const labelW = env.text(labelText, 15, 700);
    const labelX = (W - labelW) / 2;
    const labelY = trackY + (trackH - labelLine) / 2;
    const labelInk = state === 'sliding' ? share('brand-press', 50) : v('brand-press');

    // The receipt under the track.
    const capText = done ? 'Recorded 8:48 AM' : 'Records 8:48 AM';
    const capW = env.text(capText, 12, 600);
    const capX = (W - capW) / 2;
    const capY = trackY + trackH + 9;

    const ring = 2;
    const ringGap = 2;
    const out = ring + ringGap;

    const trackFill = v(done ? 'positive-soft' : 'brand-soft');
    const trackEdge = done ? share('positive-color', 30) : share('brand-primary', 22);
    const thumbFill = v(done ? 'positive-color' : 'brand-primary');
    const glyphInk = v(done ? 'surfaces-paper' : 'brand-ink');

    const wholeTrack: Rect = { x: -8, y: trackY - 8, w: W + 16, h: trackH + 16 };
    /** The thumb with the track's edges round it; going part way, it keeps home in view. */
    const thumbFrame: Rect =
      state === 'sliding'
        ? { x: -16, y: trackY - 12, w: thumbX + thumb + 32, h: trackH + 24 }
        : { x: thumbX - 21, y: trackY - 12, w: thumb + 42, h: trackH + 24 };
    const close: Rect = { x: thumbX - 12, y: trackY - 8, w: thumb + 24, h: trackH + 16 };
    const atEnd = sending || done;

    const glyphPaint: Paint = sending
      ? none
      : { kind: 'icon', d: done ? CHECK : CHEVRON, view: 24, stroke: 2, color: glyphInk };

    return [
      {
        id: 'warning',
        label: 'Warning',
        level: 7,
        side: 'end',
        x: 0,
        y: 0,
        w: W,
        h: warnH,
        r: warnR,
        paint: {
          kind: 'group',
          bits: [
            { x: 0, y: 0, w: W, h: warnH, r: warnR, paint: { kind: 'box', fill: v('warning-soft'), ring: { w: 1, color: share('warning-color', 25) } } },
            { x: warnPadX, y: warnPadY, w: clock, h: clock, r: 0, paint: { kind: 'icon', d: CLOCK, view: 24, stroke: 1.8, color: v('warning-color') } },
            {
              x: warnTextX,
              y: warnTextY,
              w: W - warnPadX - warnTextX,
              h: smallLine,
              r: 0,
              paint: { kind: 'text', text: warnText, size: 12, line: smallLine, weight: 700, color: v('warning-color') },
            },
          ],
        },
        context: ['track'],
        frame: { x: -8, y: -8, w: W + 16, h: trackY + 16 },
        dims: [
          { kind: 'v', id: 'warning.height', label: 'Height', y1: 0, y2: warnH, xa: W - warnR, xb: W - warnR, edge: W, side: 'end' },
          { kind: 'r', id: 'warning.corner', label: 'Corner', token: 'radius.md', x: 0, y: 0, r: warnR },
          { kind: 'h', id: 'warning.pad', label: 'Side padding', token: 's3', x1: 0, x2: warnPadX, ya: warnH / 2, yb: warnPadY + clock, edge: warnH, side: 'below' },
          { kind: 'v', id: 'warning.gap', label: 'Gap to track', y1: warnH, y2: trackY, xa: W - warnR, xb: W - trackR, edge: W, side: 'end' },
        ],
      },
      {
        id: 'track',
        label: 'Track',
        level: 1,
        side: 'start',
        ground: true,
        x: 0,
        y: trackY,
        w: W,
        h: trackH,
        r: trackR,
        anchor: { x: 0, y: midY },
        paint: { kind: 'box', fill: trackFill, ring: { w: 1, color: trackEdge } },
        context: [],
        frame: wholeTrack,
        dims: [
          { kind: 'h', id: 'track.width', label: 'Width', token: 'full', x1: 0, x2: W, ya: midY, yb: midY, edge: trackY, side: 'above' },
          { kind: 'v', id: 'track.height', label: 'Height', y1: trackY, y2: trackY + trackH, xa: W - trackR, xb: W - trackR, edge: W, side: 'end', level: 1 },
          { kind: 'r', id: 'track.corner', label: 'Corner', token: 'radius.pill', x: 0, y: trackY, r: trackR },
          { kind: 'in', id: 'track.border', label: 'Border', x1: W - 1, x2: W, y: midY },
        ],
      },
      {
        id: 'focus-ring',
        label: 'Focus ring',
        level: 2.5,
        side: 'end',
        x: -out,
        y: trackY - out,
        w: W + 2 * out,
        h: trackH + 2 * out,
        r: trackR + out,
        paint: state === 'focused' ? { kind: 'box', ring: { w: ring, color: v('wayfinding-focus') } } : none,
        context: ['track'],
        frame: { x: -12, y: trackY - 12, w: 76, h: trackH + 24 },
        dims: [
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', x: -out, y: trackY - out, r: trackR + out },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', token: 's1 / 2', x1: -out, x2: -ringGap, y: midY - 3 },
          { kind: 'in', id: 'focus-ring.gap', label: 'Gap', token: 's1 / 2', x1: -ringGap, x2: 0, y: midY + 3 },
        ],
      },
      {
        id: 'label',
        label: 'Label',
        level: 3.9,
        side: 'end',
        x: trackH,
        y: trackY,
        w: W - 2 * trackH,
        h: trackH,
        r: 0,
        anchor: { x: labelX + labelW + 3, y: labelY + labelLine / 2 },
        paint: done
          ? none
          : {
              kind: 'group',
              bits: [
                {
                  x: labelX,
                  y: labelY,
                  w: labelW,
                  h: labelLine,
                  r: 0,
                  paint: { kind: 'text', text: labelText, size: 15, line: labelLine, weight: 700, align: 'center', color: labelInk },
                },
              ],
            },
        context: ['track'],
        frame: wholeTrack,
        dims: [
          { kind: 'h', id: 'label.room', label: 'Room', x1: trackH, x2: W - trackH, ya: trackY, yb: trackY, edge: trackY, side: 'above' },
          { kind: 'h', id: 'label.pad', label: 'Side padding', token: 'track height', x1: 0, x2: trackH, ya: midY, yb: trackY + trackH, edge: trackY + trackH, side: 'below' },
          { kind: 'v', id: 'label.line', label: 'Line height', token: '15 / 1.2', y1: labelY, y2: labelY + labelLine, xa: labelX, xb: labelX, edge: labelX, side: 'start' },
        ],
      },
      {
        id: 'thumb',
        label: 'Thumb',
        level: 4.9,
        side: 'start',
        x: thumbX,
        y: thumbY,
        w: thumb,
        h: thumb,
        r: thumb / 2,
        anchor: { x: thumbX, y: midY },
        paint: { kind: 'box', fill: thumbFill },
        context: ['track'],
        frame: thumbFrame,
        dims: [
          { kind: 'h', id: 'thumb.size', label: 'Size', x1: thumbX, x2: thumbX + thumb, ya: midY, yb: midY, edge: trackY, side: 'above' },
          { kind: 'v', id: 'thumb.top', label: 'Top inset', y1: trackY, y2: thumbY, xa: thumbX + thumb / 2, xb: thumbX + thumb / 2, edge: thumbX + thumb, side: 'end' },
          atEnd
            ? { kind: 'h', id: 'thumb.inset', label: 'End inset', x1: thumbX + thumb, x2: W, ya: midY, yb: midY, edge: trackY + trackH, side: 'below' }
            : state === 'sliding'
              ? { kind: 'h', id: 'thumb.inset', label: 'Travel so far', x1: inset, x2: thumbX, ya: midY, yb: midY, edge: trackY + trackH, side: 'below' }
              : { kind: 'h', id: 'thumb.inset', label: 'Start inset', x1: 0, x2: inset, ya: midY, yb: midY, edge: trackY + trackH, side: 'below' },
        ],
      },
      {
        id: 'glyph',
        label: 'Glyph',
        level: 5.8,
        side: 'start',
        x: gx,
        y: gy,
        w: glyph,
        h: glyph,
        r: 0,
        anchor: { x: gx, y: midY },
        paint: glyphPaint,
        context: ['track', 'thumb'],
        frame: close,
        dims: [
          { kind: 'h', id: 'glyph.size', label: 'Size', x1: gx, x2: gx + glyph, ya: gy, yb: gy, edge: trackY, side: 'above' },
          { kind: 'h', id: 'glyph.inset', label: 'Inset', x1: thumbX, x2: gx, ya: midY, yb: gy + glyph, edge: trackY + trackH, side: 'below' },
        ],
      },
      {
        id: 'spinner',
        label: 'Spinner',
        level: 6.4,
        side: 'start',
        x: sx,
        y: sy,
        w: spin,
        h: spin,
        r: spin / 2,
        anchor: { x: sx, y: midY },
        paint: sending ? { kind: 'arc', stroke: 2, color: v('brand-ink') } : none,
        context: ['track', 'thumb'],
        frame: close,
        dims: [
          { kind: 'h', id: 'spinner.size', label: 'Size', token: 's5', x1: sx, x2: sx + spin, ya: sy, yb: sy, edge: trackY, side: 'above' },
          { kind: 'in', id: 'spinner.stroke', label: 'Stroke', x1: sx + spin - 2, x2: sx + spin, y: midY },
          { kind: 'h', id: 'spinner.inset', label: 'Inset', x1: thumbX, x2: sx, ya: midY, yb: sy + spin, edge: trackY + trackH, side: 'below' },
        ],
      },
      {
        id: 'record-caption',
        label: 'Caption',
        level: 0.6,
        side: 'end',
        x: capX,
        y: capY,
        w: capW,
        h: smallLine,
        r: 0,
        anchor: { x: capX + capW + 3, y: capY + smallLine / 2 },
        paint: { kind: 'text', text: capText, size: 12, line: smallLine, weight: 600, align: 'center', tabular: true, color: v('ink-secondary') },
        context: ['track'],
        frame: { x: capX - 28, y: trackY + trackH - 12, w: capW + 56, h: capY + smallLine - (trackY + trackH) + 28 },
        dims: [
          { kind: 'v', id: 'record-caption.gap', label: 'Gap to track', y1: trackY + trackH, y2: capY, xa: capX, xb: capX, edge: capX, side: 'start' },
          { kind: 'h', id: 'record-caption.width', label: 'Width', x1: capX, x2: capX + capW, ya: capY + smallLine, yb: capY + smallLine, edge: capY + smallLine, side: 'below' },
        ],
      },
    ];
  },
};

export default slideConfirm;
