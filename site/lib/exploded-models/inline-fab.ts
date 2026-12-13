import { none, v, type Model, type Piece, type Rect } from '../exploded-types';

const inlineFab: Model = {
  id: 'inline-fab',
  name: 'Inline floating button',
  names: [
    { id: 'detail', label: 'Detail', side: 'end' },
    { id: 'label', label: 'Label' },
    { id: 'leading', label: 'Leading' },
    { id: 'face', label: 'Face', side: 'end' },
    { id: 'surface', label: 'Surface', side: 'end' },
    { id: 'hit-area', label: 'Tap area', side: 'end' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'disabled', label: 'Disabled' },
  ],
  gap: 36,
  build(env, state) {
    const disabled = state === 'disabled';
    const k = state === 'pressed' ? 0.95 : 1;
    const tok = (t: string) => (k === 1 ? t : undefined);

    const H = 48;
    const glyph = 20;
    const pad = (H - glyph) / 2;
    const gap = 9;
    const line = 24;
    const lw = env.text('Clocked in', 16, 500);
    // Tabular figures are wider than the plain face measures: the live component's width.
    const dw = 58.59;
    const W = pad + glyph + gap + lw + gap + dw + pad;

    const cx = W / 2;
    const cy = H / 2;
    const T = (r: Rect): Rect => ({ x: cx + (r.x - cx) * k, y: cy + (r.y - cy) * k, w: r.w * k, h: r.h * k });

    const fill = disabled ? v('surfaces-surface2') : v('contrast-fill');
    const ink = disabled ? v('ink-quaternary') : v('contrast-ink');
    const edge = disabled ? v('hairlines-line') : `color-mix(in srgb, ${v('contrast-ink')} 12%, transparent)`;

    const S = T({ x: 0, y: 0, w: W, h: H });
    const r = S.h / 2;
    const lead = T({ x: pad, y: (H - glyph) / 2, w: glyph, h: glyph });
    const labelR = T({ x: pad + glyph + gap, y: (H - line) / 2, w: lw, h: line });
    const detailR = T({ x: pad + glyph + gap + lw + gap, y: (H - line) / 2, w: dw, h: line });

    const around = (a: Rect, m = 4): Rect => ({ x: a.x - m, y: a.y - m, w: a.w + m * 2, h: a.h + m * 2 });
    const text = (t: string) => ({ kind: 'text' as const, text: t, size: 16 * k, line: line * k, weight: 500, color: ink, tabular: true });

    const base = { side: 'start' as const, r: 0 };
    const pieces: Piece[] = [
      {
        ...base,
        id: 'hit-area',
        label: 'Tap area',
        level: 0,
        side: 'end',
        ...S,
        paint: none,
        context: ['surface'],
        frame: around(S, 8),
        dims: [
          { kind: 'v', id: 'hit-area.height', label: 'Height', token: tok('standardTapTarget'), y1: S.y, y2: S.y + S.h, xa: S.x, xb: S.x, edge: S.x, side: 'start' },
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
          { kind: 'v', id: 'surface.height', label: 'Height', token: tok('controlH'), y1: S.y, y2: S.y + S.h, xa: S.x + S.w, xb: S.x + S.w, edge: S.x + S.w, side: 'end' },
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
          { kind: 'h', id: 'face.inset', label: 'Side padding', x1: detailR.x + detailR.w, x2: S.x + S.w, ya: S.y + S.h / 2, yb: S.y + S.h / 2, edge: S.y + S.h, side: 'below' },
          { kind: 'v', id: 'face.height', label: 'Height', y1: S.y, y2: S.y + S.h, xa: S.x, xb: S.x, edge: S.x, side: 'start' },
        ],
      },
      {
        ...base,
        id: 'leading',
        label: 'Leading',
        level: 3,
        ...lead,
        paint: { kind: 'group', bits: [{ x: lead.x + lead.w * 0.3, y: lead.y + lead.h * 0.3, w: lead.w * 0.4, h: lead.h * 0.4, r: lead.w * 0.2, paint: { kind: 'box', fill: v('contrast-positive') } }] },
        context: ['surface'],
        frame: { x: S.x - 4, y: S.y - 4, w: lead.x - S.x + lead.w + 12, h: S.h + 8 },
        dims: [
          { kind: 'h', id: 'leading.size', label: 'Box', token: tok('s5'), x1: lead.x, x2: lead.x + lead.w, ya: lead.y, yb: lead.y, edge: S.y, side: 'above' },
          { kind: 'h', id: 'leading.inset', label: 'Side padding', x1: S.x, x2: lead.x, ya: lead.y + lead.h, yb: lead.y + lead.h, edge: S.y + S.h, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'label',
        label: 'Label',
        level: 3.6,
        ...labelR,
        paint: text('Clocked in'),
        context: ['surface'],
        frame: around(S, 8),
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: tok('label 16/24'), y1: labelR.y, y2: labelR.y + labelR.h, xa: labelR.x, xb: labelR.x, edge: labelR.x, side: 'start' },
          { kind: 'h', id: 'label.gap', label: 'Gap before', x1: lead.x + lead.w, x2: labelR.x, ya: labelR.y + labelR.h, yb: labelR.y + labelR.h, edge: S.y + S.h, side: 'below' },
        ],
      },
      {
        ...base,
        id: 'detail',
        label: 'Detail',
        level: 4.2,
        side: 'end',
        ...detailR,
        paint: text('2:41:08'),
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

export default inlineFab;
