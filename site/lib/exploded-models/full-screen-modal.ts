import { none, v, type Bit, type Dim, type Model, type Piece, type Rect } from '../exploded-types';

/** The glyphs, as lines on a 24 grid: the cross on Close, the note's info mark and a row's arrow. */
const CROSS = 'M6 6l12 12M18 6 6 18';
const INFO = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18ZM12 11v5.5M12 7.8v.2';
const CHEVRON = 'M9.5 6.5 15 12l-5.5 5.5';

/** A share of a token. */
const share = (name: string, pct: number) => `color-mix(in srgb, ${v(name)} ${pct}%, transparent)`;

/** The page as the "with status" variant shows it: "Direct deposit", its subtitle and a worded
    status, a note and three facts in the body, and the main action pinned in the footer. On the
    specimen's page, 360 by 640, at the comfortable density, with no safe area. The states are
    Close with focus (where focus starts) and busy (Close unavailable, the action sending). */
const fullScreenModal: Model = {
  id: 'full-screen-modal',
  name: 'Full screen modal',
  names: [
    { id: 'title', label: 'Title' },
    { id: 'close', label: 'Close', side: 'end' },
    { id: 'status-badge', label: 'Status', side: 'end' },
    { id: 'subtitle', label: 'Subtitle' },
    { id: 'header', label: 'Header', side: 'end' },
    { id: 'body', label: 'Body', side: 'end' },
    { id: 'footer', label: 'Footer', side: 'end' },
    { id: 'page', label: 'Page' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'focused', label: 'Focused' },
    { id: 'busy', label: 'Busy' },
  ],
  gap: 40,
  build(env, state) {
    const focused = state === 'focused';
    const busy = state === 'busy';

    const W = 360;
    const H = 640;
    const pad = 20;
    const s3 = 12;
    const md = env.radius('md');

    const text = (x: number, y: number, value: string, size: number, line: number, weight: number, color: string, extra: Partial<{ track: number; align: 'center'; w: number }> = {}): Bit => ({
      x,
      y,
      w: extra.w ?? env.text(value, size, weight, extra.track),
      h: line,
      r: 0,
      paint: {
        kind: 'text',
        text: value,
        size,
        line,
        weight,
        color,
        ...(extra.track !== undefined ? { track: extra.track } : {}),
        ...(extra.align ? { align: extra.align } : {}),
      },
    });

    // The header: 12 over and under its row, and a 1 line on its bottom edge, edge to edge, inside
    // its height. With a subtitle or status the row is the title's 28,
    // 4, and the supporting line's 24, and Close is lifted so its circle's top meets the title's.
    const rowY = s3;
    const rowH = 28 + 4 + 24;
    const headH = s3 + rowH + s3;
    const headLine: Bit = { x: 0, y: headH - 1, w: W, h: 1, r: 0, paint: { kind: 'box', fill: v('hairlines-line') } };
    const title = 'Direct deposit';
    const titleW = env.text(title, 24, 700, -0.24);
    const titleY = rowY;
    const subtitle = 'Two accounts';
    const subW = env.text(subtitle, 16, 400);
    const subY = rowY + 28 + 4;
    const subEnd = pad + subW;

    // The status: a small soft pill, 8 after the subtitle and centred on its line: 8 in, the
    // dot's 6, 5, the label, 8 out; 18 high.
    const badgeX = subEnd + 8;
    const badgeH = 18;
    const badgeY = subY + (24 - badgeH) / 2;
    const badgeLabel = 'Pending';
    const badgeLabelW = env.text(badgeLabel, 12, 500);
    const badgeW = 8 + 6 + 5 + badgeLabelW + 8;
    const badgeEnd = badgeX + badgeW;

    // Close: a 44 circle in its 48 tap area at the end, 20 in from the edge.
    const tapX = W - pad - 48;
    const tapY = rowY - (48 - 36) / 2;
    const circleX = tapX + 2;
    const circleY = tapY + 2;

    // The body: from under the header to the footer, 20 under the header's line. A note with 12
    // under it and 20 at the sides, then three full-bleed facts of 56, each with its hairline over its foot.
    const footY = H - 88;
    const bodyY = headH;
    const bodyH = footY - bodyY;
    const bodyTop = 20;
    const alertY = bodyY + bodyTop;
    const rowsY = alertY + 18 + s3;
    const facts: Array<[string, string]> = [
      ['Main account', 'Ending 4821'],
      ['Savings', 'Ending 0367'],
      ['Split', '80% and 20%'],
    ];
    const chevX = W - pad - 26;
    const bodyBits: Bit[] = [
      { x: pad, y: alertY, w: 18, h: 18, r: 0, paint: { kind: 'icon', d: INFO, view: 24, stroke: 1.8, color: v('info-color') } },
      text(pad + 18 + 8, alertY + 1, 'Changes take one pay period to apply.', 12, 16, 400, v('info-color')),
      ...facts.flatMap(([term, value], i): Bit[] => {
        const y = rowsY + i * 56;
        const valueW = env.text(value, 16, 500);
        return [
          text(pad, y + 16, term, 16, 24, 400, v('ink-secondary')),
          text(chevX - 8 - valueW, y + 16, value, 16, 24, 500, v('ink-primary'), { w: valueW }),
          { x: chevX, y: y + 15, w: 26, h: 26, r: 0, paint: { kind: 'icon', d: CHEVRON, view: 24, stroke: 2, color: v('ink-quaternary') } },
          { x: 0, y: y + 55, w: W, h: 1, r: 0, paint: { kind: 'box', fill: v('hairlines-line') } },
        ];
      }),
    ];
    const rowsEnd = rowsY + facts.length * 56;

    // The footer: a page footer drawn whole. Its surface and top border, and the action filling
    // the width 12 down, 28 above the bottom edge. Busy, the action keeps its place and shows a spinner instead of words.
    const btn: Rect = { x: pad, y: footY + 12, w: W - 2 * pad, h: 48 };
    const footBits: Bit[] = [
      { x: 0, y: footY, w: W, h: 88, r: 0, paint: { kind: 'box', fill: v('surfaces-paper') } },
      { x: 0, y: footY, w: W, h: 1, r: 0, paint: { kind: 'box', fill: v('hairlines-line') } },
      { ...btn, r: md, paint: { kind: 'box', fill: busy ? share('brand-primary', 60) : v('brand-primary') } },
      busy
        ? { x: btn.x + (btn.w - 18) / 2, y: btn.y + 15, w: 18, h: 18, r: 9, paint: { kind: 'arc', stroke: 2, color: share('brand-ink', 45) } }
        : text(btn.x, btn.y + 12, 'Save changes', 16, 24, 500, v('brand-ink'), { align: 'center', w: btn.w }),
    ];

    // Close: its tap area, the circle on its quiet fill and the cross (quiet while busy); with focus,
    // the ring 2 outside it.
    const closeBits: Bit[] = [
      { x: tapX, y: tapY, w: 48, h: 48, r: 0, paint: none },
      {
        x: circleX,
        y: circleY,
        w: 44,
        h: 44,
        r: 22,
        paint: { kind: 'box', fill: v('surfaces-surface2') },
      },
      { x: circleX + 12, y: circleY + 12, w: 20, h: 20, r: 0, paint: { kind: 'icon', d: CROSS, view: 24, stroke: 2, color: v(busy ? 'ink-quaternary' : 'ink-primary') } },
      ...(focused ? [{ x: circleX - 4, y: circleY - 4, w: 52, h: 52, r: 26, paint: { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } } } as Bit] : []),
    ];

    // How far forward each piece stands. The page lies on the floor. The body stands low, so its
    // top stays on the page; the footer stands in front of it, as the spec has it, over the
    // body's empty foot; the header stands clear above the page. In the header, the subtitle and
    // the status side by side stand inside its outline, and the title and Close side by side
    // stand clear above it.
    const at = { page: 0, footer: 1.2, body: 0.8, header: 1.8, subtitle: 2.2, badge: 2.2, close: 2.8, title: 2.8 };

    /** A band across the whole page, with a little air: what the plate shows of a full-width piece. */
    const band = (y: number, h: number): Rect => ({ x: -10, y: y - 14, w: W + 20, h: h + 28 });

    const headDims: Dim[] = [
      { kind: 'v', id: 'header.top', label: 'Top padding', token: 's3', y1: 0, y2: rowY, xa: 0, xb: pad, edge: 0, side: 'start' },
      { kind: 'v', id: 'header.bottom', label: 'Bottom padding', token: 's6 + s1', y1: rowY + rowH, y2: headH, xa: pad, xb: 0, edge: 0, side: 'start' },
      { kind: 'v', id: 'header.height', label: 'Height', y1: 0, y2: headH, xa: W, xb: W, edge: W, side: 'end' },
      { kind: 'v', id: 'header.line', label: 'Line', token: 'hairlines.line', y1: headH - 1, y2: headH, xa: W, xb: W, edge: W, side: 'end', level: 1 },
    ];

    const closeDims: Dim[] = [
      { kind: 'h', id: 'close.circle', label: 'Circle', x1: circleX, x2: circleX + 44, ya: circleY, yb: circleY, edge: tapY, side: 'above' },
      ...(focused
        ? [
            { kind: 'in' as const, id: 'close.ring', label: 'Focus ring', token: 's1 / 2', x1: circleX - 4, x2: circleX - 2, y: circleY + 12 },
            { kind: 'in' as const, id: 'close.ring-gap', label: 'Ring gap', token: 's1 / 2', x1: circleX - 2, x2: circleX, y: circleY + 24 },
          ]
        : [{ kind: 'v' as const, id: 'close.target', label: 'Tap target', token: 'standardTapTarget', y1: tapY, y2: tapY + 48, xa: tapX, xb: tapX, edge: tapX, side: 'start' as const }]),
      { kind: 'h', id: 'close.side', label: 'Side padding', token: 'padScreen', x1: tapX + 48, x2: W, ya: tapY + 48, yb: tapY + 48, edge: tapY + 48, side: 'below' },
    ];

    const pieces: Piece[] = [
      {
        id: 'page',
        label: 'Page',
        side: 'start',
        level: at.page,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: 0,
        anchor: { x: 0, y: H - 40 },
        ground: true,
        paint: { kind: 'box', fill: v('surfaces-paper') },
        context: [],
        // Its top: the whole page is taller than the plate. Its height is the screen's, and the
        // 640 drawn here is the specimen's sample, so it is given no figure.
        frame: { x: -10, y: -10, w: W + 20, h: 300 },
        dims: [
          { kind: 'h', id: 'page.width', label: 'Width', token: 'full', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
        ],
      },
      {
        id: 'header',
        label: 'Header',
        side: 'end',
        level: at.header,
        x: 0,
        y: 0,
        w: W,
        h: headH,
        r: 0,
        anchor: { x: W, y: headH - 12 },
        paint: { kind: 'group', bits: [headLine] },
        context: ['page', 'title', 'subtitle', 'status-badge', 'close'],
        frame: band(0, headH),
        dims: headDims,
      },
      {
        id: 'title',
        label: 'Title',
        side: 'start',
        level: at.title,
        x: pad,
        y: titleY,
        w: titleW,
        h: 28,
        r: 0,
        anchor: { x: pad, y: titleY + 14 },
        paint: { kind: 'text', text: title, size: 24, line: 28, weight: 700, color: v('ink-primary'), track: -0.24 },
        context: ['header'],
        frame: { x: -8, y: -14, w: 236, h: headH + 28 },
        dims: [
          { kind: 'h', id: 'title.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: titleY, yb: titleY, edge: 0, side: 'above' },
          { kind: 'v', id: 'title.line', label: 'Line height', token: 'sheetTitle 24/28', y1: titleY, y2: titleY + 28, xa: pad + titleW, xb: pad + titleW, edge: pad + titleW, side: 'end' },
        ],
      },
      {
        id: 'subtitle',
        label: 'Subtitle',
        side: 'start',
        level: at.subtitle,
        x: pad,
        y: subY,
        w: subW,
        h: 24,
        r: 0,
        anchor: { x: pad, y: subY + 12 },
        paint: { kind: 'text', text: subtitle, size: 16, line: 24, weight: 400, color: v('ink-secondary') },
        // The title over it; the status after it is left out, so the line height can stand where
        // the status would be.
        context: ['header', 'title'],
        frame: { x: -8, y: -14, w: 8 + pad + Math.max(titleW, subW + 40) + 24, h: headH + 28 },
        dims: [
          { kind: 'v', id: 'subtitle.gap', label: 'Gap above', token: 's1', y1: subY - 4, y2: subY, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'subtitle.line', label: 'Line height', token: 'body 16/24', y1: subY, y2: subY + 24, xa: subEnd, xb: subEnd, edge: subEnd, side: 'end' },
        ],
      },
      {
        id: 'status-badge',
        label: 'Status',
        side: 'end',
        level: at.badge,
        x: badgeX,
        y: badgeY,
        w: badgeW,
        h: badgeH,
        r: badgeH / 2,
        anchor: { x: badgeEnd, y: badgeY + badgeH / 2 },
        paint: {
          kind: 'group',
          bits: [
            { x: badgeX, y: badgeY, w: badgeW, h: badgeH, r: badgeH / 2, paint: { kind: 'box', fill: v('warning-soft') } },
            { x: badgeX + 8, y: badgeY + 6, w: 6, h: 6, r: 3, paint: { kind: 'box', fill: v('warning-color') } },
            text(badgeX + 8 + 6 + 5, badgeY + 3, badgeLabel, 12, 12, 500, v('warning-color'), { w: badgeLabelW }),
          ],
        },
        // The subtitle it follows, and nothing else, so the gap's line stands clear.
        context: ['subtitle'],
        frame: { x: 8, y: subY - 16, w: badgeEnd + 36 - 8, h: 24 + 32 },
        dims: [
          { kind: 'v', id: 'status-badge.height', label: 'Height', token: 'badge sm', y1: badgeY, y2: badgeY + badgeH, xa: badgeEnd, xb: badgeEnd, edge: badgeEnd, side: 'end' },
          { kind: 'h', id: 'status-badge.gap', label: 'Gap', token: 's2', x1: subEnd, x2: badgeX, ya: subY + 24, yb: badgeY + badgeH, edge: subY + 24, side: 'below' },
        ],
      },
      {
        id: 'close',
        label: 'Close',
        side: 'end',
        level: at.close,
        x: tapX,
        y: tapY,
        w: 48,
        h: 48,
        r: 0,
        anchor: { x: circleX + 22 + 22 * Math.SQRT1_2, y: circleY + 22 - 22 * Math.SQRT1_2 },
        paint: { kind: 'group', bits: closeBits },
        context: ['header'],
        frame: { x: tapX - 44, y: tapY - 22, w: 48 + 44 + pad + 14, h: 48 + 44 },
        dims: closeDims,
      },
      {
        id: 'body',
        label: 'Body',
        side: 'end',
        level: at.body,
        x: 0,
        y: bodyY,
        w: W,
        h: bodyH,
        r: 0,
        anchor: { x: W, y: rowsY + 56 + 28 },
        paint: { kind: 'group', bits: bodyBits },
        context: ['page'],
        // Its top, where its blocks are: the rest of it is empty and runs on below.
        frame: { x: -10, y: bodyY - 14, w: W + 20, h: rowsEnd - bodyY + 64 },
        dims: [
          { kind: 'v', id: 'body.top', label: 'Top padding', token: 's5', y1: bodyY, y2: bodyY + bodyTop, xa: 0, xb: pad, edge: 0, side: 'start' },
          { kind: 'h', id: 'body.gutter', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: alertY, yb: alertY, edge: alertY, side: 'above' },
          { kind: 'h', id: 'body.bleed', label: 'Row width', token: 'full', x1: 0, x2: W, ya: rowsEnd, yb: rowsEnd, edge: rowsEnd, side: 'below' },
        ],
      },
      {
        id: 'footer',
        label: 'Footer',
        side: 'end',
        level: at.footer,
        x: 0,
        y: footY,
        w: W,
        h: 88,
        r: 0,
        anchor: { x: W, y: btn.y + 24 },
        paint: { kind: 'group', bits: footBits },
        context: ['page'],
        frame: band(footY, 88),
        // The height stands out past the top padding, clear of its figure.
        dims: [
          { kind: 'v', id: 'footer.top', label: 'Top padding', token: 's3', y1: footY, y2: btn.y, xa: 0, xb: pad, edge: 0, side: 'start' },
          { kind: 'h', id: 'footer.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: H, yb: btn.y + btn.h, edge: H, side: 'below' },
          { kind: 'v', id: 'footer.bottom', label: 'Bottom padding', token: 's6 + s1', y1: btn.y + btn.h, y2: H, xa: W - pad, xb: W, edge: W, side: 'end' },
          { kind: 'v', id: 'footer.height', label: 'Height', token: 'child + s3 + s6 + s1', y1: footY, y2: H, xa: 0, xb: 0, edge: 0, side: 'start', level: 2 },
        ],
      },
    ];
    return pieces;
  },
};

export default fullScreenModal;
