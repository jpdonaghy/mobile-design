import { v, type Bit, type Dim, type Model, type Piece, type Rect } from '../exploded-types';

/** The glyphs, as lines on a 24 grid: the cross on Close and the note's info mark. */
const CROSS = 'M6 6l12 12M18 6 6 18';
const INFO = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18ZM12 11v5.5M12 7.8v.2';

/** The date block's dashed outline: dashes 4 long with 4 between, 2 wide, round a box of `w` by
    `h` with corner `r`, inset by half the stroke so the line stays inside the well. Drawn in a
    square view, the box set `dx` in from its left. The view's line ends are round, so each dash
    is drawn 2 long and its round ends make up the 4. */
function dashes(w: number, h: number, r: number, dx: number): string {
  const x0 = dx + 1;
  const y0 = 1;
  const x1 = dx + w - 1;
  const y1 = h - 1;
  const rr = Math.max(0, Math.min(r, w / 2, h / 2) - 1);
  const top = x1 - x0 - 2 * rr;
  const tall = y1 - y0 - 2 * rr;
  const arc = (Math.PI / 2) * rr;
  type Run = { len: number; at: (s: number) => [number, number] };
  const all: Run[] = [
    { len: top, at: (s) => [x0 + rr + s, y0] },
    { len: arc, at: (s) => [x1 - rr + rr * Math.sin(s / rr), y0 + rr - rr * Math.cos(s / rr)] },
    { len: tall, at: (s) => [x1, y0 + rr + s] },
    { len: arc, at: (s) => [x1 - rr + rr * Math.cos(s / rr), y1 - rr + rr * Math.sin(s / rr)] },
    { len: top, at: (s) => [x1 - rr - s, y1] },
    { len: arc, at: (s) => [x0 + rr - rr * Math.sin(s / rr), y1 - rr + rr * Math.cos(s / rr)] },
    { len: tall, at: (s) => [x0, y1 - rr - s] },
    { len: arc, at: (s) => [x0 + rr - rr * Math.cos(s / rr), y0 + rr - rr * Math.sin(s / rr)] },
  ];
  const runs = all.filter((run) => run.len > 0);
  const total = runs.reduce((sum, run) => sum + run.len, 0);
  const point = (s: number): [number, number] => {
    let left = ((s % total) + total) % total;
    for (const run of runs) {
      if (left <= run.len) return run.at(left);
      left -= run.len;
    }
    return runs[0]!.at(0);
  };
  const count = Math.max(1, Math.round(total / 8));
  const step = total / count;
  const fmt = (n: number) => String(Math.round(n * 100) / 100);
  let d = '';
  for (let i = 0; i < count; i++) {
    const from = i * step + 1;
    const pts = [0, 0.5, 1, 1.5, 2].map((k) => point(from + k));
    d += pts.map(([x, y], k) => `${k ? 'L' : 'M'}${fmt(x)} ${fmt(y)}`).join('');
  }
  return d;
}

/** A record's sheet as the page shows it with every part in use: "Shift details", its pinned
    subject (the shift as a row with its date), a note under the head, six facts in the body and
    one action in the footer under its line. On the specimen's screen, 360 by 720, at the comfortable density, at
    its opening height. Only the body scrolls: its states are the body at the top, scrolled as the
    page's own Scrolled state has it (72), and scrolled to the end. The body shows the facts whose
    words it holds whole. The scrim belongs to the route and is not drawn, and the top fade is a
    gradient, which cannot be drawn. */
const sheet: Model = {
  id: 'sheet',
  name: 'Sheet',
  names: [
    { id: 'grabber', label: 'Grabber' },
    { id: 'head', label: 'Head' },
    { id: 'pinned-subject', label: 'Subject' },
    { id: 'below-head', label: 'Below head' },
    { id: 'surface', label: 'Surface' },
    { id: 'body', label: 'Body', side: 'end' },
    { id: 'footer', label: 'Footer', side: 'end' },
    { id: 'footer-line', label: 'Footer line', side: 'end' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'scrolled', label: 'Scrolled' },
    { id: 'end', label: 'End' },
  ],
  gap: 44,
  build(env, state) {
    const W = 360;
    const screen = 720;
    const pad = 20;
    // The opening height: 0.68 of the screen.
    const H = Math.round(screen * 0.68 * 10) / 10;
    const lg = env.radius('lg');
    const md = env.radius('md');

    // Down the sheet: 8 and the grabber; the head, 12 over and under its 56 of text; the subject,
    // a row of the date block's 50 with 12 over and under; the note, 12 over its 18; the body; and
    // the footer, a 1 line, then 12 over the button and 24 under it.
    const grab: Rect = { x: (W - 32) / 2, y: 8, w: 32, h: 4 };
    const headY = 12;
    const headH = 12 + 28 + 4 + 24 + 12;
    const subY = headY + headH;
    const subH = 12 + 50 + 12;
    const noteY = subY + subH;
    const noteH = 12 + 18;
    const bodyY = noteY + noteH;
    const footY = H - 85;
    const bodyH = footY - bodyY;
    const btnY = footY + 1 + 12;

    const text = (x: number, y: number, value: string, size: number, line: number, weight: number, color: string, extra: Partial<{ track: number; align: 'center'; tabular: boolean; w: number }> = {}): Bit => ({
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
        ...(extra.tabular ? { tabular: true } : {}),
      },
    });

    // The head: the title (the headline style, a little tight), the subtitle under it, and Close,
    // a 44 circle on the quiet fill, centred on the middle of the title's top 36, inside a 48 tap area at the end.
    const titleY = headY + 12;
    const closeX = W - pad - 2 - 44;
    const headBits: Bit[] = [
      text(pad, titleY, 'Shift details', 24, 28, 700, v('ink-primary'), { track: -0.24 }),
      text(pad, titleY + 28 + 4, 'Store 12', 16, 24, 400, v('ink-secondary')),
      { x: closeX, y: titleY - 4, w: 44, h: 44, r: 22, paint: { kind: 'box', fill: v('surfaces-surface2') } },
      { x: closeX + 12, y: titleY - 4 + 12, w: 20, h: 20, r: 0, paint: { kind: 'icon', d: CROSS, view: 24, stroke: 2, color: v('ink-primary') } },
    ];

    // The subject: a row with a date block for a day to come (a dashed outline on the paper
    // fill), its title and the hours under it, centred on the block.
    const blockY = subY + 12;
    const rowTextY = blockY + (50 - 45) / 2;
    const subjectBits: Bit[] = [
      { x: pad, y: blockY, w: 48, h: 50, r: md, paint: { kind: 'box', fill: v('surfaces-paper') } },
      { x: pad - 1, y: blockY, w: 50, h: 50, r: 0, paint: { kind: 'icon', d: dashes(48, 50, md, 1), view: 50, stroke: 2, color: v('hairlines-line-strong') } },
      text(pad, blockY + (50 - 33.6) / 2, 'Fri', 12, 12.6, 500, v('ink-secondary'), { align: 'center', w: 48 }),
      text(pad, blockY + (50 - 33.6) / 2 + 12.6, '12', 20, 21, 500, v('ink-secondary'), { align: 'center', w: 48, tabular: true }),
      text(pad + 48 + 12, rowTextY, 'Morning shift', 16, 24, 500, v('ink-primary')),
      text(pad + 48 + 12, rowTextY + 25, '7:00 to 15:00', 14, 20, 400, v('ink-secondary')),
    ];

    // The note under the head: the info mark, 8, and one line of the small type, both in the
    // info colour; the line sits 1 down to centre on the 18 mark.
    const markY = noteY + 12;
    const noteBits: Bit[] = [
      { x: pad, y: markY, w: 18, h: 18, r: 0, paint: { kind: 'icon', d: INFO, view: 24, stroke: 1.8, color: v('info-color') } },
      text(pad + 18 + 8, markY + 1, 'Swaps close on Thursday.', 12, 16, 400, v('info-color')),
    ];

    // The body: the facts, 56 apart from 12 down, each with a hairline over its foot but the last,
    // and 12 under the last. Scrolled, they move up. Only the facts whose words the body holds
    // whole are drawn, and the hairlines it holds; the others wait above or below.
    const facts: Array<[string, string]> = [
      ['Role', 'Cashier'],
      ['Break', '30 minutes'],
      ['Team lead', 'Ana Ruiz'],
      ['Location', 'Front tills'],
      ['Uniform', 'Green apron'],
      ['Parking', 'Level 2'],
    ];
    const content = 12 + facts.length * 56 + 12;
    const scroll = state === 'end' ? content - bodyH : state === 'scrolled' ? Math.min(72, content - bodyH) : 0;
    const rowY = (i: number) => bodyY + 12 + i * 56 - scroll;
    const holds = (y: number, h: number) => y >= bodyY && y + h <= footY;
    const bodyBits: Bit[] = facts.flatMap(([term, value], i) => {
      const bits: Bit[] = [];
      if (holds(rowY(i) + 12, 24)) {
        const valueW = env.text(value, 16, 500);
        bits.push(text(pad, rowY(i) + 12, term, 16, 24, 400, v('ink-secondary')));
        bits.push(text(W - pad - valueW, rowY(i) + 12, value, 16, 24, 500, v('ink-primary'), { w: valueW }));
      }
      if (i < facts.length - 1 && holds(rowY(i) + 55, 1)) bits.push({ x: 0, y: rowY(i) + 55, w: W, h: 1, r: 0, paint: { kind: 'box', fill: v('hairlines-line') } });
      return bits;
    });
    const contentEnd = rowY(facts.length);

    // The footer: the one action, filling the width.
    const footBits: Bit[] = [
      { x: pad, y: btnY, w: W - 2 * pad, h: 48, r: md, paint: { kind: 'box', fill: v('brand-primary') } },
      text(pad, btnY + 12, 'Offer a swap', 16, 24, 500, v('brand-ink'), { align: 'center', w: W - 2 * pad }),
    ];

    // How far forward each piece stands. They lie one under the other on the surface, so the
    // higher a piece is on the sheet, the further forward it stands: each clears the one below.
    const at = { surface: 0, footer: 1, footerLine: 1.3, body: 1.6, note: 2.2, subject: 2.8, head: 3.4, grabber: 4 };

    /** A band across the whole sheet, with a little air: what the plate shows of a full-width piece. */
    const band = (y: number, h: number): Rect => ({ x: -8, y: y - 14, w: W + 16, h: h + 28 });
    // At the top, the inset over the first fact; scrolled, the band the top fade takes (the fade
    // itself cannot be drawn); at the end, the inset under the last fact.
    const bodyDims: Dim[] = [
      state === 'end'
        ? { kind: 'v', id: 'body.inset', label: 'Bottom inset', token: 's3', y1: contentEnd, y2: contentEnd + 12, xa: 0, xb: 0, edge: 0, side: 'start' }
        : state === 'scrolled'
          ? { kind: 'v', id: 'body.inset', label: 'Top fade', token: 's7', y1: bodyY, y2: bodyY + 32, xa: 0, xb: 0, edge: 0, side: 'start' }
          : { kind: 'v', id: 'body.inset', label: 'Top inset', token: 's3', y1: bodyY, y2: rowY(0), xa: 0, xb: 0, edge: 0, side: 'start' },
    ];

    const pieces: Piece[] = [
      {
        id: 'surface',
        label: 'Surface',
        side: 'start',
        level: at.surface,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: lg,
        corners: 'top',
        ground: true,
        paint: { kind: 'box', fill: v('surfaces-surface') },
        context: [],
        frame: { x: -14, y: -14, w: W + 28, h: H + 28 },
        dims: [
          { kind: 'r', id: 'surface.corner', label: 'Top corners', token: 'radius.lg', x: 0, y: 0, r: lg },
        ],
      },
      {
        id: 'grabber',
        label: 'Grabber',
        side: 'start',
        level: at.grabber,
        ...grab,
        r: grab.h / 2,
        paint: { kind: 'box', fill: v('hairlines-line-strong') },
        context: ['surface'],
        frame: { x: grab.x - 30, y: -8, w: grab.w + 60, h: 36 },
        dims: [
          { kind: 'h', id: 'grabber.width', label: 'Width', token: 's7', x1: grab.x, x2: grab.x + grab.w, ya: grab.y + grab.h, yb: grab.y + grab.h, edge: grab.y + grab.h, side: 'below' },
          { kind: 'v', id: 'grabber.height', label: 'Height', token: 's1', y1: grab.y, y2: grab.y + grab.h, xa: grab.x + grab.w, xb: grab.x + grab.w, edge: grab.x + grab.w, side: 'end' },
          { kind: 'v', id: 'grabber.above', label: 'Above', token: 's2', y1: 0, y2: grab.y, xa: grab.x, xb: grab.x, edge: grab.x, side: 'start' },
        ],
      },
      {
        id: 'head',
        label: 'Head',
        side: 'start',
        level: at.head,
        x: 0,
        y: headY,
        w: W,
        h: headH,
        r: 0,
        anchor: { x: pad, y: titleY + 14 },
        paint: { kind: 'group', bits: headBits },
        context: ['surface', 'grabber'],
        frame: band(headY, headH),
        dims: [
          { kind: 'v', id: 'head.top', label: 'Top padding', token: 's3', y1: headY, y2: titleY, xa: 0, xb: pad, edge: 0, side: 'start' },
          { kind: 'v', id: 'head.bottom', label: 'Bottom padding', token: 's3', y1: titleY + 56, y2: headY + headH, xa: pad, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'head.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: headY + headH, yb: titleY + 56, edge: headY + headH, side: 'below' },
        ],
      },
      {
        id: 'pinned-subject',
        label: 'Subject',
        side: 'start',
        level: at.subject,
        x: 0,
        y: subY,
        w: W,
        h: subH,
        r: 0,
        anchor: { x: pad, y: blockY + 25 },
        paint: { kind: 'group', bits: subjectBits },
        context: ['surface'],
        frame: band(subY, subH),
        // The sheet adds no padding round its subject, and the row's height is the sample's: no figures.
        dims: [],
      },
      {
        id: 'below-head',
        label: 'Below head',
        side: 'start',
        level: at.note,
        x: 0,
        y: noteY,
        w: W,
        h: noteH,
        r: 0,
        anchor: { x: pad, y: markY + 9 },
        paint: { kind: 'group', bits: noteBits },
        context: ['surface'],
        // Close: the note and its start; the surface runs on past the end of the frame.
        frame: { x: -12, y: noteY - 12, w: noteBits[1]!.x + noteBits[1]!.w + 28, h: noteH + 24 },
        dims: [
          { kind: 'v', id: 'below-head.top', label: 'Top padding', token: 's3', y1: noteY, y2: markY, xa: 0, xb: pad, edge: 0, side: 'start' },
          { kind: 'h', id: 'below-head.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: noteY + noteH, yb: noteY + noteH, edge: noteY + noteH, side: 'below' },
        ],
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
        anchor: { x: W, y: bodyY + 36 },
        paint: { kind: 'group', bits: bodyBits },
        context: ['surface'],
        frame: band(bodyY, bodyH),
        dims: bodyDims,
      },
      {
        id: 'footer',
        label: 'Footer',
        side: 'end',
        level: at.footer,
        x: 0,
        y: footY,
        w: W,
        h: H - footY,
        r: 0,
        anchor: { x: W, y: btnY + 24 },
        paint: { kind: 'group', bits: footBits },
        context: ['surface'],
        frame: band(footY, H - footY),
        dims: [
          { kind: 'v', id: 'footer.top', label: 'Top padding', token: 's3', y1: footY + 1, y2: btnY, xa: 0, xb: pad, edge: 0, side: 'start' },
          { kind: 'v', id: 'footer.bottom', label: 'Bottom padding', token: 's6', y1: btnY + 48, y2: H, xa: W - pad, xb: W, edge: W, side: 'end' },
          { kind: 'h', id: 'footer.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: H, yb: btnY + 48, edge: H, side: 'below' },
        ],
      },
      {
        id: 'footer-line',
        label: 'Footer line',
        side: 'end',
        level: at.footerLine,
        x: 0,
        y: footY,
        w: W,
        h: 1,
        r: 0,
        paint: { kind: 'box', fill: v('hairlines-line') },
        context: ['surface', 'footer'],
        frame: band(footY, 1),
        dims: [
          { kind: 'h', id: 'footer-line.width', label: 'Full width', x1: 0, x2: W, ya: footY + 1, yb: footY + 1, edge: footY + 1, side: 'below' },
          { kind: 'v', id: 'footer-line.height', label: 'Height', token: '1 px', y1: footY, y2: footY + 1, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
    ];
    return pieces;
  },
};

export default sheet;
