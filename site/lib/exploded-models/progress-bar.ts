import { none, v, type Model, type Piece } from '../exploded-types';

/** The bar at the width its page shows it, standard size, tone brand, with its own words: the label
    at the start and the value text at the end of one row, 6 above the track. A state changes how far it is filled, or swaps the fill
    for the sliding band. */
const progressBar: Model = {
  id: 'progress-bar',
  name: 'Progress bar',
  names: [
    { id: 'value-text', label: 'Value text', side: 'end' },
    { id: 'label', label: 'Label' },
    { id: 'band', label: 'Band', side: 'end' },
    { id: 'fill', label: 'Fill' },
    { id: 'track', label: 'Track' },
  ],
  states: [
    { id: 'half', label: 'Half' },
    { id: 'quarter', label: 'Quarter' },
    { id: 'full', label: 'Full' },
    { id: 'unknown', label: 'Unknown' },
  ],
  gap: 40,
  build(env, state) {
    const W = 280;
    const H = 8;
    const ROW = 20;
    const GAP = 6;
    const Y = ROW + GAP;
    const r = H / 2;
    const unknown = state === 'unknown';
    /** A piece that paints in some states only keeps one place in all of them. */
    const fillW = state === 'quarter' ? W * 0.25 : state === 'full' ? W : W * 0.5;
    const bandW = W * 0.3;
    const bandX = W * 0.35;
    const whole = { x: 0, y: Y, w: W, h: H };
    const withWords = { x: 0, y: 0, w: W, h: Y + H };
    const labelText = 'Vacation';
    /** The words say what the fill shows. */
    const valueText = state === 'quarter' ? '30 of 120 hrs' : state === 'full' ? '120 of 120 hrs' : '60 of 120 hrs';
    const lw = env.text(labelText, 14, 500);
    const vw = env.text(valueText, 14, 400);
    const track: Piece = {
      id: 'track',
      label: 'Track',
      level: 0,
      side: 'start',
      ...whole,
      r,
      paint: { kind: 'box', fill: v('neutral-soft') },
      context: [],
      frame: whole,
      dims: [
        { kind: 'h', id: 'track.width', label: 'Width', x1: 0, x2: W, ya: Y + H, yb: Y + H, edge: Y + H, side: 'below' },
        { kind: 'v', id: 'track.height', label: 'Height', token: 'progressBarTrackHeight', y1: Y, y2: Y + H, xa: W, xb: W, edge: W, side: 'end' },
        { kind: 'r', id: 'track.corner', label: 'Corner', token: 'radius.pill', x: 0, y: Y, r },
      ],
    };
    const fill: Piece = {
      id: 'fill',
      label: 'Fill',
      level: 1.2,
      side: 'start',
      x: 0,
      y: Y,
      w: unknown ? W * 0.5 : fillW,
      h: H,
      r,
      paint: unknown ? none : { kind: 'box', fill: v('brand-primary') },
      context: ['track'],
      frame: whole,
      dims: [
        { kind: 'v', id: 'fill.height', label: 'Height', token: 'progressBarTrackHeight', y1: Y, y2: Y + H, xa: 0, xb: 0, edge: 0, side: 'start' },
        { kind: 'r', id: 'fill.corner', label: 'Corner', token: 'radius.pill', x: 0, y: Y, r },
      ],
    };
    const band: Piece = {
      id: 'band',
      label: 'Band',
      level: 2.4,
      side: 'end',
      x: bandX,
      y: Y,
      w: bandW,
      h: H,
      r,
      paint: unknown ? { kind: 'box', fill: v('brand-primary') } : none,
      context: ['track'],
      frame: whole,
      dims: [
        { kind: 'h', id: 'band.width', label: 'Width', token: '0.3 x track', x1: bandX, x2: bandX + bandW, ya: Y + H, yb: Y + H, edge: Y + H, side: 'below' },
        { kind: 'v', id: 'band.height', label: 'Height', token: 'progressBarTrackHeight', y1: Y, y2: Y + H, xa: bandX + bandW, xb: bandX + bandW, edge: bandX + bandW, side: 'end' },
        { kind: 'r', id: 'band.corner', label: 'Corner', token: 'radius.pill', x: bandX, y: Y, r },
      ],
    };
    const label: Piece = {
      id: 'label',
      label: 'Label',
      level: 3.4,
      side: 'start',
      x: 0,
      y: 0,
      w: lw,
      h: ROW,
      r: 0,
      paint: { kind: 'text', text: labelText, size: 14, line: 20, weight: 500, color: v('ink-primary') },
      context: ['track'],
      frame: withWords,
      dims: [
        { kind: 'v', id: 'label.line', label: 'Line height', token: 'bodySmall 14/20', y1: 0, y2: ROW, xa: 0, xb: 0, edge: 0, side: 'start' },
        { kind: 'v', id: 'label.gap', label: 'Gap to track', token: 'progressBarLabelGap', y1: ROW, y2: Y, xa: lw, xb: lw, edge: W, side: 'end', level: 1 },
      ],
    };
    /** With no value the bar has no value text; the piece keeps its place. */
    const value: Piece = {
      id: 'value-text',
      label: 'Value text',
      level: 3.4,
      side: 'end',
      x: W - vw,
      y: 0,
      w: vw,
      h: ROW,
      r: 0,
      paint: unknown ? none : { kind: 'text', text: valueText, size: 14, line: 20, weight: 400, color: v('ink-secondary'), tabular: true },
      context: ['track'],
      frame: withWords,
      dims: [
        { kind: 'v', id: 'value-text.line', label: 'Line height', token: 'bodySmall 14/20', y1: 0, y2: ROW, xa: W, xb: W, edge: W, side: 'end' },
        { kind: 'h', id: 'value-text.space', label: 'Space after label', token: 's2', x1: lw, x2: W - vw, ya: ROW, yb: ROW, edge: 0, side: 'below', level: 1 },
      ],
    };
    return [track, fill, band, label, value];
  },
};

export default progressBar;
