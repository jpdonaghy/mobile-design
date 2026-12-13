import { none, v, type Bit, type Model, type Paint, type Piece, type Rect, type Solo } from '../exploded-types';

/** The glyphs, as lines on a 24 grid: the cross on Close and in the search box, and the magnifier. */
const CROSS = 'M6 6l12 12M18 6 6 18';
const CHECK = 'M5 12.5 9.5 17 19 7.5';
const SEARCH = 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14ZM16 16l5 5';

/** A share of a token, as the press wash is written. */
const share = (name: string, pct: number) => `color-mix(in srgb, ${v(name)} ${pct}%, transparent)`;

/** One option as the list shows it: its label, the lines under it, and the value at its end. */
interface Option {
  label: string;
  description?: string;
  more?: string;
  value?: string;
  note?: string;
}

/** The options the sheet shows from the top of its list, the specimen's time off policies. The
    first has every line a row can have; the list goes on below the footer. */
const OPTIONS: Option[] = [
  { label: 'Personal day', description: 'Use it for anything.', more: 'Ask a week ahead.', value: '1 day', note: 'Left' },
  { label: 'Vacation', description: 'Paid time away from work.', value: '16 hours', note: 'Available' },
  { label: 'Sick leave', description: 'When you or your family are unwell.' },
  { label: 'Bereavement' },
  { label: 'Jury duty' },
];

/** The panel in the sheet it opens in, with every part in use: the sheet's head with a title, a
    subtitle and Close, the search box (it shows from fifteen options), a heading, the rows, and
    the footer of the kind that saves the pick, its message lane over the button. On the
    specimen's screen, 360 by 720, at the full height the sheet opens at, at the comfortable
    density. The top row comes apart; the rows under it stay on their plane, and the list goes on
    under the footer, so only the rows the body holds whole are drawn. The states are the same
    sheet: the top row picked, pressed, reached by the keyboard, Save pressed with nothing
    picked, and a search that finds nothing. The scrim belongs to the route and is not drawn. */
const selectPanel: Model = {
  id: 'select-panel',
  name: 'Select panel',
  names: [
    { id: 'grabber', label: 'Grabber' },
    { id: 'close', label: 'Close', side: 'end' },
    { id: 'title', label: 'Title' },
    { id: 'search-field', label: 'Search', side: 'end' },
    { id: 'subtitle', label: 'Subtitle' },
    { id: 'empty-results-message', label: 'No results', side: 'end' },
    { id: 'section-header', label: 'Heading' },
    { id: 'trailing', label: 'Value', side: 'end' },
    { id: 'label', label: 'Label' },
    { id: 'trailing-label', label: 'Value note', side: 'end' },
    { id: 'check', label: 'Check', side: 'end' },
    { id: 'trailing-column', label: 'End column', side: 'end' },
    { id: 'description', label: 'Description' },
    { id: 'text-column', label: 'Text', side: 'end' },
    { id: 'supporting-line', label: 'Extra line' },
    { id: 'press-layer', label: 'Press layer', side: 'end' },
    { id: 'focus-ring', label: 'Focus ring' },
    { id: 'fill', label: 'Fill', side: 'end' },
    { id: 'option-row', label: 'Row', side: 'end' },
    { id: 'status-line', label: 'Message', side: 'end' },
    { id: 'primary', label: 'Save button', side: 'end' },
    { id: 'footer-line', label: 'Footer line', side: 'end' },
    { id: 'surface', label: 'Sheet', side: 'end' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'focused', label: 'Focused' },
    { id: 'unpicked', label: 'Not picked' },
    { id: 'empty', label: 'No results' },
  ],
  gap: 44,
  build(env, state) {
    const pressed = state === 'pressed';
    const unpicked = state === 'unpicked';
    /** The search finds nothing: no rows and no heading, the message in their place. */
    const empty = state === 'empty';
    const picked = !unpicked && !empty;

    const W = 360;
    const pad = 20;
    // The full height: 0.93 of the screen.
    const H = Math.round(720 * 0.93 * 10) / 10;
    const lg = env.radius('lg');
    const md = env.radius('md');
    // The chosen row's corners: radius.md less 6, never below square.
    const fillR = Math.max(0, md - 6);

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

    // Down the sheet: 8 and the grabber; the head, 12 over and under its title and subtitle; the
    // body, 12 in from its top, holds the panel: the search box and 8, then the heading with 16
    // over it and 4 under, then the rows. The footer: a 1 line, 12, the message lane and its 8, the
    // button, 24.
    const grab: Rect = { x: (W - 32) / 2, y: 8, w: 32, h: 4 };
    const headY = 12;
    const titleY = headY + 12;
    const subY = titleY + 28 + 4;
    const headEnd = subY + 24 + 12;
    const searchY = headEnd + 12;
    const searchEnd = searchY + 48;
    const headingY = searchEnd + 8 + 16;
    const rowsY = headingY + 20 + 4;
    const footY = H - (1 + 12 + 20 + 8 + 48 + 24);
    const msgY = footY + 1 + 12;
    const btnY = msgY + 20 + 8;
    const btnEnd = btnY + 48;
    // With nothing found, the message stands under the search box, the gutter all round it.
    const emptyY = searchEnd + 8 + pad;
    const emptyText = 'No policies match your search.';
    const emptyW = env.text(emptyText, 16, 400);

    // The head: the title, tight as its style is, the subtitle under it, and Close, a 44 circle
    // centred where a 36 one would stand, in a 48 tap area at the end.
    const titleText = 'Time off policy';
    const subText = 'You can change it later';
    const titleW = env.text(titleText, 24, 700, -0.24);
    const subW = env.text(subText, 16, 400);
    const close: Rect = { x: W - pad - 48, y: titleY - 6, w: 48, h: 48 };
    const circle: Rect = { x: close.x + 2, y: titleY - 4, w: 44, h: 44 };

    // The search box, drawn whole: its well, the magnifier in its 48 slot, and the hint; with a
    // search typed, the words and the clear button at the end.
    const hint = 'Search policies';
    const typed = 'Travel';
    const searchBits: Bit[] = [
      { x: pad, y: searchY, w: W - 2 * pad, h: 48, r: md, paint: { kind: 'box', fill: v('surfaces-surface2') } },
      { x: pad + 14, y: searchY + 14, w: 20, h: 20, r: 0, paint: { kind: 'icon', d: SEARCH, view: 24, stroke: 2, color: v('ink-tertiary') } },
      empty ? text(pad + 48, searchY + 12, typed, 16, 24, 400, v('ink-primary')) : text(pad + 48, searchY + 12, hint, 16, 24, 400, v('ink-secondary')),
      ...(empty ? [{ x: W - pad - 48 + 14, y: searchY + 14, w: 20, h: 20, r: 0, paint: { kind: 'icon', d: CROSS, view: 24, stroke: 2, color: v('ink-secondary') } } as Bit] : []),
    ];

    // The rows. Across: the row's box, 16 in from each side, 12 of padding inside it, the text
    // column and, where a row has a value, 12 and the end column, then 12 and the check's place,
    // 20, which every row keeps. Down: 12 over and under the content, at least the row's 56; the
    // lines 1 apart. A row with lines under its label or a note under its value sits at the top,
    // and its check 2 down, on the label's line; a label alone is centred.
    const boxX = pad - 4;
    const textX = boxX + 12;
    // The end of the row's content: the check's place, 20, ends 12 inside the box; the end column
    // stands 12 before it.
    const checkX = W - boxX - 12 - 20;
    const endRight = checkX - 12;
    let y = rowsY;
    const rows = OPTIONS.map((o) => {
      const lines = (o.description ? 1 : 0) + (o.more ? 1 : 0);
      const top = lines > 0 || !!o.note;
      const textH = 24 + lines * 21;
      // The value's style sets its figures in tabular widths: each as wide as the face's 4.
      const valueW = o.value ? env.text(o.value.replace(/[0-9]/g, '4'), 16, 500) : 0;
      const noteW = o.note ? env.text(o.note, 14, 400) : 0;
      const endW = Math.max(valueW, noteW);
      const endH = (o.value ? 24 : 0) + (o.note ? 21 : 0);
      const contentH = Math.max(textH, endH);
      const h = Math.max(56, 12 + contentH + 12);
      const cy = y + (top ? 12 : (h - contentH) / 2);
      const row = {
        o,
        y,
        h,
        cy,
        textH,
        endW,
        endH,
        endX: endRight - endW,
        valueW,
        noteW,
        textW: endRight - textX - (endW ? 12 + endW : 0),
        labelW: env.text(o.label, 16, 500),
        descW: o.description ? env.text(o.description, 14, 400) : 0,
        moreW: o.more ? env.text(o.more, 14, 400) : 0,
      };
      y += h;
      return row;
    });
    const listEnd = y;
    const one = rows[0]!;
    const others = rows.slice(1);
    const descY = one.cy + 24 + 1;
    const moreY = descY + 20 + 1;
    const noteY = one.cy + 25;
    const rowEnd = one.y + one.h;

    /** The check, 20 in the row's end column, 2 down on the label's line; only the chosen row has it. */
    const checkBit = (r: (typeof rows)[number]): Bit => ({ x: checkX, y: r.cy + 2, w: 20, h: 20, r: 0, paint: { kind: 'icon', d: CHECK, view: 24, stroke: 2, color: v('ink-primary') } });
    const labelBit = (r: (typeof rows)[number]) => text(textX, r.cy, r.o.label, 16, 24, 500, v('ink-primary'), { w: r.labelW });
    const descBit = (r: (typeof rows)[number]) => text(textX, r.cy + 25, r.o.description!, 14, 20, 400, v('ink-secondary'), { w: r.descW });
    const valueBit = (r: (typeof rows)[number]) => text(endRight - r.valueW, r.cy, r.o.value!, 16, 24, 500, v('ink-primary'), { w: r.valueW, tabular: true });
    const noteBit = (r: (typeof rows)[number]) => text(endRight - r.noteW, r.cy + 25, r.o.note!, 14, 20, 400, v('ink-secondary'), { w: r.noteW });

    /** The top row's own shape, as a piece with the others staying on their plane. */
    const own = (bits: Bit[]): Paint => (empty ? none : { kind: 'group', each: true, bits });
    const restOf = (bits: Bit[]) => ({ level: at.row, bits: empty ? [] : bits });

    // How far forward each piece stands. The sheet lies on the floor. Higher on the sheet stands
    // further forward, so each piece clears the ones under it: the button and its message at the
    // foot, then the rows, where the top row comes apart: its fill, the press wash
    // and the focus ring over it, as the spec orders them, then what the row shows, the
    // lower lines under the higher; the heading and, where nothing is found, the message in front
    // of it; the search box; the head; the grabber highest.
    const at = {
      surface: 0,
      apply: 1.4,
      footerLine: 1.1,
      message: 1.8,
      row: 2.2,
      fill: 2.6,
      press: 3,
      // The two columns stand apart, so their names' lines run apart.
      text: 4.6,
      // The focus ring lies round the row's box, low enough that no name's line
      // to the row passes it.
      focus: 4.8,
      // The end column stands a full level under the note it holds, so the note clears its edge.
      end: 5.8,
      more: 6.4,
      description: 6.8,
      // The check stands well under the row's first line, so their names' lines run apart.
      check: 7.1,
      label: 8,
      // The heading and the message that takes its place stand well apart: they share a place.
      heading: 8.5,
      empty: 9.35,
      search: 9.8,
      subtitle: 10.25,
      title: 10.7,
      grabber: 11.15,
    };

    /** A band across the whole sheet, with a little air: what the plate shows of a full-width piece. */
    const band = (top: number, bottom: number): Rect => ({ x: -10, y: top, w: W + 20, h: bottom - top });
    /** The top row with a little air. */
    const rowFrame = band(one.y - 14, rowEnd + 14);
    const rowContext = ['fill', 'check', 'label', 'description', 'supporting-line', 'trailing', 'trailing-label'];
    const words = Math.max(one.labelW, one.descW, one.moreW);
    /** The end of the top row, with the next row's value whole under it. */
    const endFrame: Rect = { x: one.endX - 50, y: one.y - 8, w: W - one.endX + 60, h: rows[1]!.cy + 44 + 6 - (one.y - 8) };

    const rowPaint: Paint = empty ? none : { kind: 'group', each: true, bits: rows.map((r) => ({ x: 0, y: r.y, w: W, h: r.h, r: 0, paint: none as Solo })) };

    const pieces: Piece[] = [
      {
        id: 'surface',
        label: 'Sheet',
        side: 'end',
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
        // The top of the sheet, where its corners are.
        frame: { x: -14, y: -14, w: W + 28, h: searchY + 14 },
        dims: [{ kind: 'r', id: 'surface.corner', label: 'Top corners', token: 'radius.lg', x: 0, y: 0, r: lg }],
      },
      {
        id: 'grabber',
        label: 'Grabber',
        side: 'start',
        level: at.grabber,
        ...grab,
        r: grab.h / 2,
        anchor: { x: grab.x, y: grab.y + grab.h / 2 },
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
        id: 'title',
        label: 'Title',
        side: 'start',
        level: at.title,
        x: pad,
        y: titleY,
        w: titleW,
        h: 28,
        r: 0,
        // A little before the words, so the dot falls on none of them.
        anchor: { x: pad - 4, y: titleY + 14 },
        paint: { kind: 'text', text: titleText, size: 24, line: 28, weight: 700, color: v('ink-primary'), track: -0.24 },
        context: ['surface', 'subtitle'],
        frame: { x: -10, y: headY - 10, w: pad + Math.max(titleW, subW) + 56, h: headEnd - headY + 20 },
        dims: [
          { kind: 'v', id: 'title.top', label: 'Top padding', token: 's3', y1: headY, y2: titleY, xa: pad + titleW, xb: pad + titleW, edge: pad + Math.max(titleW, subW), side: 'end' },
          { kind: 'v', id: 'title.line', label: 'Line height', token: 'sheetTitle 24/28', y1: titleY, y2: titleY + 28, xa: pad + titleW, xb: pad + titleW, edge: pad + Math.max(titleW, subW), side: 'end' },
          { kind: 'h', id: 'title.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: titleY, yb: titleY, edge: titleY, side: 'above' },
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
        anchor: { x: pad - 4, y: subY + 12 },
        paint: { kind: 'text', text: subText, size: 16, line: 24, weight: 400, color: v('ink-secondary') },
        context: ['surface', 'title'],
        frame: { x: -10, y: headY - 10, w: pad + Math.max(titleW, subW) + 56, h: headEnd - headY + 20 },
        dims: [
          { kind: 'v', id: 'subtitle.gap', label: 'Gap', token: 's1', y1: titleY + 28, y2: subY, xa: pad + titleW, xb: pad + subW, edge: pad + Math.max(titleW, subW), side: 'end' },
          { kind: 'v', id: 'subtitle.line', label: 'Line height', token: 'body 16/24', y1: subY, y2: subY + 24, xa: pad, xb: pad, edge: 0, side: 'start' },
          { kind: 'v', id: 'subtitle.bottom', label: 'Bottom padding', token: 's3', y1: subY + 24, y2: headEnd, xa: pad + subW, xb: pad + subW, edge: pad + Math.max(titleW, subW), side: 'end' },
        ],
      },
      {
        id: 'close',
        label: 'Close',
        side: 'end',
        level: at.title,
        ...close,
        r: 0,
        anchor: { x: circle.x + circle.w, y: circle.y + 22 },
        paint: {
          kind: 'group',
          bits: [
            { ...circle, r: 22, paint: { kind: 'box', fill: v('surfaces-surface2') } },
            { x: circle.x + 12, y: circle.y + 12, w: 20, h: 20, r: 0, paint: { kind: 'icon', d: CROSS, view: 24, stroke: 2, color: v('ink-primary') } },
          ],
        },
        context: ['surface'],
        frame: { x: close.x - 36, y: headY - 8, w: W - close.x + 44, h: headEnd - headY + 16 },
        dims: [
          { kind: 'h', id: 'close.area', label: 'Tap area', x1: close.x, x2: close.x + 48, ya: close.y, yb: close.y, edge: close.y, side: 'above' },
          { kind: 'h', id: 'close.circle', label: 'Circle', x1: circle.x, x2: circle.x + 44, ya: circle.y + 44, yb: circle.y + 44, edge: close.y + 48, side: 'below' },
          { kind: 'h', id: 'close.side', label: 'Side padding', token: 'padScreen', x1: close.x + 48, x2: W, ya: close.y + 48, yb: close.y + 48, edge: close.y + 48, side: 'below', level: 1 },
        ],
      },
      {
        id: 'search-field',
        label: 'Search',
        side: 'end',
        level: at.search,
        x: pad,
        y: searchY,
        w: W - 2 * pad,
        h: 48,
        r: md,
        anchor: { x: W - pad, y: searchY + 24 },
        paint: { kind: 'group', bits: searchBits },
        context: ['surface'],
        frame: band(searchY - 24, searchEnd + 30),
        dims: [
          { kind: 'v', id: 'search-field.height', label: 'Height', token: 'standardTapTarget', y1: searchY, y2: searchEnd, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
          { kind: 'h', id: 'search-field.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: searchEnd, yb: searchEnd, edge: searchEnd, side: 'below' },
          { kind: 'v', id: 'search-field.under', label: 'Under search', token: 's2', y1: searchEnd, y2: searchEnd + 8, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end', level: 1 },
          { kind: 'r', id: 'search-field.corner', label: 'Corner', token: 'radius.md', x: pad, y: searchY, r: md },
        ],
      },
      {
        id: 'section-header',
        label: 'Heading',
        side: 'start',
        level: at.heading,
        x: pad,
        y: headingY,
        w: W - 2 * pad,
        h: 20,
        r: 0,
        anchor: { x: pad - 4, y: headingY + 10 },
        paint: empty ? none : { kind: 'text', text: 'Paid leave', size: 14, line: 20, weight: 500, color: v('ink-secondary') },
        context: ['surface', 'search-field', 'option-row'],
        frame: band(searchY - 8, rowsY + 16),
        dims: [
          { kind: 'v', id: 'section-header.above', label: 'Above', token: 's4', y1: headingY - 16, y2: headingY, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'section-header.line', label: 'Line height', token: 'kicker 14/20', y1: headingY, y2: headingY + 20, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
          { kind: 'v', id: 'section-header.under', label: 'Under heading', token: 's1', y1: headingY + 20, y2: rowsY, xa: pad, xb: pad, edge: pad, side: 'start' },
        ],
      },
      {
        id: 'option-row',
        label: 'Row',
        side: 'end',
        level: at.row,
        x: 0,
        y: rowsY,
        w: W,
        h: listEnd - rowsY,
        r: 0,
        paint: rowPaint,
        context: ['fill', 'check', 'label', 'description', 'supporting-line', 'trailing', 'trailing-label'],
        frame: band(rowsY - 14, listEnd + 14),
        dims: [
          { kind: 'v', id: 'option-row.height', label: 'Row height', token: 'rowH', y1: rows[3]!.y, y2: rows[3]!.y + rows[3]!.h, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'v', id: 'option-row.top', label: 'Top padding', token: 's3', y1: rows[1]!.y, y2: rows[1]!.cy, xa: 0, xb: textX, edge: 0, side: 'start' },
          { kind: 'h', id: 'option-row.side', label: 'Side padding', token: 'padScreen - s1', x1: 0, x2: boxX, ya: rowsY, yb: one.cy + 2, edge: rowsY, side: 'above' },
        ],
      },
      {
        id: 'fill',
        label: 'Fill',
        side: 'end',
        level: at.fill,
        // The quiet fill lies over the row's box with round corners, picked or not.
        x: boxX,
        y: one.y,
        w: W - 2 * boxX,
        h: one.h,
        r: fillR,
        anchor: { x: W - boxX, y: rowEnd - 8 },
        paint: picked ? { kind: 'box', fill: v('surfaces-surface2') } : none,
        // What the row shows stands in front of the fill: drawn under it here, it would be hidden.
        context: [],
        frame: rowFrame,
        dims: [
          { kind: 'h', id: 'fill.inset', label: 'Side inset', token: 'padScreen - s1', x1: 0, x2: boxX, ya: one.y, yb: one.y, edge: one.y, side: 'above' },
          { kind: 'v', id: 'fill.height', label: 'Height', y1: one.y, y2: rowEnd, xa: W - boxX, xb: W - boxX, edge: W - boxX, side: 'end' },
          { kind: 'r', id: 'fill.corner', label: 'Corners', token: 'radius.md - 6', x: boxX, y: one.y, r: fillR },
        ],
      },
      {
        id: 'press-layer',
        label: 'Press layer',
        side: 'end',
        level: at.press,
        x: boxX,
        y: one.y,
        w: W - 2 * boxX,
        h: one.h,
        r: fillR,
        anchor: { x: W - boxX, y: one.y },
        paint: pressed ? { kind: 'box', fill: share('ink-primary', 6) } : none,
        context: rowContext,
        frame: rowFrame,
        dims: [
          { kind: 'h', id: 'press-layer.width', label: 'Width', x1: boxX, x2: W - boxX, ya: one.y, yb: one.y, edge: one.y, side: 'above' },
          { kind: 'v', id: 'press-layer.height', label: 'Height', y1: one.y, y2: rowEnd, xa: W - boxX, xb: W - boxX, edge: W - boxX, side: 'end' },
        ],
      },
      {
        side: 'start',
        id: 'focus-ring',
        label: 'Focus ring',
        level: at.focus,
        x: boxX - 4,
        y: one.y - 4,
        w: W - 2 * boxX + 8,
        h: one.h + 8,
        r: fillR + 4,
        paint: state === 'focused' ? { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } } : none,
        context: ['fill'],
        frame: { x: -4, y: one.y - 12, w: 112, h: one.h + 24 },
        dims: [
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', x: boxX - 4, y: one.y - 4, r: fillR + 4 },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', x1: boxX - 4, x2: boxX - 2, y: one.y + one.h / 2 },
          { kind: 'in', id: 'focus-ring.gap', label: 'Gap', token: 's1 / 2', x1: boxX - 2, x2: boxX, y: one.y + one.h / 2 + 12 },
          { kind: 'h', id: 'focus-ring.inset', label: 'Inset', token: 'padScreen - s1', x1: 0, x2: boxX, ya: one.y + one.h, yb: one.y + one.h, edge: one.y + one.h, side: 'below' },
        ],
      },
      {
        id: 'check',
        label: 'Check',
        side: 'end',
        level: at.check,
        x: checkX,
        y: one.cy + 2,
        w: 20,
        h: 20,
        r: 0,
        anchor: { x: checkX + 20, y: one.cy + 22 },
        paint: picked ? own([checkBit(one)]) : none,
        // Its place is kept on every row; only the chosen row has the mark, so the rest is empty.
        seat: { x: checkX + 10, y: one.cy + 12 },
        context: ['fill', 'label'],
        frame: { x: checkX - 60, y: one.y - 4, w: W - checkX + 80, h: one.h + 8 },
        dims: [
          { kind: 'h', id: 'check.size', label: 'Check', token: 's5', x1: checkX, x2: checkX + 20, ya: one.cy + 2, yb: one.cy + 2, edge: one.cy + 2, side: 'above' },
          { kind: 'h', id: 'check.gap', label: 'Gap', token: 's3', x1: endRight, x2: checkX, ya: one.cy + 22, yb: one.cy + 22, edge: one.cy + 22, side: 'below' },
          { kind: 'h', id: 'check.padding', label: 'Side padding', token: 's3', x1: checkX + 20, x2: W - boxX, ya: one.cy + 22, yb: one.cy + 22, edge: one.cy + 22, side: 'below' },
        ],
      },
      {
        id: 'text-column',
        label: 'Text',
        side: 'end',
        level: at.text,
        x: textX,
        y: one.cy,
        w: one.textW,
        h: one.textH,
        r: 0,
        paint: none,
        // The check is left out, so the measures at the end stand clear.
        context: ['fill', 'label', 'description', 'supporting-line', 'trailing', 'trailing-label'],
        frame: { x: textX - 44, y: one.y - 30, w: W - textX + 54, h: one.h + 44 },
        dims: [
          { kind: 'v', id: 'text-column.top', label: 'Top padding', token: 's3', y1: one.y, y2: one.cy, xa: textX, xb: textX, edge: textX, side: 'start' },
          { kind: 'v', id: 'text-column.bottom', label: 'Bottom padding', token: 's3', y1: one.cy + one.textH, y2: rowEnd, xa: textX, xb: textX, edge: textX, side: 'start' },
          { kind: 'h', id: 'text-column.gap', label: 'Gap', token: 's3', x1: textX + one.textW, x2: one.endX, ya: one.cy, yb: one.cy, edge: one.y, side: 'above' },
        ],
      },
      {
        id: 'label',
        label: 'Label',
        side: 'start',
        level: at.label,
        x: textX,
        y: one.cy,
        w: one.labelW,
        h: 24,
        r: 0,
        paint: own([labelBit(one)]),
        rest: restOf(others.map(labelBit)),
        seat: { x: textX + one.labelW / 2, y: one.cy + 12 },
        context: ['fill'],
        frame: { x: textX - 40, y: one.y - 10, w: one.labelW + 90, h: 24 + 8 + 22 },
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'label 16/24', y1: one.cy, y2: one.cy + 24, xa: textX + one.labelW, xb: textX + one.labelW, edge: textX + one.labelW, side: 'end' },
          { kind: 'v', id: 'label.top', label: 'Top padding', token: 's3', y1: one.y, y2: one.cy, xa: textX, xb: textX, edge: textX, side: 'start' },
        ],
      },
      {
        id: 'description',
        label: 'Description',
        side: 'start',
        level: at.description,
        x: textX,
        y: descY,
        w: one.descW,
        h: 20,
        r: 0,
        paint: own([descBit(one)]),
        rest: restOf(others.filter((r) => r.o.description).map(descBit)),
        seat: { x: textX + one.descW / 2, y: descY + 10 },
        context: ['fill', 'label', 'supporting-line'],
        frame: { x: textX - 40, y: one.y - 4, w: words + 90, h: one.h + 8 },
        dims: [
          { kind: 'v', id: 'description.gap', label: 'Gap', token: 'listRowLineGap', y1: one.cy + 24, y2: descY, xa: textX + one.labelW, xb: textX + one.descW, edge: textX + words, side: 'end' },
          { kind: 'v', id: 'description.line', label: 'Line height', token: 'bodySmall 14/20', y1: descY, y2: descY + 20, xa: textX, xb: textX, edge: textX, side: 'start' },
        ],
      },
      {
        id: 'supporting-line',
        label: 'Extra line',
        side: 'start',
        level: at.more,
        x: textX,
        y: moreY,
        w: one.moreW,
        h: 20,
        r: 0,
        paint: empty ? none : text(textX, moreY, one.o.more!, 14, 20, 400, v('ink-secondary'), { w: one.moreW }).paint,
        context: ['fill', 'label', 'description'],
        frame: { x: textX - 40, y: one.y - 4, w: words + 90, h: one.h + 8 },
        dims: [
          { kind: 'v', id: 'supporting-line.gap', label: 'Gap', token: 'listRowLineGap', y1: descY + 20, y2: moreY, xa: textX + one.descW, xb: textX + one.moreW, edge: textX + words, side: 'end' },
          { kind: 'v', id: 'supporting-line.line', label: 'Line height', token: 'bodySmall 14/20', y1: moreY, y2: moreY + 20, xa: textX, xb: textX, edge: textX, side: 'start' },
          { kind: 'v', id: 'supporting-line.bottom', label: 'Bottom padding', token: 's3', y1: moreY + 20, y2: rowEnd, xa: textX + one.moreW, xb: textX + one.moreW, edge: textX + words, side: 'end' },
        ],
      },
      {
        id: 'trailing-column',
        label: 'End column',
        side: 'end',
        level: at.end,
        x: one.endX,
        y: one.cy,
        w: one.endW,
        h: one.endH,
        r: 0,
        paint: none,
        // The text column runs on past the plate's edge, so it is left out.
        context: ['fill', 'trailing', 'trailing-label'],
        frame: { x: one.endX - 70, y: one.y - 8, w: W - one.endX + 80, h: one.h + 16 },
        dims: [
          { kind: 'h', id: 'trailing-column.gap', label: 'Gap', token: 's3', x1: one.endX - 12, x2: one.endX, ya: one.cy, yb: one.cy, edge: one.cy, side: 'above' },
          { kind: 'h', id: 'trailing-column.side', label: 'Gap to check', token: 's3', x1: endRight, x2: checkX, ya: one.cy + one.endH, yb: one.cy + one.endH, edge: one.cy + one.endH, side: 'below' },
          { kind: 'v', id: 'trailing-column.top', label: 'Top padding', token: 's3', y1: one.y, y2: one.cy, xa: endRight, xb: endRight, edge: W, side: 'end' },
        ],
      },
      {
        id: 'trailing',
        label: 'Value',
        side: 'end',
        level: at.label,
        x: endRight - one.valueW,
        y: one.cy,
        w: one.valueW,
        h: 24,
        r: 0,
        // A little past the words, so the dot falls on none of them.
        anchor: { x: endRight + 4, y: one.cy + 12 },
        paint: own([valueBit(one)]),
        rest: restOf(others.filter((r) => r.o.value).map(valueBit)),
        seat: { x: endRight - one.valueW / 2, y: one.cy + 12 },
        context: ['fill', 'trailing-label'],
        frame: endFrame,
        dims: [
          { kind: 'v', id: 'trailing.line', label: 'Line height', token: 'label 16/24', y1: one.cy, y2: one.cy + 24, xa: endRight - one.valueW, xb: endRight - one.valueW, edge: one.endX, side: 'start' },
          { kind: 'h', id: 'trailing.side', label: 'Gap to check', token: 's3', x1: endRight, x2: checkX, ya: one.cy, yb: one.cy, edge: one.cy, side: 'above' },
        ],
      },
      {
        id: 'trailing-label',
        label: 'Value note',
        side: 'end',
        level: at.description,
        x: endRight - one.noteW,
        y: noteY,
        w: one.noteW,
        h: 20,
        r: 0,
        anchor: { x: endRight + 4, y: noteY + 10 },
        paint: own([noteBit(one)]),
        rest: restOf(others.filter((r) => r.o.note).map(noteBit)),
        seat: { x: endRight - one.noteW / 2, y: noteY + 10 },
        context: ['fill', 'trailing'],
        frame: endFrame,
        dims: [
          { kind: 'v', id: 'trailing-label.line', label: 'Line height', token: 'bodySmall 14/20', y1: noteY, y2: noteY + 20, xa: endRight - one.noteW, xb: endRight - one.noteW, edge: one.endX, side: 'start' },
          { kind: 'h', id: 'trailing-label.side', label: 'Gap to check', token: 's3', x1: endRight, x2: checkX, ya: noteY + 20, yb: noteY + 20, edge: noteY + 20, side: 'below' },
        ],
      },
      {
        id: 'empty-results-message',
        label: 'No results',
        side: 'end',
        level: at.empty,
        x: pad,
        y: emptyY,
        w: W - 2 * pad,
        h: 24,
        r: 0,
        // The words are centred: the line ends a little past them.
        anchor: { x: (W + emptyW) / 2 + 4, y: emptyY + 12 },
        paint: empty ? { kind: 'text', text: emptyText, size: 16, line: 24, weight: 400, color: v('ink-secondary'), align: 'center' } : none,
        context: ['surface', 'search-field'],
        frame: band(searchY - 8, emptyY + 24 + 40),
        dims: [
          { kind: 'v', id: 'empty-results-message.top', label: 'Top padding', token: 'padScreen', y1: emptyY - pad, y2: emptyY, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'empty-results-message.line', label: 'Line height', token: 'body 16/24', y1: emptyY, y2: emptyY + 24, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
          { kind: 'h', id: 'empty-results-message.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: emptyY + 24, yb: emptyY + 24, edge: emptyY + 24, side: 'below' },
        ],
      },
      {
        id: 'status-line',
        label: 'Message',
        side: 'end',
        level: at.message,
        x: pad,
        y: msgY,
        w: W - 2 * pad,
        h: 20,
        r: 0,
        anchor: { x: W - pad, y: msgY + 10 },
        paint: unpicked ? { kind: 'text', text: 'Choose a policy first.', size: 14, line: 20, weight: 400, color: v('negative-color') } : none,
        context: ['surface', 'primary'],
        frame: band(footY - 10, btnEnd + 14),
        dims: [
          { kind: 'v', id: 'status-line.top', label: 'Top padding', token: 's3', y1: footY + 1, y2: msgY, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'status-line.line', label: 'Line height', token: 'bodySmall 14/20', y1: msgY, y2: msgY + 20, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
          { kind: 'v', id: 'status-line.under', label: 'Over button', token: 's2', y1: msgY + 20, y2: btnY, xa: pad, xb: pad, edge: pad, side: 'start' },
        ],
      },
      {
        id: 'primary',
        label: 'Save button',
        side: 'end',
        level: at.apply,
        x: pad,
        y: btnY,
        w: W - 2 * pad,
        h: 48,
        r: md,
        anchor: { x: W - pad, y: btnY + 24 },
        paint: {
          kind: 'group',
          bits: [
            { x: pad, y: btnY, w: W - 2 * pad, h: 48, r: md, paint: { kind: 'box', fill: v('brand-primary') } },
            text(pad, btnY + 12, 'Use this policy', 16, 24, 500, v('brand-ink'), { align: 'center', w: W - 2 * pad }),
          ],
        },
        context: ['surface', 'status-line'],
        frame: band(msgY - 10, H + 14),
        dims: [
          { kind: 'v', id: 'primary.height', label: 'Height', token: 'controlH', y1: btnY, y2: btnEnd, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
          { kind: 'v', id: 'primary.bottom', label: 'Bottom padding', token: 's6', y1: btnEnd, y2: H, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'h', id: 'primary.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: btnEnd, yb: btnEnd, edge: H, side: 'below' },
          { kind: 'r', id: 'primary.corner', label: 'Corner', token: 'radius.md', x: pad, y: btnY, r: md },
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
        context: ['surface', 'status-line', 'primary'],
        frame: band(footY - 10, footY + 11),
        dims: [
          { kind: 'h', id: 'footer-line.width', label: 'Full width', x1: 0, x2: W, ya: footY + 1, yb: footY + 1, edge: footY + 1, side: 'below' },
        ],
      },
    ];

    // Back to front, as the spec lists them.
    return pieces;
  },
};

export default selectPanel;
