import { v, type Model, type Piece, type Rect, type Solo } from '../exploded-types';

/** The chevron, as a line on a 24 grid. */
const CHEVRON = 'M9.5 6.5 15 12l-5.5 5.5';

/** One fact about a record at a phone's width, comfortable density: a term at the start, a value
    at the end with a small figure after it and a note under it, the arrow of a tappable row, and
    the hairline under all of it. The states are the same row emphasized and in the value's tones. */
const definitionRow: Model = {
  id: 'definition-row',
  name: 'Definition row',
  names: [
    { id: 'chevron', label: 'Arrow', side: 'end' },
    { id: 'trailing', label: 'Figure', side: 'end' },
    { id: 'value', label: 'Value', side: 'end' },
    { id: 'sub', label: 'Note', side: 'end' },
    { id: 'term', label: 'Term' },
    { id: 'hairline', label: 'Hairline' },
  ],
  gap: 40,
  shade: 0.35,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'emphasized', label: 'Emphasized' },
    { id: 'positive', label: 'Positive' },
    { id: 'negative', label: 'Negative' },
  ],
  build(env, state) {
    const emphasized = state === 'emphasized';
    const tone = state === 'positive' ? 'positive-color' : state === 'negative' ? 'negative-color' : 'ink-primary';

    // Across: 20 of padding, the term, 8, the value block, 8, the chevron, 20 of padding. The
    // block is its value, 12, then the figure; the note under it stands at the end.
    const W = 360;
    const gutter = 20;
    const chevron = 26;
    const chevX = W - gutter - chevron;
    const blockEnd = chevX - 8;
    const valueText = state === 'negative' ? '\u2212$28,399.80' : '$28,399.80';
    const trailText = '+2.5';
    const subText = 'through Jul 31';
    const valueW = env.text(valueText, 16, 500);
    const trailW = env.text(trailText, 12, 400);
    const subW = env.text(subText, 14, 400);
    const rowW = valueW + 12 + trailW;
    const blockW = Math.max(rowW, subW);
    const blockX = blockEnd - blockW;
    const valueX = blockX + (blockW - rowW);
    const trailX = valueX + valueW + 12;
    const subX = blockEnd - subW;
    const termX = gutter;
    const termW = blockX - 8 - termX;

    // Down: 12, the value line, 1, the note line, 12. The rest is centred on the block.
    const pad = 12;
    const valueY = pad;
    const subY = valueY + 24 + 1;
    const H = subY + 20 + pad;
    const mid = H / 2;
    const termY = mid - 12;
    const trailY = valueY + 4;
    const chevY = mid - chevron / 2;

    const text = (value: string, size: number, line: number, weight: number, color: string, tabular?: boolean): Solo => ({
      kind: 'text',
      text: value,
      size,
      line,
      weight,
      color: v(color),
      ...(tabular ? { tabular } : {}),
    });

    // The pieces share no ground in plan, so each stands at its own height: the term at the
    // start, the note, the value, its figure and the arrow, each a little higher than the one
    // before, so the names at the end stand in the order their pieces do.
    const at = { hairline: 0, term: 1.2, sub: 1.9, value: 2.6, trailing: 3.3, chevron: 4 };

    const block: Rect = { x: blockX - 26, y: -8, w: blockEnd - blockX + 52, h: H + 16 };
    const pieces: Piece[] = [
      {
        id: 'hairline',
        label: 'Hairline',
        side: 'start',
        level: at.hairline,
        x: 0,
        y: H - 1,
        w: W,
        h: 1,
        r: 0,
        paint: { kind: 'box', fill: v('hairlines-line') },
        context: ['term', 'chevron'],
        frame: { x: -8, y: H - 26, w: W + 16, h: 34 },
        dims: [
          { kind: 'h', id: 'hairline.width', label: 'Width', x1: 0, x2: W, ya: H, yb: H, edge: H, side: 'below' },
          { kind: 'v', id: 'hairline.height', label: 'Hairline', y1: H - 1, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'term',
        label: 'Term',
        side: 'start',
        level: at.term,
        x: termX,
        y: termY,
        w: termW,
        h: 24,
        r: 0,
        paint: emphasized ? text('Net year to date', 16, 24, 500, 'ink-primary') : text('Net year to date', 16, 24, 400, 'ink-secondary'),
        context: ['hairline', 'value', 'trailing', 'sub'],
        frame: { x: -12, y: -8, w: blockEnd + 12 + 14, h: H + 16 },
        dims: [
          { kind: 'h', id: 'term.pad', label: 'Side padding', token: 'padScreen', x1: 0, x2: termX, ya: termY + 24, yb: termY + 24, edge: termY + 24, side: 'below' },
          { kind: 'v', id: 'term.line', label: 'Line height', token: emphasized ? 'emphasis 16/24' : 'pairLabel 16/24', y1: termY, y2: termY + 24, xa: termX, xb: termX, edge: termX, side: 'start' },
          { kind: 'h', id: 'term.gap', label: 'Gap', token: 's2', x1: termX + termW, x2: blockX, ya: termY + 24, yb: termY + 24, edge: termY + 24, side: 'below', level: 1 },
        ],
      },
      {
        id: 'value',
        label: 'Value',
        side: 'end',
        level: at.value,
        x: valueX,
        y: valueY,
        w: valueW,
        h: 24,
        r: 0,
        paint: text(valueText, 16, 24, 500, tone, true),
        context: ['trailing', 'sub'],
        frame: block,
        dims: [
          { kind: 'v', id: 'value.line', label: 'Line height', token: 'label 16/24', y1: valueY, y2: valueY + 24, xa: valueX, xb: valueX, edge: valueX, side: 'start' },
          { kind: 'v', id: 'value.top', label: 'Top padding', token: 's3', y1: 0, y2: valueY, xa: valueX + valueW, xb: valueX + valueW, edge: valueX + valueW + 8, side: 'end' },
        ],
      },
      {
        id: 'trailing',
        label: 'Figure',
        side: 'end',
        level: at.trailing,
        x: trailX,
        y: trailY,
        w: trailW,
        h: 16,
        r: 0,
        paint: text(trailText, 12, 16, 400, 'ink-primary', true),
        context: ['value'],
        frame: { x: valueX - 14, y: -8, w: valueW + 12 + trailW + 14 + 30, h: 40 },
        dims: [
          { kind: 'h', id: 'trailing.gap', label: 'Gap', token: 's3', x1: valueX + valueW, x2: trailX, ya: trailY + 16, yb: trailY + 16, edge: valueY + 24, side: 'below' },
          { kind: 'v', id: 'trailing.line', label: 'Line height', token: 'metadata 12/16', y1: trailY, y2: trailY + 16, xa: trailX + trailW, xb: trailX + trailW, edge: trailX + trailW, side: 'end' },
        ],
      },
      {
        id: 'sub',
        label: 'Note',
        side: 'end',
        level: at.sub,
        x: subX,
        y: subY,
        w: subW,
        h: 20,
        r: 0,
        paint: text(subText, 14, 20, 400, 'ink-secondary'),
        context: ['value'],
        frame: { x: blockX - 26, y: valueY - 8, w: blockEnd - blockX + 52, h: H - valueY + 8 + 14 },
        dims: [
          { kind: 'v', id: 'sub.line', label: 'Line height', token: 'bodySmall 14/20', y1: subY, y2: subY + 20, xa: subX, xb: subX, edge: subX, side: 'start' },
          { kind: 'v', id: 'sub.gap', label: 'Gap', token: 's1/4', y1: valueY + 24, y2: subY, xa: blockEnd, xb: blockEnd, edge: blockEnd, side: 'end' },
          { kind: 'v', id: 'sub.bottom', label: 'Bottom padding', token: 's3', y1: subY + 20, y2: H, xa: blockEnd, xb: blockEnd, edge: blockEnd + 8, side: 'end', level: 1 },
        ],
      },
      {
        id: 'chevron',
        label: 'Arrow',
        side: 'end',
        level: at.chevron,
        x: chevX,
        y: chevY,
        w: chevron,
        h: chevron,
        r: 0,
        anchor: { x: chevX + (15 / 24) * chevron, y: mid },
        paint: { kind: 'icon', d: CHEVRON, view: 24, stroke: 2, color: v('ink-quaternary') },
        context: ['hairline', 'trailing'],
        frame: { x: trailX - 14, y: chevY - 26, w: chevX + chevron + gutter + 14 - trailX + 14, h: chevron + 52 },
        dims: [
          { kind: 'h', id: 'chevron.size', label: 'Size', token: 'chevron 26', x1: chevX, x2: chevX + chevron, ya: chevY, yb: chevY, edge: chevY, side: 'above' },
          { kind: 'h', id: 'chevron.gap', label: 'Gap', token: 's2', x1: blockEnd, x2: chevX, ya: chevY + chevron, yb: chevY + chevron, edge: chevY + chevron, side: 'below' },
          { kind: 'h', id: 'chevron.pad', label: 'Side padding', token: 'padScreen', x1: chevX + chevron, x2: W, ya: chevY + chevron, yb: chevY + chevron, edge: chevY + chevron, side: 'below', level: 1 },
        ],
      },
    ];
    return pieces;
  },
};

export default definitionRow;
