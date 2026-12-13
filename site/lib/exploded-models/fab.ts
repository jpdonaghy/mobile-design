import { none, v, type Dim, type Model, type Piece, type Rect } from '../exploded-types';

/** The plus, as lines on a 24 grid. */
const PLUS = 'M12 5v14M5 12h14';

const fab: Model = {
  id: 'fab',
  name: 'Floating button',
  names: [
    { id: 'detail', label: 'Detail', side: 'end' },
    { id: 'label', label: 'Label' },
    { id: 'leading', label: 'Leading' },
    { id: 'icon', label: 'Icon', side: 'end' },
    { id: 'face', label: 'Face', side: 'end' },
    { id: 'surface', label: 'Surface', side: 'end' },
    { id: 'hit-area', label: 'Tap area', side: 'end' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'circle', label: 'Circle' },
    { id: 'disabled', label: 'Disabled' },
  ],
  gap: 36,
  build(env, state) {
    const circle = state === 'circle';
    const disabled = state === 'disabled';
    const k = state === 'pressed' ? 0.95 : 1;
    const tok = (t: string) => (k === 1 ? t : undefined);

    const H = 56;
    const glyph = 24;
    const pad = 16;
    const gap = 9;
    const line = 24;
    const hitPad = 2;
    const lw = env.text('Clocked in', 16, 500);
    // Tabular figures are wider than the plain face measures: the live component's width.
    const dw = 58.59;
    // The pill, in full: it is the width the circle's end stays anchored to.
    const WP = pad + glyph + gap + lw + gap + dw + pad;
    const W = circle ? H : WP;
    const x0 = WP - W;

    // The press shrinks everything about the surface's middle.
    const cx = x0 + W / 2;
    const cy = H / 2;
    const T = (r: Rect): Rect => ({ x: cx + (r.x - cx) * k, y: cy + (r.y - cy) * k, w: r.w * k, h: r.h * k });

    const fill = disabled ? v('surfaces-surface2') : v('contrast-fill');
    const ink = disabled ? v('ink-quaternary') : v('contrast-ink');
    const edge = disabled
      ? v('hairlines-line')
      : `color-mix(in srgb, ${v('contrast-ink')} 12%, transparent)`;

    const S = T({ x: x0, y: 0, w: W, h: H });
    const Hit = T({ x: x0 - hitPad, y: -hitPad, w: W + hitPad * 2, h: H + hitPad * 2 });
    const r = S.h / 2;

    // Where the content stands (in the pill; the circle keeps their places as empty outlines). The
    // glyph stands where the circle is, at the end, in the pill too: it has one place in every state.
    const lead = T({ x: pad, y: (H - glyph) / 2, w: glyph, h: glyph });
    const labelR = T({ x: pad + glyph + gap, y: (H - line) / 2, w: lw, h: line });
    const detailR = T({ x: pad + glyph + gap + lw + gap, y: (H - line) / 2, w: dw, h: line });
    const iconR = T({ x: WP - H + (H - glyph) / 2, y: (H - glyph) / 2, w: glyph, h: glyph });

    const around = (a: Rect, m = 4): Rect => ({ x: a.x - m, y: a.y - m, w: a.w + m * 2, h: a.h + m * 2 });
    const text = (t: string) => ({ kind: 'text' as const, text: t, size: 16 * k, line: line * k, weight: 500, color: ink, tabular: true });

    const wDim = (id: string, a: Rect, ya: number, edgeY: number, side: 'above' | 'below' = 'above', level?: number): Dim => ({
      kind: 'h', id: `${id}.width`, label: 'Width', x1: a.x, x2: a.x + a.w, ya, yb: ya, edge: edgeY, side, level,
    });

    const base = { side: 'start' as const, r: 0 };
    const pieces: Piece[] = [
      {
        ...base,
        id: 'hit-area',
        label: 'Tap area',
        level: 0,
        side: 'end',
        ...Hit,
        paint: none,
        context: ['surface'],
        frame: around(Hit, 6),
        dims: [
          ...(circle ? [wDim('hit-area', Hit, Hit.y, Hit.y)] : []),
          { kind: 'v', id: 'hit-area.height', label: 'Height', y1: Hit.y, y2: Hit.y + Hit.h, xa: Hit.x, xb: Hit.x, edge: Hit.x, side: 'start' },
          { kind: 'v', id: 'hit-area.padding', label: 'Padding', token: tok('s1 / 2'), y1: Hit.y, y2: S.y, xa: Hit.x + Hit.w, xb: Hit.x + Hit.w, edge: Hit.x + Hit.w, side: 'end' },
        ],
      },
      {
        ...base,
        id: 'surface',
        label: 'Surface',
        level: 1,
        side: 'end',
        ...S,
        r,
        paint: { kind: 'box', fill, ring: { w: 1, color: edge } },
        context: [],
        frame: around(S, 8),
        dims: [
          ...(circle ? [wDim('surface', S, S.y, S.y)] : []),
          { kind: 'v', id: 'surface.height', label: 'Height', token: tok('s9'), y1: S.y, y2: S.y + S.h, xa: S.x + S.w, xb: S.x + S.w, edge: S.x + S.w, side: 'end' },
          { kind: 'r', id: 'surface.corner', label: 'Corner', token: 'radius.pill', x: S.x, y: S.y, r },
          { kind: 'in', id: 'surface.edge', label: 'Edge', x1: S.x, x2: S.x + k, y: S.y + S.h / 2 },
        ],
      },
      {
        ...base,
        id: 'face',
        label: 'Face',
        level: 2,
        side: 'end',
        ...S,
        paint: none,
        context: ['surface', 'leading', 'label', 'detail'],
        frame: around(S, 8),
        dims: [
          ...(circle
            ? [wDim('face', S, S.y, S.y)]
            : [{ kind: 'h' as const, id: 'face.inset', label: 'Side padding', x1: detailR.x + detailR.w, x2: S.x + S.w, ya: S.y + S.h / 2, yb: S.y + S.h / 2, edge: S.y + S.h, side: 'below' as const }]),
          { kind: 'v', id: 'face.height', label: 'Height', y1: S.y, y2: S.y + S.h, xa: S.x, xb: S.x, edge: S.x, side: 'start' },
        ],
      },
      {
        ...base,
        id: 'leading',
        label: 'Leading',
        level: 3,
        ...lead,
        paint: circle
          ? none
          : { kind: 'group', bits: [{ x: lead.x + lead.w / 4, y: lead.y + lead.h / 4, w: lead.w / 2, h: lead.h / 2, r: lead.w / 4, paint: { kind: 'box', fill: v('contrast-positive') } }] },
        context: ['surface'],
        frame: { x: S.x - 4, y: S.y - 4, w: lead.x - S.x + lead.w + 12, h: S.h + 8 },
        dims: [
          { kind: 'h', id: 'leading.size', label: 'Box', token: tok('s6'), x1: lead.x, x2: lead.x + lead.w, ya: lead.y, yb: lead.y, edge: S.y, side: 'above' },
          { kind: 'h', id: 'leading.inset', label: 'Side padding', x1: S.x, x2: lead.x, ya: lead.y + lead.h, yb: lead.y + lead.h, edge: S.y + S.h, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'icon',
        label: 'Icon',
        level: 3,
        side: 'end',
        ...iconR,
        paint: circle ? { kind: 'icon', d: PLUS, view: 24, stroke: 2 * k, color: ink } : none,
        context: ['surface'],
        frame: around(S, 8),
        dims: [
          { kind: 'h', id: 'icon.size', label: 'Size', token: tok('s6'), x1: iconR.x, x2: iconR.x + iconR.w, ya: iconR.y, yb: iconR.y, edge: S.y, side: 'above' },
          { kind: 'h', id: 'icon.inset', label: 'Side padding', x1: S.x, x2: iconR.x, ya: iconR.y + iconR.h, yb: iconR.y + iconR.h, edge: S.y + S.h, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'label',
        label: 'Label',
        level: 3.5,
        ...labelR,
        paint: circle ? none : text('Clocked in'),
        context: ['surface', 'leading'],
        frame: { x: lead.x - 6, y: S.y - 4, w: labelR.x + labelR.w - lead.x + 12, h: S.h + 8 },
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: tok('label 16/24'), y1: labelR.y, y2: labelR.y + labelR.h, xa: labelR.x, xb: labelR.x, edge: labelR.x - gap * k, side: 'start' },
          { kind: 'h', id: 'label.gap', label: 'Gap before', x1: lead.x + lead.w, x2: labelR.x, ya: labelR.y + labelR.h, yb: labelR.y + labelR.h, edge: S.y + S.h, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'detail',
        label: 'Detail',
        level: 4,
        side: 'end',
        ...detailR,
        paint: circle ? none : text('2:41:08'),
        context: ['surface', 'label'],
        frame: { x: labelR.x - 6, y: S.y - 4, w: S.x + S.w - labelR.x + 14, h: S.h + 8 },
        dims: [
          { kind: 'h', id: 'detail.gap', label: 'Gap before', x1: labelR.x + labelR.w, x2: detailR.x, ya: detailR.y + detailR.h, yb: detailR.y + detailR.h, edge: S.y + S.h, side: 'below' },
          { kind: 'h', id: 'detail.inset', label: 'Side padding', x1: detailR.x + detailR.w, x2: S.x + S.w, ya: detailR.y + detailR.h, yb: detailR.y + detailR.h, edge: S.y + S.h, side: 'below', level: 1 },
        ],
      },
    ];
    return pieces;
  },
};

export default fab;
