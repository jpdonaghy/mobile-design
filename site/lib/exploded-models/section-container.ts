import { none, v, type Bit, type Dim, type Model, type Piece, type Rect } from '../exploded-types';

/** The plain module surface, at the comfortable density, across a phone's width (360, a
    sample). The states are its two body paddings and the footer: the divider and the footer
    slot exist only with a footer, so they stand where they stand there and are empty in the
    others. The shadow cannot be drawn. The footer is another component; a plain label stands
    in for it. */
const sectionContainer: Model = {
  id: 'section-container',
  name: 'Section container',
  names: [
    { id: 'body', label: 'Body' },
    { id: 'divider', label: 'Divider', side: 'end' },
    { id: 'footer', label: 'Footer', side: 'end' },
    { id: 'surface', label: 'Surface' },
  ],
  states: [
    { id: 'content', label: 'Content' },
    { id: 'rows', label: 'Rows' },
    { id: 'footer', label: 'With footer' },
  ],
  gap: 40,
  build(env, state) {
    const rows = state === 'rows';
    const withFooter = state === 'footer';
    const W = 360;
    const pad = 20;
    const s1 = 4;
    const s2 = 8;
    const ruleGap = 6;
    const footerH = 48;
    const rLg = env.radius('lg');

    // Down: the body's padding, its lines, then (with a footer) 6, the rule, 8, the slot, 4.
    const line = 20;
    const rowH = 44;
    const topPad = rows ? s1 : pad;
    const bodyH = withFooter ? topPad + 2 * line : rows ? s1 + 3 * rowH + s1 : pad + 2 * line + pad;
    const ruleYFooter = topPad + 2 * line + ruleGap;
    const footerY = ruleYFooter + 1 + s2;
    const H = withFooter ? footerY + footerH + s1 : bodyH;

    const t1 = 'Spending this month';
    const t2 = 'Groceries, rent and travel in one place.';
    const t1W = env.text(t1, 14, 500);
    const t2W = env.text(t2, 14, 400);
    const bodyBits: Bit[] = rows
      ? ['Groceries', 'Rent', 'Travel'].map((t, i) => ({
          x: pad,
          y: s1 + i * rowH + (rowH - line) / 2,
          w: env.text(t, 14, 400),
          h: line,
          r: 0,
          paint: { kind: 'text', text: t, size: 14, line, weight: 400, color: v('ink-primary') },
        }))
      : [
          { x: pad, y: topPad, w: t1W, h: line, r: 0, paint: { kind: 'text', text: t1, size: 14, line, weight: 500, color: v('ink-primary') } },
          { x: pad, y: topPad + line, w: t2W, h: line, r: 0, paint: { kind: 'text', text: t2, size: 14, line, weight: 400, color: v('ink-secondary') } },
        ];

    const footerText = 'Download statement';
    const footerTextW = env.text(footerText, 16, 500);
    const footerBits: Bit[] = [
      { x: pad, y: footerY, w: W - 2 * pad, h: footerH, r: 0, paint: none },
      { x: pad, y: footerY + (footerH - 24) / 2, w: footerTextW, h: 24, r: 0, paint: { kind: 'text', text: footerText, size: 16, line: 24, weight: 500, color: v('wayfinding-link') } },
    ];

    const whole: Rect = { x: -12, y: -12, w: W + 24, h: H + 24 };
    const ring = { w: 1, color: v('hairlines-line') };

    const bodyDims: Dim[] = [
      { kind: 'h', id: 'body.start', label: 'Side padding', token: 'padCard', x1: 0, x2: pad, ya: topPad, yb: topPad, edge: 0, side: 'above' },
      { kind: 'v', id: 'body.top', label: 'Top padding', token: rows ? 's1' : 'padCard', y1: 0, y2: topPad, xa: pad, xb: pad, edge: pad, side: 'start' },
      { kind: 'v', id: 'body.height', label: 'Height', y1: 0, y2: bodyH, xa: W, xb: W, edge: W, side: 'end' },
    ];
    if (!withFooter && !rows) {
      bodyDims.push({ kind: 'v', id: 'body.bottom', label: 'Bottom padding', token: 'padCard', y1: bodyH - pad, y2: bodyH, xa: pad, xb: pad, edge: pad, side: 'start', level: 1 });
    }

    const pieces: Piece[] = [
      {
        id: 'surface',
        label: 'Surface',
        side: 'start',
        level: 0,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: rLg,
        ground: true,
        paint: { kind: 'box', fill: v('surfaces-surface'), ring },
        context: [],
        frame: whole,
        dims: [
          { kind: 'h', id: 'surface.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'surface.height', label: 'Height', y1: 0, y2: H, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'r', id: 'surface.corner', label: 'Corner', token: 'radius.lg', x: 0, y: 0, r: rLg },
        ],
      },
      {
        id: 'body',
        label: 'Body',
        side: 'start',
        level: 3,
        x: 0,
        y: 0,
        w: W,
        h: bodyH,
        r: 0,
        paint: { kind: 'group', bits: bodyBits },
        context: ['surface'],
        frame: whole,
        dims: bodyDims,
      },
      {
        id: 'divider',
        label: 'Divider',
        side: 'end',
        level: 2.2,
        x: pad,
        y: ruleYFooter,
        w: W - 2 * pad,
        h: 1,
        r: 0,
        paint: withFooter ? { kind: 'box', fill: v('hairlines-line') } : none,
        context: ['surface'],
        frame: { x: -12, y: ruleYFooter - 22, w: 84, h: 44 },
        dims: [
          { kind: 'v', id: 'divider.gap', label: 'Body to rule', token: 'sectionFooterBeforeRule', y1: ruleYFooter - ruleGap, y2: ruleYFooter, xa: pad + 4, xb: pad + 4, edge: pad + 4, side: 'end' },
          { kind: 'h', id: 'divider.inset', label: 'Side inset', token: 'padCard', x1: 0, x2: pad, ya: ruleYFooter, yb: ruleYFooter, edge: ruleYFooter, side: 'above' },
          { kind: 'v', id: 'divider.thick', label: 'Line', y1: ruleYFooter, y2: ruleYFooter + 1, xa: pad, xb: pad, edge: pad, side: 'start' },
        ],
      },
      {
        id: 'footer',
        label: 'Footer',
        side: 'end',
        level: 1.4,
        x: pad,
        y: footerY,
        w: W - 2 * pad,
        h: footerH,
        r: 0,
        paint: withFooter ? { kind: 'group', bits: footerBits } : none,
        context: ['surface'],
        frame: { x: -12, y: footerY - 24, w: W + 24, h: footerH + s1 + 24 + 20 },
        dims: [
          { kind: 'v', id: 'footer.gap', label: 'Rule to footer', token: 's2', y1: ruleYFooter + 1, y2: footerY, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
          { kind: 'v', id: 'footer.height', label: 'Height', y1: footerY, y2: footerY + footerH, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'h', id: 'footer.pad', label: 'Side padding', token: 'padCard', x1: W - pad, x2: W, ya: footerY + footerH, yb: footerY + footerH, edge: footerY + footerH, side: 'below' },
          { kind: 'v', id: 'footer.bottom', label: 'Bottom padding', token: 's1', y1: footerY + footerH, y2: footerY + footerH + s1, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end', level: 1 },
        ],
      },
    ];
    return pieces;
  },
};

export default sectionContainer;
