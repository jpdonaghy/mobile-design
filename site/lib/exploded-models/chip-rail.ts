import { none, v, type Bit, type Model, type Piece } from '../exploded-types';

/** The sparkle glyph, as lines on a 14 grid. */
const SPARK = 'M7 1.5 8.4 5.6 12.5 7 8.4 8.4 7 12.5 5.6 8.4 1.5 7 5.6 5.6Z';

const PROMPTS = ['Why is my pay lower?', 'Set up direct deposit', 'Show last month', 'Download my statement'];

/** The rail as its page shows it: the label "Try asking" over four prompt chips, at the comfortable
    density on a phone's width (360, a sample). The chips are the compact ones, each laid out 44 tall
    with a 32 pill in it (32 in all when they only show), and each wraps onto a line of its own at
    this width. The chip is a component of its own and is drawn whole, one piece for the set. */
const chipRail: Model = {
  id: 'chip-rail',
  name: 'Chip rail',
  names: [
    { id: 'kicker', label: 'Label' },
    { id: 'chips', label: 'Chips', side: 'end' },
    { id: 'outer-padding', label: 'Outer padding' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'no-label', label: 'No label' },
    { id: 'prompt', label: 'Prompts' },
    { id: 'display', label: 'Display only' },
  ],
  gap: 40,
  shade: 0.25,
  build(env, state) {
    const W = 360;
    const side = 20;
    const s2 = 8;
    const hasLabel = state !== 'no-label';
    const prompt = state === 'prompt';
    const display = state === 'display';
    const tap = display ? 32 : 44;
    const H = 32;
    const inset = (tap - H) / 2;
    // Rows of pills are 12 apart: tap areas that touch, or 12 between pills that only show.
    const run = display ? 12 : 0;
    const kickerH = 20;
    const kw = env.text('Try asking', 14, 500);
    const kickerY = s2;
    // The chips stand where the label leaves room for them, or at the top without one.
    const top = hasLabel ? kickerY + kickerH + s2 : s2;
    const inner = W - 2 * side;
    const pad = 12;
    const icon = 14;
    const line = 20;
    const fill = prompt ? v('neutral-soft') : v('surfaces-surface2');
    const ink = prompt ? v('ink-primary') : v('ink-secondary');

    // Lay the chips out as the wrap does: along the line, onto the next when one will not fit.
    const bits: Bit[] = [];
    let x = side;
    let row = 0;
    for (const label of PROMPTS) {
      const tw = env.text(label, 14, 500);
      const cw = pad + icon + s2 + tw + pad;
      if (x > side && x + cw > side + inner) {
        x = side;
        row += 1;
      }
      const y = top + row * (tap + run);
      bits.push({
        x,
        y: y + inset,
        w: cw,
        h: H,
        r: H / 2,
        paint: prompt
          ? { kind: 'box', fill }
          : { kind: 'box', fill, ring: { w: 1, color: v('hairlines-line') } },
      });
      bits.push({ x: x + pad, y: y + inset + (H - icon) / 2, w: icon, h: icon, r: 0, paint: { kind: 'icon', d: SPARK, view: 14, stroke: 1.5, color: ink } });
      bits.push({
        x: x + pad + icon + s2,
        y: y + inset + (H - line) / 2,
        w: tw,
        h: line,
        r: 0,
        paint: { kind: 'text', text: label, size: 14, line, weight: 500, color: ink },
      });
      x += cw + s2;
    }
    const rowCount = row + 1;
    const chipsH = rowCount * tap + (rowCount - 1) * run;
    const total = top + chipsH + s2;
    const fx = side;
    const base = { side: 'start' as const, r: 0 };

    const pieces: Piece[] = [
      {
        ...base,
        id: 'outer-padding',
        label: 'Outer padding',
        level: 0,
        x: 0,
        y: 0,
        w: W,
        h: total,
        paint: none,
        context: [],
        frame: { x: -8, y: -4, w: W + 16, h: total + 8 },
        dims: [
          { kind: 'h', id: 'outer-padding.start', label: 'Side padding', token: 'padScreen', x1: 0, x2: side, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'h', id: 'outer-padding.end', label: 'Side padding end', token: 'padScreen', x1: W - side, x2: W, ya: total, yb: total, edge: total, side: 'below' },
          { kind: 'v', id: 'outer-padding.top', label: 'Top padding', token: 's2', y1: 0, y2: s2, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'outer-padding.bottom', label: 'Bottom padding', token: 's2', y1: total - s2, y2: total, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        ...base,
        id: 'kicker',
        label: 'Label',
        level: 1.8,
        // Always where the label stands, so its name and line do not jump.
        x: side,
        y: kickerY,
        w: kw,
        h: kickerH,
        paint: hasLabel ? { kind: 'text', text: 'Try asking', size: 14, line: kickerH, weight: 500, color: v('ink-secondary') } : none,
        context: ['outer-padding'],
        frame: { x: 0, y: 0, w: kw + side + 40, h: kickerY + kickerH + s2 + 8 },
        dims: [
          { kind: 'v', id: 'kicker.line', label: 'Line height', token: 'kicker 14/20', y1: kickerY, y2: kickerY + kickerH, xa: side, xb: side, edge: side, side: 'start' },
          { kind: 'h', id: 'kicker.inset', label: 'Side padding', token: 'padScreen', x1: 0, x2: side, ya: kickerY + kickerH, yb: kickerY + kickerH, edge: kickerY + kickerH, side: 'below' },
          { kind: 'v', id: 'kicker.gap', label: 'Gap to chips', token: 's2', y1: kickerY + kickerH, y2: kickerY + kickerH + s2, xa: side + kw, xb: side + kw, edge: side + kw, side: 'end' },
        ],
      },
      {
        ...base,
        id: 'chips',
        label: 'Chips',
        side: 'end',
        level: 1,
        x: side,
        y: top,
        w: inner,
        h: chipsH,
        paint: { kind: 'group', bits },
        context: ['outer-padding'],
        frame: { x: 0, y: top - 4, w: W, h: chipsH + 8 },
        dims: [
          { kind: 'h', id: 'chips.width', label: 'Width', x1: side, x2: side + inner, ya: top, yb: top, edge: top, side: 'above' },
          { kind: 'v', id: 'chips.height', label: 'Chip height', token: display ? undefined : 'minimumTapTarget', y1: top + inset, y2: top + inset + H, xa: fx, xb: fx, edge: fx, side: 'start' },
          ...(rowCount > 1
            ? [{ kind: 'v' as const, id: 'chips.run', label: 'Between rows', token: 's3', y1: top + inset + H, y2: top + tap + run + inset, xa: side + inner, xb: side + inner, edge: side + inner, side: 'end' as const }]
            : []),
        ],
      },
    ];
    return pieces;
  },
};

export default chipRail;
