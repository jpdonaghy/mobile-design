import { none, v, type Bit, type Dim, type Model, type Piece, type Rect, type Solo } from '../exploded-types';

/** The chevrons, as lines on a 24 grid. */
const NEXT = 'M9.5 6.5 15 12l-5.5 5.5';
const BACK = 'M14.5 6.5 9 12l5.5 5.5';

/** The press wash: 6% of the ink over the label. */
const WASH = `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)`;

/** The days on show: the week of Sunday, October 11, 2026, and their names. Today is Monday the
    12th here, where the specimen has Wednesday the 14th: on the 14th the bar, which comes apart
    from the column beside the 15th's, stood level with the 15th's pieces and read as theirs. */
const WEEK = [11, 12, 13, 14, 15, 16, 17];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TODAY = 12;
/** The day whose own pieces come apart: Thursday the 15th, where the range starts. */
const ONE = 15;

/** The week strip at a phone's width, as the "range" variant above shows it: October 15 to 17
    picked, today the 12th (see above), the week label opening the full calendar and Clear at the
    end of the summary. The spec's numbers at the comfortable density. The states are the same strip: the
    week label pressed, the 15th reached by the keyboard, the range run on into next week (its
    band tab shows), and nothing picked yet. Of the seven columns the 15th comes apart; the others
    stay on their plane. */
const weekPicker: Model = {
  id: 'week-picker',
  name: 'Week picker',
  names: [
    { id: 'next-button', label: 'Next', side: 'end' },
    { id: 'week-label', label: 'Week' },
    { id: 'previous-button', label: 'Back' },
    { id: 'focus-ring', label: 'Focus ring', side: 'end' },
    { id: 'navigation-row', label: 'Top row' },
    { id: 'day-number', label: 'Number', side: 'end' },
    { id: 'circle', label: 'Circle', side: 'end' },
    { id: 'day-action', label: 'Day', side: 'end' },
    { id: 'today-bar', label: 'Today' },
    { id: 'weekday-label', label: 'Weekday', side: 'end' },
    { id: 'range-continuation-tab', label: 'Band tab', side: 'end' },
    { id: 'range-band', label: 'Band', side: 'end' },
    { id: 'column', label: 'Column' },
    { id: 'clear', label: 'Clear', side: 'end' },
    { id: 'week-pager', label: 'Pages' },
    { id: 'summary-text', label: 'Summary' },
    { id: 'summary-row', label: 'Summary row' },
  ],
  states: [
    { id: 'range', label: 'Range' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'focused', label: 'Focused' },
    { id: 'runs-on', label: 'Runs on' },
    { id: 'empty', label: 'Nothing picked' },
  ],
  gap: 36,
  shade: 0.35,
  build(env, state) {
    const pressed = state === 'pressed';
    const focused = state === 'focused';
    const empty = state === 'empty';
    // The range: the 15th to the 17th, or on to Tuesday the 20th, past the week's end.
    const runsOn = state === 'runs-on';
    const from = empty ? null : ONE;
    const to = empty ? null : runsOn ? 20 : 17;

    /** Tabular figures: every digit as wide as the face's 4. */
    const tab = (text: string, size: number, weight: number) => env.text(text.replace(/[0-9]/g, '4'), size, weight);

    // Down: the top row, s3, the pages, s3, the summary row. The top row and the summary row are
    // as high as the 48 tap areas of the buttons in them.
    const W = 360;
    const tap = 48;
    const navH = tap;
    const pagerY = navH + 12;
    const weekdayBox = 20;
    const dayY = pagerY + weekdayBox + 4;
    const pagerH = weekdayBox + 4 + tap + 2;
    const sumY = pagerY + pagerH + 12;
    const sumH = tap;
    const H = sumY + sumH;

    // Across the pages: 8 in at each side, seven equal columns.
    const pad = 8;
    const col = (W - 2 * pad) / 7;
    const colX = (i: number) => pad + i * col;
    const mid = (i: number) => colX(i) + col / 2;
    const idx = (d: number) => d - WEEK[0]!;

    // A day: its 48 circle centred in the column, the number centred in it on a 24 line, the
    // today bar 20 by 2, 4 above the circle's foot. The band is 44 high, 2 in from top and foot.
    const circle = tap;
    const circleX = (d: number) => mid(idx(d)) - circle / 2;
    const numberY = dayY + (circle - 24) / 2;
    const numberW = (d: number) => tab(String(d), 16, 500);
    const bandY = dayY + 2;
    const bandH = tap - 4;
    const barW = 20;
    const barH = 2;
    const barY = dayY + circle - 4 - barH;

    // The top row: the arrows' 48 tap areas at the ends, a 36 glyph box and a 20 glyph centred in
    // each; the week's label centred between them, padded 8 across and 4 down, as a text button.
    const box = 36;
    const glyph = 20;
    const nextX = W - tap;
    const weekText = 'Oct 11 – 17';
    const weekW = env.text(weekText, 14, 500) + 16;
    const weekX = (tap + nextX) / 2 - weekW / 2;
    const washY = (navH - 28) / 2;
    const sm = env.radius('sm');

    // The summary row: the summary on the left, s3, then Clear at the end, its label padded 8
    // across in a 48 tap area. The summary's box is centred in the row.
    const clearText = 'Clear';
    const clearLabelW = env.text(clearText, 14, 500);
    const clearW = Math.max(tap, clearLabelW + 16);
    const clearX = W - clearW;
    const sumTextW = clearX - 12;
    const sumTextY = sumY + (sumH - 20) / 2;
    const clearBoxY = sumTextY - 4;
    const summary = empty ? 'Select a date range' : runsOn ? 'Oct 15 – 20' : 'Oct 15 – 17';

    // What each day paints.
    const ends = (d: number) => d === from || d === to;
    const spans = (d: number) => from !== null && to !== null && d > from && d < to;
    const ink = (d: number) => v(ends(d) ? 'selection-on-indicator' : spans(d) ? 'selection-on-range' : 'ink-primary');
    const disc: Solo = { kind: 'box', fill: v('selection-indicator') };
    const numberBit = (d: number): Bit => ({
      x: mid(idx(d)) - numberW(d) / 2,
      y: numberY,
      w: numberW(d),
      h: 24,
      r: 0,
      paint: { kind: 'text', text: String(d), size: 16, line: 24, weight: 500, color: ink(d), align: 'center', tabular: true },
    });
    const circleBit = (d: number): Bit => ({ x: circleX(d), y: dayY, w: circle, h: circle, r: circle / 2, paint: ends(d) ? disc : none });
    const weekdayBit = (d: number): Bit => ({
      x: colX(idx(d)),
      y: pagerY + (weekdayBox - 16) / 2,
      w: col,
      h: 16,
      r: 0,
      paint: { kind: 'text', text: DAYS[idx(d)]!, size: 12, line: 16, weight: 400, color: v('ink-secondary'), align: 'center' },
    });
    const others = WEEK.filter((d) => d !== ONE);

    // The band runs from the middle of the start's circle to the middle of the end's, or on to the
    // last column's edge when the range goes past the week; the tab then carries it through the
    // page inset. With nothing picked it stands where the range would.
    const bandX1 = mid(idx(ONE));
    const bandX2 = runsOn ? colX(6) + col : mid(idx(17));
    const band: Rect = { x: bandX1, y: bandY, w: bandX2 - bandX1, h: bandH };
    const range = v('selection-range');
    const tabX = W - pad;

    const one = idx(ONE);
    const oneCol: Rect = { x: colX(one), y: pagerY, w: col, h: weekdayBox + 4 + tap };
    const oneDay: Rect = { x: colX(one), y: dayY, w: col, h: tap };
    const oneCircle: Rect = { x: circleX(ONE), y: dayY, w: circle, h: circle };
    const oneNumber = numberBit(ONE);
    const oneWeekday = weekdayBit(ONE);
    const seat = { x: mid(one), y: dayY + tap / 2 };
    const t = idx(TODAY);
    const bar: Rect = { x: mid(t) - barW / 2, y: barY, w: barW, h: barH };

    // How far forward each piece stands. The summary row stands lowest, the pages over it and the
    // top row highest, so nothing lifts over a row above it. In the pages: the band and its tab
    // behind, then the columns, on whose plane the other six days lie. The 15th's own pieces rise
    // from it a step each: its weekday, its day, its circle, its number, and the focus ring a full
    // step over the circle it rings. Today's bar rises from its own day, the 12th, to the height
    // of the 15th's number, in the air well to the left of the 15th's pieces.
    const at = {
      row: 0,
      summary: 0.6,
      pager: 1.2,
      band: 1.8,
      tab: 2.2,
      plane: 2.6,
      weekday: 3.2,
      day: 4.6,
      circle: 5.6,
      number: 6.4,
      bar: 6.9,
      ring: 7.6,
      nav: 8.4,
      arrows: 9.0,
      label: 9.6,
    };

    // What the plate frames: the top row, one arrow, the 15th, one column's top, the band's end,
    // the strip's first columns, today's foot, and the summary row.
    const whole: Rect = { x: -10, y: -10, w: W + 20, h: H + 20 };
    const navFrame: Rect = { x: -10, y: -10, w: W + 20, h: navH + 20 };
    const arrowFrame = (x: number): Rect => ({ x: x - 12, y: -12, w: tap + 24, h: tap + 24 });
    // The 15th's day, close enough that the plate shows the 14th and the 16th whole and the 13th
    // and the 17th's circle not at all.
    const dayFrame: Rect = { x: mid(one) - 44, y: dayY - 16, w: 88, h: tap + 32 };
    const sumFrame: Rect = { x: -10, y: sumY - 10, w: W + 20, h: sumH + 20 };

    const arrow = (id: 'previous-button' | 'next-button', x: number, d: string, side: 'start' | 'end'): Piece => {
      const bx = x + (tap - box) / 2;
      const gx = x + (tap - glyph) / 2;
      const dims: Dim[] = [
        side === 'start'
          ? { kind: 'v', id: `${id}.tap`, label: 'Tap area', token: 'standardTapTarget', y1: 0, y2: tap, xa: x, xb: x, edge: x, side: 'start' }
          : { kind: 'v', id: `${id}.tap`, label: 'Tap area', token: 'standardTapTarget', y1: 0, y2: tap, xa: x + tap, xb: x + tap, edge: x + tap, side: 'end' },
        { kind: 'h', id: `${id}.box`, label: 'Glyph box', token: 's7 + s1', x1: bx, x2: bx + box, ya: bx - x, yb: bx - x, edge: 0, side: 'above' },
        { kind: 'h', id: `${id}.glyph`, label: 'Icon', x1: gx, x2: gx + glyph, ya: gx - x + glyph, yb: gx - x + glyph, edge: tap, side: 'below' },
      ];
      return {
        id,
        label: id === 'previous-button' ? 'Back' : 'Next',
        side,
        level: at.arrows,
        x,
        y: 0,
        w: tap,
        h: tap,
        r: 0,
        // At rest the button paints its glyph only; its 36 box, where a press would wash, is drawn
        // as an outline.
        paint: {
          kind: 'group',
          bits: [
            { x: bx, y: (tap - box) / 2, w: box, h: box, r: box / 2, paint: none },
            { x: gx, y: (tap - glyph) / 2, w: glyph, h: glyph, r: 0, paint: { kind: 'icon', d, view: 24, stroke: 2, color: v('ink-primary') } },
          ],
        },
        context: ['navigation-row'],
        frame: arrowFrame(x),
        dims,
      };
    };

    const pieces: Piece[] = [
      {
        id: 'navigation-row',
        label: 'Top row',
        side: 'start',
        level: at.nav,
        x: 0,
        y: 0,
        w: W,
        h: navH,
        r: 0,
        paint: none,
        context: ['previous-button', 'week-label', 'next-button'],
        frame: navFrame,
        dims: [
          { kind: 'h', id: 'navigation-row.width', label: 'Width', token: 'full', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'navigation-row.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: navH, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      arrow('previous-button', 0, BACK, 'start'),
      {
        id: 'week-label',
        label: 'Week',
        side: 'start',
        level: at.label,
        x: weekX,
        y: 0,
        w: weekW,
        h: navH,
        r: 0,
        anchor: { x: weekX, y: washY },
        paint: {
          kind: 'group',
          bits: [
            ...(pressed ? [{ x: weekX, y: washY, w: weekW, h: 28, r: sm, paint: { kind: 'box', fill: WASH } as Solo }] : []),
            { x: weekX + 8, y: washY + 4, w: weekW - 16, h: 20, r: 0, paint: { kind: 'text', text: weekText, size: 14, line: 20, weight: 500, color: v('ink-secondary') } },
          ],
        },
        context: [],
        frame: { x: weekX - 22, y: -6, w: weekW + 44, h: navH + 12 },
        dims: [
          { kind: 'v', id: 'week-label.height', label: 'Height', y1: washY, y2: washY + 28, xa: weekX, xb: weekX, edge: weekX, side: 'start' },
          { kind: 'v', id: 'week-label.top', label: 'Top padding', token: 's1', y1: washY, y2: washY + 4, xa: weekX + weekW, xb: weekX + weekW - 8, edge: weekX + weekW, side: 'end' },
          { kind: 'h', id: 'week-label.side', label: 'Side padding', token: 's2', x1: weekX, x2: weekX + 8, ya: washY + 28, yb: washY + 24, edge: washY + 28, side: 'below' },
          { kind: 'r', id: 'week-label.corner', label: 'Corner', token: 'radius.sm', x: weekX, y: washY, r: sm },
        ],
      },
      arrow('next-button', nextX, NEXT, 'end'),
      {
        id: 'week-pager',
        label: 'Pages',
        side: 'start',
        level: at.pager,
        x: 0,
        y: pagerY,
        w: W,
        h: pagerH,
        r: 0,
        paint: none,
        context: ['navigation-row', 'previous-button', 'week-label', 'next-button', 'range-band', 'column', 'weekday-label', 'circle', 'day-number', 'today-bar', 'summary-row', 'summary-text', 'clear'],
        frame: whole,
        dims: [
          { kind: 'v', id: 'week-pager.height', label: 'Height', y1: pagerY, y2: pagerY + pagerH, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'v', id: 'week-pager.above', label: 'Gap above', token: 's3', y1: navH, y2: pagerY, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'week-pager.below', label: 'Gap below', token: 's3', y1: pagerY + pagerH, y2: sumY, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'range-band',
        label: 'Band',
        side: 'end',
        level: at.band,
        ...band,
        r: 0,
        paint: empty ? none : { kind: 'box', fill: range },
        // The circles and numbers it runs behind; its heights stand past the last column's edge,
        // clear of the end's circle.
        context: ['column', 'circle', 'day-number'],
        frame: { x: colX(one) - 6, y: dayY - 14, w: 158, h: tap + 28 },
        dims: [
          { kind: 'v', id: 'range-band.height', label: 'Height', token: 'standardTapTarget − s1', y1: bandY, y2: bandY + bandH, xa: colX(6) + col, xb: colX(6) + col, edge: colX(6) + col, side: 'end' },
          { kind: 'v', id: 'range-band.inset', label: 'Top inset', y1: dayY, y2: bandY, xa: colX(6) + col, xb: colX(6) + col, edge: colX(6) + col, side: 'end', level: 1 },
          { kind: 'h', id: 'range-band.half', label: 'From the middle', token: 'half a column', x1: bandX1, x2: colX(one) + col, ya: bandY, yb: bandY, edge: dayY, side: 'above' },
        ],
      },
      {
        id: 'range-continuation-tab',
        label: 'Band tab',
        side: 'end',
        level: at.tab,
        x: tabX,
        y: bandY,
        w: pad,
        h: bandH,
        r: 0,
        paint: runsOn ? { kind: 'box', fill: range } : none,
        context: ['range-band', 'column', 'day-number'],
        frame: { x: colX(6) - 10, y: dayY - 18, w: W - colX(6) + 22, h: tap + 36 },
        dims: [
          { kind: 'h', id: 'range-continuation-tab.width', label: 'Width', token: 's2', x1: tabX, x2: W, ya: bandY + bandH, yb: bandY + bandH, edge: dayY + tap, side: 'below' },
          { kind: 'v', id: 'range-continuation-tab.height', label: 'Height', token: 'standardTapTarget − s1', y1: bandY, y2: bandY + bandH, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        id: 'column',
        label: 'Column',
        side: 'start',
        level: at.plane,
        x: pad,
        y: pagerY,
        w: W - 2 * pad,
        h: oneCol.h,
        r: 0,
        anchor: { x: pad, y: pagerY },
        paint: { kind: 'group', each: true, bits: WEEK.map((_, i) => ({ x: colX(i), y: pagerY, w: col, h: oneCol.h, r: 0, paint: none })) },
        context: ['weekday-label', 'day-number'],
        frame: { x: -12, y: pagerY - 12, w: colX(2) + 4 + 12, h: oneCol.h + 26 },
        dims: [
          { kind: 'h', id: 'column.width', label: 'Width', token: 'a seventh', x1: pad, x2: pad + col, ya: pagerY, yb: pagerY, edge: pagerY, side: 'above' },
          { kind: 'v', id: 'column.height', label: 'Height', y1: pagerY, y2: pagerY + oneCol.h, xa: pad, xb: pad, edge: 0, side: 'start' },
          { kind: 'h', id: 'column.pad', label: 'Side padding', token: 's2', x1: 0, x2: pad, ya: pagerY + oneCol.h, yb: pagerY + oneCol.h, edge: pagerY + oneCol.h, side: 'below' },
        ],
      },
      {
        id: 'weekday-label',
        label: 'Weekday',
        side: 'end',
        level: at.weekday,
        x: colX(one),
        y: pagerY,
        w: col,
        h: weekdayBox,
        r: 0,
        paint: { kind: 'group', each: true, bits: [oneWeekday] },
        rest: { level: at.plane, bits: others.map(weekdayBit) },
        seat: { x: mid(one), y: pagerY + weekdayBox / 2 },
        // Over its own day's box; the circles stay off this plate.
        context: ['column', 'day-action'],
        frame: { x: colX(one) - 12, y: pagerY - 10, w: col + 24, h: weekdayBox + 4 + tap + 18 },
        dims: [
          { kind: 'v', id: 'weekday-label.box', label: 'Box', token: 's5', y1: pagerY, y2: pagerY + weekdayBox, xa: colX(one), xb: colX(one), edge: colX(one), side: 'start' },
          { kind: 'v', id: 'weekday-label.line', label: 'Line height', token: 'weekday 12/16', y1: oneWeekday.y, y2: oneWeekday.y + 16, xa: colX(one) + col, xb: colX(one) + col, edge: colX(one) + col, side: 'end' },
          { kind: 'v', id: 'weekday-label.gap', label: 'To the day', token: 's1', y1: pagerY + weekdayBox, y2: dayY, xa: colX(one) + col, xb: colX(one) + col, edge: colX(one) + col, side: 'end', level: 1 },
        ],
      },
      {
        id: 'day-action',
        label: 'Day',
        side: 'end',
        level: at.day,
        ...oneDay,
        r: 0,
        paint: none,
        context: ['column', 'circle', 'day-number'],
        frame: dayFrame,
        dims: [
          { kind: 'v', id: 'day-action.height', label: 'Height', token: 'standardTapTarget', y1: dayY, y2: dayY + tap, xa: colX(one), xb: colX(one), edge: colX(one), side: 'start' },
          { kind: 'h', id: 'day-action.width', label: 'Width', token: 'a seventh', x1: colX(one), x2: colX(one) + col, ya: dayY + tap, yb: dayY + tap, edge: dayY + tap, side: 'below' },
        ],
      },
      {
        id: 'circle',
        label: 'Circle',
        side: 'end',
        level: at.circle,
        ...oneCircle,
        r: circle / 2,
        paint: { kind: 'group', each: true, bits: [circleBit(ONE)] },
        rest: { level: at.plane, bits: others.filter((d) => ends(d)).map(circleBit) },
        seat,
        context: ['day-action', 'range-band', 'day-number'],
        frame: dayFrame,
        dims: [
          { kind: 'h', id: 'circle.width', label: 'Width', token: 'standardTapTarget', x1: oneCircle.x, x2: oneCircle.x + circle, ya: dayY, yb: dayY, edge: dayY, side: 'above' },
          { kind: 'v', id: 'circle.height', label: 'Height', token: 'standardTapTarget', y1: dayY, y2: dayY + circle, xa: oneCircle.x, xb: oneCircle.x, edge: oneCircle.x, side: 'start' },
          { kind: 'r', id: 'circle.corner', label: 'Corner', token: 'radius.pill', x: oneCircle.x, y: dayY, r: circle / 2 },
        ],
      },
      {
        id: 'day-number',
        label: 'Number',
        side: 'end',
        level: at.number,
        x: oneNumber.x,
        y: oneNumber.y,
        w: oneNumber.w,
        h: oneNumber.h,
        r: 0,
        paint: { kind: 'group', each: true, bits: [oneNumber] },
        rest: { level: at.plane, bits: others.map(numberBit) },
        seat,
        context: ['circle', 'range-band', 'day-action'],
        frame: dayFrame,
        dims: [
          { kind: 'v', id: 'day-number.line', label: 'Line height', token: 'label 16/24', y1: numberY, y2: numberY + 24, xa: oneCircle.x, xb: oneCircle.x, edge: oneCircle.x, side: 'start' },
          { kind: 'h', id: 'day-number.box', label: 'Centred in', x1: oneCircle.x, x2: oneCircle.x + circle, ya: dayY + circle, yb: dayY + circle, edge: dayY + circle, side: 'below' },
        ],
      },
      {
        id: 'today-bar',
        label: 'Today',
        side: 'start',
        level: at.bar,
        ...bar,
        r: barH / 2,
        // One day is today: the bar is its own piece, and nothing is left on the plane.
        paint: { kind: 'group', each: true, bits: [{ ...bar, r: barH / 2, paint: { kind: 'box', fill: v('ink-primary') } }] },
        rest: { level: at.plane, bits: [] },
        seat: { x: mid(t), y: barY + barH / 2 },
        // Close on today's foot, so the days either side are out of the plate.
        context: ['column', 'day-number'],
        frame: { x: mid(t) - 20, y: numberY, w: 40, h: 40 },
        dims: [
          { kind: 'h', id: 'today-bar.width', label: 'Width', token: 's5', x1: bar.x, x2: bar.x + barW, ya: barY + barH, yb: barY + barH, edge: dayY + tap, side: 'below' },
          { kind: 'v', id: 'today-bar.height', label: 'Height', y1: barY, y2: barY + barH, xa: bar.x, xb: bar.x, edge: bar.x, side: 'start' },
          { kind: 'v', id: 'today-bar.lift', label: 'Above the foot', token: 's1', y1: barY + barH, y2: dayY + tap, xa: bar.x + barW, xb: bar.x + barW, edge: bar.x + barW, side: 'end' },
        ],
      },
      {
        id: 'focus-ring',
        label: 'Focus ring',
        side: 'end',
        level: at.ring,
        ...oneCircle,
        r: circle / 2,
        paint: focused ? { kind: 'box', ring: { w: 1, color: v('selection-on-indicator') } } : none,
        context: ['circle', 'day-number', 'range-band'],
        frame: dayFrame,
        dims: [
          { kind: 'h', id: 'focus-ring.width', label: 'Width', token: 'standardTapTarget', x1: oneCircle.x, x2: oneCircle.x + circle, ya: dayY, yb: dayY, edge: dayY, side: 'above' },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', x1: oneCircle.x, x2: oneCircle.x + 1, y: dayY + circle / 2 },
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', token: 'radius.pill', x: oneCircle.x, y: dayY, r: circle / 2 },
        ],
      },
      {
        id: 'summary-row',
        label: 'Summary row',
        side: 'start',
        level: at.row,
        x: 0,
        y: sumY,
        w: W,
        h: sumH,
        r: 0,
        paint: none,
        context: ['summary-text', 'clear'],
        frame: sumFrame,
        dims: [
          { kind: 'h', id: 'summary-row.width', label: 'Width', token: 'full', x1: 0, x2: W, ya: sumY + sumH, yb: sumY + sumH, edge: sumY + sumH, side: 'below' },
          { kind: 'v', id: 'summary-row.height', label: 'Height', y1: sumY, y2: sumY + sumH, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'summary-text',
        label: 'Summary',
        side: 'start',
        level: at.summary,
        x: 0,
        y: sumTextY,
        w: sumTextW,
        h: 20,
        r: 0,
        // Its box takes the row up to the gap before Clear; the words start at its start.
        paint: {
          kind: 'group',
          bits: [
            { x: 0, y: sumTextY, w: sumTextW, h: 20, r: 0, paint: none },
            { x: 0, y: sumTextY, w: env.text(summary, 14, 400), h: 20, r: 0, paint: { kind: 'text', text: summary, size: 14, line: 20, weight: 400, color: v('ink-secondary') } },
          ],
        },
        context: ['summary-row', 'clear'],
        frame: sumFrame,
        dims: [
          { kind: 'v', id: 'summary-text.line', label: 'Line height', token: 'bodySmall 14/20', y1: sumTextY, y2: sumTextY + 20, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'summary-text.gap', label: 'Gap to Clear', token: 's3', x1: sumTextW, x2: clearX, ya: sumTextY + 20, yb: clearBoxY + 28, edge: sumY + sumH, side: 'below' },
        ],
      },
      {
        id: 'clear',
        label: 'Clear',
        side: 'end',
        level: at.summary,
        x: clearX,
        y: sumY,
        w: clearW,
        h: sumH,
        r: 0,
        // A text button drawn whole: its label, and the 28 high box a press would wash, as an
        // outline. Before the first day is picked it keeps its place and paints nothing.
        paint: empty
          ? none
          : {
              kind: 'group',
              bits: [
                { x: clearX, y: clearBoxY, w: clearW, h: 28, r: sm, paint: none },
                { x: clearX + 8, y: sumTextY, w: clearLabelW, h: 20, r: 0, paint: { kind: 'text', text: clearText, size: 14, line: 20, weight: 500, color: v('ink-secondary') } },
              ],
            },
        context: ['summary-row'],
        frame: { x: clearX - 30, y: sumY - 10, w: clearW + 42, h: sumH + 20 },
        dims: [
          { kind: 'v', id: 'clear.tap', label: 'Tap area', token: 'standardTapTarget', y1: sumY, y2: sumY + sumH, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'v', id: 'clear.height', label: 'Height', y1: clearBoxY, y2: clearBoxY + 28, xa: clearX, xb: clearX, edge: clearX, side: 'start' },
          { kind: 'v', id: 'clear.line', label: 'Line height', token: 'labelSmall 14/20', y1: sumTextY, y2: sumTextY + 20, xa: clearX, xb: clearX, edge: clearX, side: 'start', level: 1 },
          { kind: 'h', id: 'clear.side', label: 'Side padding', token: 's2', x1: clearX, x2: clearX + 8, ya: clearBoxY + 28, yb: sumTextY + 20, edge: sumY + sumH, side: 'below' },
        ],
      },
    ];
    return pieces;
  },
};

export default weekPicker;
