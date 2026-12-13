import { none, v, type Bit, type Model, type Piece, type Rect, type Solo } from '../exploded-types';

const CHECK = 'M2.5 6.5 5 9l4.5-5.5';
const BANG = 'M6 2.6v4.4M6 9.3v.2';

type StepState = 'complete' | 'error' | 'current' | 'upcoming';
interface Step {
  name: string;
  state: StepState;
}
/** The five steps the drawing shows, and which is current. */
const STEPS: [Step, Step, Step, Step, Step] = [
  { name: 'Details', state: 'complete' },
  { name: 'Tax', state: 'error' },
  { name: 'Bank', state: 'current' },
  { name: 'Documents', state: 'upcoming' },
  { name: 'Review', state: 'upcoming' },
];
const CUR = 2;

/** Five steps, the third current and the second needing attention, at the width a page gives it:
    320. A state is a layout. In segments: the position label, the step's name and the track of
    five segments. In the list: a row a step, with its node, the connector to the next, its name
    and its state in words. The numbers are the spec's. */
const stepIndicator: Model = {
  id: 'step-indicator',
  name: 'Step indicator',
  names: [
    { id: 'position-label', label: 'Position label', side: 'end' },
    { id: 'step-name', label: 'Step name' },
    { id: 'segment', label: 'Segment', side: 'end' },
    { id: 'track', label: 'Track' },
    { id: 'status', label: 'Status words', side: 'end' },
    { id: 'name', label: 'Name', side: 'end' },
    { id: 'node', label: 'Node' },
    { id: 'connector', label: 'Connector' },
  ],
  states: [
    { id: 'segments', label: 'Segments' },
    { id: 'list', label: 'List' },
  ],
  gap: 40,
  shade: 0.3,
  build(env, state) {
    const list = state === 'list';
    const W = 320;
    const steps = STEPS;
    const N = steps.length;
    const cur = CUR;
    const [first, second] = steps;
    const current = steps[CUR];
    const edge = v('hairlines-line-strong');
    const brand = v('brand-primary');
    const quiet = v('ink-secondary');
    const surface = v('surfaces-surface');
    const bad = v('negative-color');

    // ---- segments
    const LABEL = 20;
    const NAME = 24;
    const nameY = LABEL + 2;
    const trackY = nameY + NAME + 10;
    const SEG_H = 6;
    const SEG_GAP = 4;
    const segW = (W - SEG_GAP * (N - 1)) / N;
    const segX = (i: number) => i * (segW + SEG_GAP);
    const top: Rect = { x: 0, y: 0, w: W, h: trackY + SEG_H };
    const trackBox: Rect = { x: 0, y: trackY, w: W, h: SEG_H };
    const segmentPaint = (s: StepState): Solo =>
      s === 'complete'
        ? { kind: 'box', fill: v('progress-step-complete') }
        : s === 'current'
          ? { kind: 'box', fill: brand }
          : s === 'error'
            ? { kind: 'box', fill: bad }
            : { kind: 'box', fill: surface, ring: { w: 1, color: edge } };
    const segments: Bit[] = steps.map((s, i) => ({ x: segX(i), y: trackY, w: segW, h: SEG_H, r: SEG_H / 2, paint: segmentPaint(s.state) }));
    const positionText = `Step ${cur + 1} of ${N}`;
    const positionW = env.text(positionText, 14, 500);
    const titleW = env.text(current.name, 20, 500);
    /** The track from its start to the end of the current segment, with room at the start for
        the height's measure: a complete step, one in error and the current one. */
    const nearSegments: Rect = { x: -28, y: trackY - 16, w: segX(cur) + segW + 40, h: SEG_H + 32 };

    // ---- list
    const NODE = 24;
    const GLYPH = 16;
    const DOT = 10;
    const TEXT_X = NODE + 12;
    const DROP = 2;
    const LINE = 24;
    const STATUS = 20;
    const UNDER = 16;
    const LINK_W = 2;
    const words: Record<StepState, string | null> = { complete: 'Complete', error: 'Needs attention', current: 'Current', upcoming: null };
    const rowH = (s: StepState) => (words[s] === null ? DROP + LINE : DROP + LINE + 2 + STATUS);
    /** Each step's top, and where the one after it starts (the list's height, for the last). */
    let fall = 0;
    const rows = steps.map((s, i) => {
      const y = fall;
      const h = rowH(s.state);
      fall = y + h + (i === N - 1 ? 0 : UNDER);
      return { ...s, i, y, h, next: fall };
    });
    const H = fall;
    const whole: Rect = { x: 0, y: 0, w: W, h: H };
    const nodes: Bit[] = rows.flatMap((s): Bit[] => {
      const y = s.y;
      const circle = (paint: Solo): Bit => ({ x: 0, y, w: NODE, h: NODE, r: NODE / 2, paint });
      const glyph = (d: string, color: string): Bit => ({
        x: (NODE - GLYPH) / 2,
        y: y + (NODE - GLYPH) / 2,
        w: GLYPH,
        h: GLYPH,
        r: 0,
        paint: { kind: 'icon', d, view: 12, stroke: 1.8, color },
      });
      if (s.state === 'complete') return [circle({ kind: 'box', fill: brand }), glyph(CHECK, v('brand-ink'))];
      if (s.state === 'error') return [circle({ kind: 'box', fill: bad }), glyph(BANG, surface)];
      if (s.state === 'current') {
        return [
          circle({ kind: 'box', fill: surface, ring: { w: 2, color: brand } }),
          { x: (NODE - DOT) / 2, y: y + (NODE - DOT) / 2, w: DOT, h: DOT, r: DOT / 2, paint: { kind: 'box', fill: brand } },
        ];
      }
      return [
        circle({ kind: 'box', fill: surface, ring: { w: 2, color: edge } }),
        { x: 0, y: y + (NODE - 16) / 2, w: NODE, h: 16, r: 0, paint: { kind: 'text', text: String(s.i + 1), size: 12, line: 16, weight: 500, color: quiet, align: 'center', tabular: true } },
      ];
    });
    /** A connector runs from 2 under its node to 2 above the next. After a complete step it is
        solid and in the brand colour; after the current step or one in error it is dashed, 4 on
        and 4 off; after a step not started it is solid and in the strong line. */
    const linkX = (NODE - LINK_W) / 2;
    const links: Bit[] = rows.slice(0, N - 1).flatMap((s): Bit[] => {
      const y1 = s.y + NODE + 2;
      const y2 = s.next - 2;
      if (s.state === 'current' || s.state === 'error') {
        const dashes: Bit[] = [];
        for (let y = y1; y < y2; y += 8) dashes.push({ x: linkX, y, w: LINK_W, h: Math.min(4, y2 - y), r: 0, paint: { kind: 'box', fill: edge } });
        return dashes;
      }
      return [{ x: linkX, y: y1, w: LINK_W, h: y2 - y1, r: LINK_W / 2, paint: { kind: 'box', fill: s.state === 'complete' ? brand : edge } }];
    });
    const names: Bit[] = rows.map((s) => ({
      x: TEXT_X,
      y: s.y + DROP,
      w: env.text(s.name, 16, 500),
      h: LINE,
      r: 0,
      paint: { kind: 'text', text: s.name, size: 16, line: LINE, weight: 500, color: s.state === 'upcoming' ? quiet : v('ink-primary') },
    }));
    const statuses: Bit[] = rows.flatMap((s): Bit[] => {
      const text = words[s.state];
      if (text === null) return [];
      return [
        {
          x: TEXT_X,
          y: s.y + DROP + LINE + 2,
          w: env.text(text, 14, 400),
          h: STATUS,
          r: 0,
          paint: { kind: 'text', text, size: 14, line: STATUS, weight: 400, color: s.state === 'error' ? bad : quiet },
        },
      ];
    });
    /** The first two rows, where a node, its connector and both lines of words stand together. */
    const firstH = rowH(first.state);
    const secondY = firstH + UNDER;
    const firstRows: Rect = { x: -8, y: -8, w: 200, h: secondY + rowH(second.state) + 16 };
    const nameW0 = env.text(first.name, 16, 500);
    const statusW0 = env.text(words[first.state] ?? '', 14, 400);
    const link0 = { y1: NODE + 2, y2: secondY - 2 };

    const pieces: Piece[] = [
      {
        id: 'connector',
        label: 'Connector',
        level: 0,
        side: 'start',
        ...whole,
        r: 0,
        anchor: { x: linkX, y: (link0.y1 + link0.y2) / 2 },
        paint: { kind: 'group', each: true, bits: links },
        absent: !list,
        context: ['node'],
        frame: firstRows,
        dims: [
          { kind: 'in', id: 'connector.width', label: 'Width', token: 's1 / 2', x1: linkX, x2: linkX + LINK_W, y: (link0.y1 + link0.y2) / 2 },
          { kind: 'v', id: 'connector.start', label: 'Under the node', token: 's1 / 2', y1: NODE, y2: link0.y1, xa: NODE, xb: linkX + LINK_W, edge: NODE, side: 'end' },
        ],
      },
      {
        id: 'node',
        label: 'Node',
        level: 1,
        side: 'start',
        ...whole,
        r: 0,
        anchor: { x: 0, y: NODE / 2 },
        paint: { kind: 'group', each: true, bits: nodes },
        absent: !list,
        context: ['connector'],
        frame: firstRows,
        dims: [
          { kind: 'h', id: 'node.width', label: 'Width', token: 's6', x1: 0, x2: NODE, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'node.height', label: 'Height', token: 's6', y1: 0, y2: NODE, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'node.glyph', label: 'Glyph', token: 's4', x1: (NODE - GLYPH) / 2, x2: (NODE + GLYPH) / 2, ya: (NODE - GLYPH) / 2, yb: (NODE - GLYPH) / 2, edge: 0, side: 'above', level: 1 },
        ],
      },
      {
        id: 'name',
        label: 'Name',
        level: 2,
        side: 'end',
        ...whole,
        r: 0,
        anchor: { x: TEXT_X + nameW0, y: DROP + LINE / 2 },
        paint: { kind: 'group', each: true, bits: names },
        absent: !list,
        context: ['node', 'connector'],
        frame: firstRows,
        dims: [
          { kind: 'h', id: 'name.gap', label: 'From the node', token: 's3', x1: NODE, x2: TEXT_X, ya: NODE / 2, yb: DROP, edge: 0, side: 'above' },
          { kind: 'v', id: 'name.line', label: 'Line height', token: 'label 16/24', y1: DROP, y2: DROP + LINE, xa: TEXT_X + nameW0, xb: TEXT_X + nameW0, edge: TEXT_X + nameW0, side: 'end' },
        ],
      },
      {
        id: 'status',
        label: 'Status words',
        level: 3,
        side: 'end',
        ...whole,
        r: 0,
        anchor: { x: TEXT_X + statusW0, y: DROP + LINE + 2 + STATUS / 2 },
        paint: { kind: 'group', each: true, bits: statuses },
        absent: !list,
        context: ['node', 'connector', 'name'],
        frame: firstRows,
        dims: [
          { kind: 'v', id: 'status.line', label: 'Line height', token: 'bodySmall 14/20', y1: DROP + LINE + 2, y2: DROP + LINE + 2 + STATUS, xa: TEXT_X + statusW0, xb: TEXT_X + statusW0, edge: TEXT_X + statusW0, side: 'end' },
          { kind: 'v', id: 'status.under', label: 'To the next step', token: 's4', y1: firstH, y2: secondY, xa: TEXT_X, xb: TEXT_X, edge: TEXT_X + statusW0, side: 'end', level: 1 },
        ],
      },
      {
        id: 'track',
        label: 'Track',
        level: 0,
        side: 'start',
        ...trackBox,
        r: SEG_H / 2,
        paint: none,
        absent: list,
        context: ['segment', 'step-name'],
        frame: top,
        dims: [
          { kind: 'h', id: 'track.width', label: 'Width', x1: 0, x2: W, ya: trackY + SEG_H, yb: trackY + SEG_H, edge: trackY + SEG_H, side: 'below' },
          { kind: 'v', id: 'track.gap', label: 'Under the name', token: 's2 + s1 / 2', y1: nameY + NAME, y2: trackY, xa: titleW, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        id: 'segment',
        label: 'Segment',
        level: 1,
        side: 'end',
        ...trackBox,
        r: 0,
        anchor: { x: W, y: trackY + SEG_H / 2 },
        paint: { kind: 'group', each: true, bits: segments },
        absent: list,
        context: [],
        frame: nearSegments,
        dims: [
          { kind: 'v', id: 'segment.height', label: 'Height', token: 's1 + s1 / 2', y1: trackY, y2: trackY + SEG_H, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'segment.gap', label: 'Between', token: 's1', x1: segW, x2: segX(1), ya: trackY + SEG_H, yb: trackY + SEG_H, edge: trackY + SEG_H, side: 'below' },
          { kind: 'r', id: 'segment.corner', label: 'Corner', token: 'half its height', x: segX(cur), y: trackY, r: SEG_H / 2 },
        ],
      },
      {
        id: 'step-name',
        label: 'Step name',
        level: 2,
        side: 'start',
        x: 0,
        y: nameY,
        w: titleW,
        h: NAME,
        r: 0,
        paint: { kind: 'text', text: current.name, size: 20, line: NAME, weight: 500, color: v('ink-primary') },
        absent: list,
        context: ['segment'],
        frame: top,
        dims: [
          { kind: 'v', id: 'step-name.line', label: 'Line height', token: 'title 20/24', y1: nameY, y2: nameY + NAME, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'position-label',
        label: 'Position label',
        level: 3,
        side: 'end',
        x: 0,
        y: 0,
        w: positionW,
        h: LABEL,
        r: 0,
        paint: { kind: 'text', text: positionText, size: 14, line: LABEL, weight: 500, color: quiet },
        absent: list,
        context: ['step-name', 'segment'],
        frame: top,
        dims: [
          { kind: 'v', id: 'position-label.line', label: 'Line height', token: 'kicker 14/20', y1: 0, y2: LABEL, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'position-label.gap', label: 'To the name', token: 's1 / 2', y1: LABEL, y2: nameY, xa: positionW, xb: positionW, edge: positionW, side: 'end' },
        ],
      },
    ];
    return pieces;
  },
};

export default stepIndicator;
