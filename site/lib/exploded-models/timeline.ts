import { none, v, type Bit, type Model, type Paint, type Piece, type Rect, type Solo } from '../exploded-types';

/** The chevron, as a line on a 24 grid. */
const CHEVRON = 'M9.5 6.5 15 12l-5.5 5.5';

/** A share of a token, as the press wash is written. */
const share = (name: string, pct: number) => `color-mix(in srgb, ${v(name)} ${pct}%, transparent)`;

/** Two days of hours under a month heading, at a phone's width (390, as the live view gives it),
    with a strip after them for the days left out: the spec's numbers at the comfortable density.
    The second day has two entries with a line between them, and its last entry carries every
    piece an entry can hold: a title with a badge after it, the range under it, a note under that,
    the value and the chevron. That entry and the day that holds it come apart; the first day, with
    its date block, and the second day's first entry stay flat on one plane. The timeline has no
    surface of its own. The states press that entry, focus it, and empty the timeline, where only
    the label shows. */
const timeline: Model = {
  id: 'timeline',
  name: 'Timeline',
  names: [
    { id: 'month-heading', label: 'Month' },
    { id: 'date-anchor', label: 'Date' },
    { id: 'title', label: 'Title' },
    { id: 'subtitle', label: 'Subtitle' },
    { id: 'metadata', label: 'Metadata' },
    { id: 'entry-column', label: 'Entries' },
    { id: 'day-row', label: 'Day' },
    { id: 'band-title', label: 'Band title' },
    { id: 'band-description', label: 'Band text' },
    { id: 'band', label: 'Band' },
    { id: 'empty-label', label: 'Empty label', side: 'end' },
    { id: 'day-hairline', label: 'Day line', side: 'end' },
    { id: 'entry-hairline', label: 'Entry line', side: 'end' },
    { id: 'badge', label: 'Badge', side: 'end' },
    { id: 'trailing-icon', label: 'Icon', side: 'end' },
    { id: 'value', label: 'Value', side: 'end' },
    { id: 'trailing-icon-slot', label: 'Icon slot', side: 'end' },
    { id: 'focus-ring', label: 'Focus ring', side: 'end' },
    { id: 'press-layer', label: 'Press layer', side: 'end' },
    { id: 'entry', label: 'Entry', side: 'end' },
  ],
  gap: 36,
  // No surface of its own: a whole shadow would be a dark slab under its text.
  shade: 0.3,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'focused', label: 'Focused' },
    { id: 'empty', label: 'Empty' },
  ],
  build(env, state) {
    const pressed = state === 'pressed';
    const focused = state === 'focused';
    const empty = state === 'empty';
    /** With no days, nothing but the empty label paints. */
    const shown = (paint: Solo): Solo => (empty ? none : paint);

    /** Tabular figures: every digit as wide as the face's 4. */
    const tab = (text: string, size: number, weight: number) => env.text(text.replace(/[0-9]/g, '4'), size, weight);

    // Across: the gutter, the 48 date block, 12, then the entry column to the gutter at the end.
    // In an entry, from the end: the 12 icon slot, 12, the value, 12, and the text before it.
    const W = 390;
    const pad = 20;
    const s1 = 4;
    const s2 = 8;
    const s3 = 12;
    const blockW = 48;
    const blockH = 50;
    const colX = pad + blockW + s3;
    const colEnd = W - pad;
    const colW = colEnd - colX;
    const slot = 12;
    const icon = 26;
    const slotX = colEnd - slot;
    const iconX = colEnd - icon;
    const valueEnd = slotX - s3;
    const md = env.radius('md');
    const sm = env.radius('sm');

    // Down: the month heading at its floor of 44, with no air of its own above or below (the
    // first entry's padding stands for it). An entry is 12, its lines, 12, and never less than
    // 68; the date block stands 9 down, centred in that least height. A day's last line follows
    // it, except after the last day. The band is 12, two lines 4 apart, 12. The 8 of air the
    // timeline keeps under its last day or band paints nothing and is not drawn.
    const headH = 44;
    const gapList = 12;
    const least = 68;
    const anchorTop = (least - blockH) / 2;
    const line = 24;
    const small = 20;
    const meta = 16;
    const half = s1 / 2;
    const plain = gapList + line + half + small + gapList;
    const rich = gapList + line + half + small + s1 + meta + gapList;

    const dayA = headH;
    const e1 = dayA;
    const dayLineY = e1 + plain;
    const dayB = dayLineY + 1;
    const e2 = dayB;
    const entryLineY = e2 + plain;
    const e3 = entryLineY + 1;
    const dayBEnd = e3 + rich;
    const bandY = dayBEnd;
    const bandTitleY = bandY + s3;
    const bandTextY = bandTitleY + small + s1;
    const bandH = s3 + small + s1 + small + s3;

    // The entry that comes apart: its lines from the top, and the value and the icon centred on it.
    const titleY = e3 + gapList;
    const subY = titleY + line + half;
    const metaY = subY + small + s1;
    const pill = 18;
    const badgeY = titleY + (line - pill) / 2;
    const valueY = e3 + (rich - line) / 2;
    const iconY = e3 + (rich - icon) / 2;
    const anchorAY = dayA + anchorTop;
    const anchorBY = dayB + anchorTop;

    // The words: the timecard's own, with its first day under the month it opens.
    const month = 'May 2026';
    const monthW = env.text(month, 16, 500);
    const titleText = 'Afternoon shift';
    const titleW = env.text(titleText, 16, 700, -0.16);
    const badgeText = 'Missing punch';
    const badgeW = s2 + env.text(badgeText, 12, 500) + s2;
    const badgeX = colX + titleW + s2;
    const subText = '1:15 PM–5:45 PM';
    const subW = tab(subText, 14, 400);
    const metaText = 'Break not recorded';
    const metaW = tab(metaText, 12, 400);
    const valueText = '—';
    const valueW = env.text(valueText, 16, 500);
    const valueX = valueEnd - valueW;
    const emptyText = 'No hours this week';
    const emptyW = env.text(emptyText, 14, 400);
    const emptyX = (W - emptyW) / 2;
    const emptyY = 16;
    const emptyH = emptyY + small + emptyY;
    const bandTitle = 'Wed 20 to Thu 21';
    const bandText = 'Two regular days, 8:00 each.';
    const bandTitleW = env.text(bandTitle, 14, 700);
    const bandTextW = tab(bandText, 14, 400);

    // The others, which stay flat: the first day's one entry and the second day's first.
    const others = [
      { y: e1, title: 'Hours worked', sub: '8:58 AM–5:31 PM', value: '8:33' },
      { y: e2, title: 'Morning shift', sub: '9:02 AM–12:30 PM', value: '3:28' },
    ];

    const text = (value: string, size: number, height: number, weight: number, color: string, extra: Partial<Extract<Solo, { kind: 'text' }>> = {}): Solo =>
      shown({ kind: 'text', text: value, size, line: height, weight, color: v(color), ...extra });
    const titleOf = (value: string, y: number): Bit => ({
      x: colX,
      y: y + gapList,
      w: env.text(value, 16, 700, -0.16),
      h: line,
      r: 0,
      paint: text(value, 16, line, 700, 'ink-primary', { track: -0.16 }),
    });
    const subOf = (value: string, y: number): Bit => ({
      x: colX,
      y: y + gapList + line + half,
      w: tab(value, 14, 400),
      h: small,
      r: 0,
      paint: text(value, 14, small, 400, 'ink-secondary', { tabular: true }),
    });
    const valueOf = (value: string, y: number): Bit => {
      const w = tab(value, 16, 700);
      return { x: valueEnd - w, y: y + (plain - line) / 2, w, h: line, r: 0, paint: text(value, 16, line, 700, 'ink-primary', { tabular: true }) };
    };
    const iconOf = (y: number): Bit => ({
      x: iconX,
      y: y + (plain - icon) / 2,
      w: icon,
      h: icon,
      r: 0,
      paint: shown({ kind: 'icon', d: CHEVRON, view: 24, stroke: 2, color: v('ink-quaternary') }),
    });

    /** A date block drawn whole: its well, the weekday over the day, and the warning dot with its
        ring of paper when the day needs a fix. */
    const block = (y: number, dow: string, date: string, attention: boolean): Bit[] => {
      const dowW = env.text(dow, 12, 500);
      const dateW = tab(date, 20, 500);
      const top = y + (blockH - 12.6 - 21) / 2;
      const ink = v('ink-secondary');
      const bits: Bit[] = [
        { x: pad, y, w: blockW, h: blockH, r: md, paint: { kind: 'box', fill: v('surfaces-surface2') } },
        { x: pad + (blockW - dowW) / 2, y: top, w: dowW, h: 12.6, r: 0, paint: { kind: 'text', text: dow, size: 12, line: 12.6, weight: 500, color: ink, align: 'center' } },
        { x: pad + (blockW - dateW) / 2, y: top + 12.6, w: dateW, h: 21, r: 0, paint: { kind: 'text', text: date, size: 20, line: 21, weight: 500, color: ink, align: 'center', tabular: true } },
      ];
      if (attention) {
        const dotX = pad + blockW - 6;
        bits.push(
          { x: dotX - 2, y: y - 2, w: 10, h: 10, r: 5, paint: { kind: 'box', fill: v('surfaces-paper') } },
          { x: dotX, y, w: 6, h: 6, r: 3, paint: { kind: 'box', fill: v('warning-color') } },
        );
      }
      return empty ? bits.map((bit) => ({ ...bit, paint: none })) : bits;
    };
    const anchorA = block(anchorAY, 'Mon', '18', false);
    const anchorB = block(anchorBY, 'Tue', '19', true);

    const badgePaint: Paint = empty
      ? none
      : {
          kind: 'group',
          bits: [
            { x: badgeX, y: badgeY, w: badgeW, h: pill, r: pill / 2, paint: { kind: 'box', fill: v('warning-soft') } },
            { x: badgeX, y: badgeY, w: badgeW, h: pill, r: pill / 2, paint: { kind: 'text', text: badgeText, size: 12, line: pill, weight: 500, align: 'center', color: v('warning-color') } },
          ],
        };
    const monthPaint: Paint = empty
      ? none
      : {
          kind: 'group',
          bits: [
            { x: 0, y: 0, w: W, h: headH, r: 0, paint: none },
            { x: pad, y: (headH - line) / 2, w: monthW, h: line, r: 0, paint: { kind: 'text', text: month, size: 16, line, weight: 500, color: v('ink-secondary') } },
          ],
        };

    // The focus ring: 2 wide, 2 out from the entry, its corners that much rounder.
    const out = 4;
    const ring: Rect = { x: colX - out, y: e3 - out, w: colW + 2 * out, h: rich + 2 * out };

    // How far forward each piece stands. The band lies on the floor at the foot, its two lines over
    // it. Over the band, the day that holds the entry, its column, the entry, its press layer and
    // the ring round it, half a level apart. The entry's lines stand well over the ring, the top
    // line highest: lower, a line would lie across the top edge of the ring, the entry or the
    // column under it. At the end the slot stands half a level over the ring, inside its edges, and
    // the value and the icon over it, each clear of the ring's corner and apart from the slot, so
    // their names' lines never meet the slot's. The line above the entry and the flat plane of
    // what came before stand higher still, as they are higher on the page, and the month heading
    // stands over all of that. The empty label stands clear over the heading, its strip's foot
    // above the heading's top edge.
    // The second day's date block lies on that plane, beside its first entry and under the first
    // day's block.
    const at = {
      band: 0,
      bandText: 0.6,
      bandTitle: 1.05,
      day: 1.45,
      column: 1.95,
      entry: 2.45,
      press: 2.95,
      ring: 3.45,
      slot: 4,
      value: 4.55,
      icon: 5,
      meta: 5.15,
      sub: 5.55,
      title: 5.95,
      entryLine: 6.4,
      plane: 6.85,
      anchor: 6.85,
      month: 7.65,
      empty: 8.85,
    };

    const dayFrame: Rect = { x: -10, y: dayB - 12, w: W + 20, h: dayBEnd - dayB + 24 };
    const entryFrame: Rect = { x: colX - 18, y: e3 - 14, w: colW + 36, h: rich + 28 };
    const textFrame: Rect = { x: colX - 36, y: e3 - 4, w: badgeX + badgeW - colX + 70, h: rich + 8 };
    // The end of the entry, low enough that the other entries' values and icons, which the plate
    // draws under these, stay out of it.
    const endFrame: Rect = { x: valueX - 30, y: e3 + 18, w: W - valueX + 38, h: 72 };
    const bandFrame: Rect = { x: -10, y: bandY - 14, w: W + 20, h: bandH + 28 };
    /** A line's start, from the screen's edge past the date block: close enough that the 1 px line
        reads, with the date blocks over and under it whole. */
    const lineFrame = (y: number): Rect => ({ x: -12, y: y - 24, w: colX + 32, h: 48 });

    const content = ['date-anchor', 'title', 'badge', 'subtitle', 'metadata', 'value', 'trailing-icon', 'entry-hairline'];

    const pieces: Piece[] = [
      {
        id: 'band',
        label: 'Band',
        side: 'start',
        level: at.band,
        x: 0,
        y: bandY,
        w: W,
        h: bandH,
        r: 0,
        // Its own corner and its text's stand together on the page: its line ends at its foot.
        anchor: { x: 0, y: bandY + bandH },
        ground: true,
        paint: shown({ kind: 'box', fill: v('surfaces-surface2') }),
        // Its fill would cover its lines on the plate: they have plates of their own, with the
        // padding drawn to the words.
        context: [],
        frame: bandFrame,
        dims: [
          { kind: 'h', id: 'band.width', label: 'Width', token: 'full width', x1: 0, x2: W, ya: bandY, yb: bandY, edge: bandY, side: 'above' },
          { kind: 'v', id: 'band.height', label: 'Height', y1: bandY, y2: bandY + bandH, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        id: 'band-title',
        label: 'Band title',
        side: 'start',
        level: at.bandTitle,
        x: pad,
        y: bandTitleY,
        w: bandTitleW,
        h: small,
        r: 0,
        paint: text(bandTitle, 14, small, 700, 'ink-secondary'),
        context: ['band', 'band-description'],
        frame: bandFrame,
        dims: [
          { kind: 'v', id: 'band-title.line', label: 'Line height', token: 'bodySmall 14/20', y1: bandTitleY, y2: bandTitleY + small, xa: pad, xb: pad, edge: 0, side: 'start' },
          { kind: 'v', id: 'band-title.top', label: 'Top padding', token: 's3', y1: bandY, y2: bandTitleY, xa: pad + bandTitleW, xb: pad + bandTitleW, edge: pad + bandTextW, side: 'end' },
          { kind: 'h', id: 'band-title.pad', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: bandY, yb: bandTitleY, edge: bandY, side: 'above' },
        ],
      },
      {
        id: 'band-description',
        label: 'Band text',
        side: 'start',
        level: at.bandText,
        x: pad,
        y: bandTextY,
        w: bandTextW,
        h: small,
        r: 0,
        anchor: { x: pad, y: bandTextY + small / 2 },
        paint: text(bandText, 14, small, 400, 'ink-secondary'),
        context: ['band', 'band-title'],
        frame: bandFrame,
        dims: [
          { kind: 'v', id: 'band-description.line', label: 'Line height', token: 'bodySmall 14/20', y1: bandTextY, y2: bandTextY + small, xa: pad, xb: pad, edge: 0, side: 'start' },
          { kind: 'v', id: 'band-description.gap', label: 'Gap', token: 's1', y1: bandTitleY + small, y2: bandTextY, xa: pad + bandTitleW, xb: pad + bandTextW, edge: pad + bandTextW, side: 'end' },
          { kind: 'v', id: 'band-description.bottom', label: 'Bottom padding', token: 's3', y1: bandTextY + small, y2: bandY + bandH, xa: pad + bandTextW, xb: pad + bandTextW, edge: pad + bandTextW, side: 'end', level: 1 },
        ],
      },
      {
        id: 'month-heading',
        label: 'Month',
        side: 'start',
        level: at.month,
        x: 0,
        y: 0,
        w: W,
        h: headH,
        r: 0,
        anchor: { x: pad, y: (headH - line) / 2 },
        paint: monthPaint,
        context: [],
        frame: { x: -10, y: -14, w: W + 20, h: headH + 28 },
        dims: [
          { kind: 'v', id: 'month-heading.height', label: 'Height', token: 'touchTarget', y1: 0, y2: headH, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'month-heading.pad', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: headH, yb: (headH + line) / 2, edge: headH, side: 'below' },
          { kind: 'v', id: 'month-heading.line', label: 'Line height', token: 'heading3 16/24', y1: (headH - line) / 2, y2: (headH + line) / 2, xa: pad + monthW, xb: pad + monthW, edge: pad + monthW, side: 'end' },
        ],
      },
      {
        id: 'day-row',
        label: 'Day',
        side: 'start',
        level: at.day,
        x: 0,
        y: dayB,
        w: W,
        h: dayBEnd - dayB,
        r: 0,
        paint: none,
        context: content,
        frame: dayFrame,
        dims: [
          { kind: 'h', id: 'day-row.start', label: 'Start padding', token: 'padScreen', x1: 0, x2: pad, ya: dayBEnd, yb: anchorBY + blockH, edge: dayBEnd, side: 'below' },
          { kind: 'h', id: 'day-row.end', label: 'End padding', token: 'padScreen', x1: colEnd, x2: W, ya: dayBEnd, yb: dayBEnd, edge: dayBEnd, side: 'below' },
        ],
      },
      {
        id: 'date-anchor',
        label: 'Date',
        side: 'start',
        level: at.anchor,
        x: pad,
        y: anchorBY,
        w: blockW,
        h: blockH,
        r: md,
        paint: empty ? none : { kind: 'group', bits: anchorB },
        rest: { level: at.plane, bits: anchorA },
        // The first day's block, under it on the plate, is framed whole.
        context: ['day-row'],
        frame: { x: -12, y: dayA - 2, w: colX + 40, h: anchorBY + blockH + 22 - dayA },
        dims: [
          { kind: 'h', id: 'date-anchor.width', label: 'Width', x1: pad, x2: pad + blockW, ya: anchorBY + blockH, yb: anchorBY + blockH, edge: anchorBY + blockH, side: 'below' },
          { kind: 'v', id: 'date-anchor.height', label: 'Height', y1: anchorBY, y2: anchorBY + blockH, xa: pad, xb: pad, edge: 0, side: 'start' },
          { kind: 'v', id: 'date-anchor.top', label: 'Top offset', y1: dayB, y2: anchorBY, xa: pad + blockW, xb: pad + blockW, edge: pad + blockW, side: 'end' },
          { kind: 'h', id: 'date-anchor.gap', label: 'Gap', token: 's3', x1: pad + blockW, x2: colX, ya: anchorBY + blockH, yb: anchorBY + blockH, edge: anchorBY + blockH, side: 'below', level: 1 },
        ],
      },
      {
        id: 'entry-column',
        label: 'Entries',
        side: 'start',
        level: at.column,
        x: colX,
        y: dayB,
        w: colW,
        h: dayBEnd - dayB,
        r: 0,
        paint: none,
        context: ['date-anchor', 'title', 'badge', 'subtitle', 'metadata', 'value', 'trailing-icon', 'entry-hairline'],
        frame: dayFrame,
        dims: [
          { kind: 'h', id: 'entry-column.gap', label: 'Gap', token: 's3', x1: pad + blockW, x2: colX, ya: anchorBY + blockH, yb: dayBEnd, edge: dayBEnd, side: 'below' },
          { kind: 'h', id: 'entry-column.width', label: 'Width', x1: colX, x2: colEnd, ya: dayBEnd, yb: dayBEnd, edge: dayBEnd, side: 'below', level: 1 },
        ],
      },
      {
        id: 'entry',
        label: 'Entry',
        side: 'end',
        level: at.entry,
        x: colX,
        y: e3,
        w: colW,
        h: rich,
        r: 0,
        paint: none,
        context: ['title', 'badge', 'subtitle', 'metadata', 'value', 'trailing-icon'],
        frame: entryFrame,
        dims: [
          { kind: 'v', id: 'entry.top', label: 'Top padding', token: 'gapList', y1: e3, y2: titleY, xa: colX, xb: colX, edge: colX, side: 'start' },
          { kind: 'v', id: 'entry.bottom', label: 'Bottom padding', token: 'gapList', y1: metaY + meta, y2: e3 + rich, xa: colX, xb: colX, edge: colX, side: 'start' },
          // Its least height, 68, is no edge of this entry, which its three lines make taller.
          { kind: 'v', id: 'entry.height', label: 'Height', y1: e3, y2: e3 + rich, xa: colEnd, xb: colEnd, edge: colEnd, side: 'end' },
          { kind: 'h', id: 'entry.width', label: 'Width', x1: colX, x2: colEnd, ya: e3 + rich, yb: e3 + rich, edge: e3 + rich, side: 'below' },
        ],
      },
      {
        id: 'press-layer',
        label: 'Press layer',
        side: 'end',
        level: at.press,
        x: colX,
        y: e3,
        w: colW,
        h: rich,
        r: sm,
        paint: pressed ? { kind: 'box', fill: share('ink-primary', 6) } : none,
        context: ['title', 'badge', 'subtitle', 'metadata', 'value', 'trailing-icon'],
        frame: entryFrame,
        dims: [
          { kind: 'h', id: 'press-layer.width', label: 'Width', x1: colX, x2: colEnd, ya: e3 + rich, yb: e3 + rich, edge: e3 + rich, side: 'below' },
          { kind: 'v', id: 'press-layer.height', label: 'Height', y1: e3, y2: e3 + rich, xa: colEnd, xb: colEnd, edge: colEnd, side: 'end' },
          { kind: 'r', id: 'press-layer.corner', label: 'Corner', token: 'radius.sm', x: colX, y: e3, r: sm },
        ],
      },
      {
        id: 'focus-ring',
        label: 'Focus ring',
        side: 'end',
        level: at.ring,
        ...ring,
        r: sm + out,
        paint: focused ? { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } } : none,
        context: ['press-layer'],
        frame: { x: ring.x - 14, y: ring.y - 12, w: 60, h: 56 },
        dims: [
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', x: ring.x, y: ring.y, r: sm + out },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', token: 's1 / 2', x1: ring.x, x2: ring.x + 2, y: e3 + 24 },
          { kind: 'in', id: 'focus-ring.gap', label: 'Gap', token: 's1 / 2', x1: ring.x + 2, x2: colX, y: e3 + 34 },
        ],
      },
      {
        id: 'title',
        label: 'Title',
        side: 'start',
        level: at.title,
        x: colX,
        y: titleY,
        w: titleW,
        h: line,
        r: 0,
        paint: { kind: 'group', bits: [titleOf(titleText, e3)] },
        rest: { level: at.plane, bits: others.map((o) => titleOf(o.title, o.y)) },
        context: ['badge', 'subtitle', 'entry'],
        frame: textFrame,
        dims: [
          { kind: 'v', id: 'title.line', label: 'Line height', token: 'body 16/24', y1: titleY, y2: titleY + line, xa: colX, xb: colX, edge: colX, side: 'start' },
          { kind: 'v', id: 'title.top', label: 'Top padding', token: 'gapList', y1: e3, y2: titleY, xa: colX, xb: colX, edge: colX, side: 'start', level: 1 },
        ],
      },
      {
        id: 'badge',
        label: 'Badge',
        side: 'end',
        level: at.title,
        x: badgeX,
        y: badgeY,
        w: badgeW,
        h: pill,
        r: pill / 2,
        anchor: { x: badgeX + badgeW, y: badgeY },
        paint: badgePaint,
        context: ['title', 'subtitle'],
        frame: textFrame,
        dims: [
          { kind: 'h', id: 'badge.gap', label: 'Gap', token: 's2', x1: colX + titleW, x2: badgeX, ya: titleY, yb: badgeY, edge: titleY, side: 'above' },
          { kind: 'v', id: 'badge.height', label: 'Height', y1: badgeY, y2: badgeY + pill, xa: badgeX + badgeW, xb: badgeX + badgeW, edge: badgeX + badgeW, side: 'end' },
        ],
      },
      {
        id: 'subtitle',
        label: 'Subtitle',
        side: 'start',
        level: at.sub,
        x: colX,
        y: subY,
        w: subW,
        h: small,
        r: 0,
        paint: { kind: 'group', bits: [subOf(subText, e3)] },
        rest: { level: at.plane, bits: others.map((o) => subOf(o.sub, o.y)) },
        context: ['title', 'badge', 'metadata'],
        frame: textFrame,
        dims: [
          { kind: 'v', id: 'subtitle.line', label: 'Line height', token: 'bodySmall 14/20', y1: subY, y2: subY + small, xa: colX, xb: colX, edge: colX, side: 'start' },
          { kind: 'v', id: 'subtitle.gap', label: 'Gap', token: 's1 / 2', y1: titleY + line, y2: subY, xa: colX, xb: colX, edge: colX, side: 'start', level: 1 },
        ],
      },
      {
        id: 'metadata',
        label: 'Metadata',
        side: 'start',
        level: at.meta,
        x: colX,
        y: metaY,
        w: metaW,
        h: meta,
        r: 0,
        paint: text(metaText, 12, meta, 400, 'ink-secondary', { tabular: true }),
        context: ['title', 'badge', 'subtitle', 'entry'],
        frame: textFrame,
        dims: [
          { kind: 'v', id: 'metadata.line', label: 'Line height', token: 'metadata 12/16', y1: metaY, y2: metaY + meta, xa: colX, xb: colX, edge: colX, side: 'start' },
          { kind: 'v', id: 'metadata.gap', label: 'Gap', token: 's1', y1: subY + small, y2: metaY, xa: colX + subW, xb: colX + metaW, edge: colX + Math.max(subW, metaW), side: 'end' },
          { kind: 'v', id: 'metadata.bottom', label: 'Bottom padding', token: 'gapList', y1: metaY + meta, y2: e3 + rich, xa: colX + metaW, xb: colX + metaW, edge: colX + Math.max(subW, metaW), side: 'end', level: 1 },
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
        h: line,
        r: 0,
        // The dash is a short stroke halfway up its line: the line to its name ends at its end,
        // clear of the slot's outline below.
        anchor: { x: valueEnd, y: valueY + line / 2 },
        paint: { kind: 'group', bits: [{ x: valueX, y: valueY, w: valueW, h: line, r: 0, paint: text(valueText, 16, line, 500, 'ink-secondary', { tabular: true }) }] },
        rest: { level: at.plane, bits: others.map((o) => valueOf(o.value, o.y)) },
        context: ['trailing-icon', 'trailing-icon-slot'],
        frame: endFrame,
        dims: [
          { kind: 'v', id: 'value.line', label: 'Line height', token: 'body 16/24', y1: valueY, y2: valueY + line, xa: valueX, xb: valueX, edge: valueX, side: 'start' },
          { kind: 'h', id: 'value.gap', label: 'Gap', token: 's3', x1: valueEnd, x2: slotX, ya: valueY + line, yb: iconY + icon, edge: iconY + icon, side: 'below' },
        ],
      },
      {
        id: 'trailing-icon-slot',
        label: 'Icon slot',
        side: 'end',
        level: at.slot,
        x: slotX,
        y: iconY,
        w: slot,
        h: icon,
        r: 0,
        paint: none,
        context: ['trailing-icon', 'value'],
        frame: endFrame,
        dims: [
          { kind: 'h', id: 'trailing-icon-slot.width', label: 'Width', token: 's3', x1: slotX, x2: colEnd, ya: iconY, yb: iconY, edge: iconY, side: 'above' },
          { kind: 'v', id: 'trailing-icon-slot.height', label: 'Height', y1: iconY, y2: iconY + icon, xa: colEnd, xb: colEnd, edge: colEnd, side: 'end' },
          // The padding after it ends at the screen's edge, which nothing here draws: the day's
          // plate measures it.
          { kind: 'h', id: 'trailing-icon-slot.gap', label: 'Gap', token: 's3', x1: valueEnd, x2: slotX, ya: valueY + line, yb: iconY + icon, edge: iconY + icon, side: 'below' },
        ],
      },
      {
        id: 'trailing-icon',
        label: 'Icon',
        side: 'end',
        level: at.icon,
        x: iconX,
        y: iconY,
        w: icon,
        h: icon,
        r: 0,
        // The glyph fills little of its box: the line ends at its point.
        anchor: { x: iconX + (15 / 24) * icon, y: iconY + icon / 2 },
        paint: { kind: 'group', bits: [{ x: iconX, y: iconY, w: icon, h: icon, r: 0, paint: shown({ kind: 'icon', d: CHEVRON, view: 24, stroke: 2, color: v('ink-quaternary') }) }] },
        rest: { level: at.plane, bits: others.map((o) => iconOf(o.y)) },
        context: ['trailing-icon-slot', 'value'],
        frame: endFrame,
        dims: [
          { kind: 'h', id: 'trailing-icon.size', label: 'Size', x1: iconX, x2: colEnd, ya: iconY, yb: iconY, edge: iconY, side: 'above' },
          { kind: 'h', id: 'trailing-icon.over', label: 'Past the slot', x1: iconX, x2: slotX, ya: iconY + icon, yb: iconY + icon, edge: iconY + icon, side: 'below' },
        ],
      },
      {
        id: 'entry-hairline',
        label: 'Entry line',
        side: 'end',
        level: at.entryLine,
        x: colX,
        y: entryLineY,
        w: colW,
        h: 1,
        r: 0,
        paint: shown({ kind: 'box', fill: v('hairlines-line') }),
        // Close on where it starts, past the date block that it never runs under.
        context: ['date-anchor'],
        frame: lineFrame(entryLineY),
        dims: [
          { kind: 'h', id: 'entry-hairline.start', label: 'Start', x1: 0, x2: colX, ya: entryLineY + 1, yb: entryLineY + 1, edge: entryLineY + 1, side: 'below' },
          { kind: 'v', id: 'entry-hairline.line', label: 'Line', y1: entryLineY, y2: entryLineY + 1, xa: colX, xb: colX, edge: colX, side: 'start' },
        ],
      },
      {
        id: 'day-hairline',
        label: 'Day line',
        side: 'end',
        level: at.plane,
        x: colX,
        y: dayLineY,
        w: colW,
        h: 1,
        r: 0,
        paint: shown({ kind: 'box', fill: v('hairlines-line') }),
        // Close on where it starts, between the two date blocks: at the column, never under a date.
        context: ['date-anchor'],
        frame: lineFrame(dayLineY),
        dims: [
          { kind: 'h', id: 'day-hairline.start', label: 'Start', x1: 0, x2: colX, ya: dayLineY, yb: dayLineY, edge: dayLineY, side: 'above' },
          { kind: 'v', id: 'day-hairline.line', label: 'Line', y1: dayLineY, y2: dayLineY + 1, xa: colX, xb: colX, edge: colX, side: 'start' },
        ],
      },
      {
        id: 'empty-label',
        label: 'Empty label',
        side: 'end',
        level: at.empty,
        x: emptyX,
        y: emptyY,
        w: emptyW,
        h: small,
        r: 0,
        // With no days, the timeline is this strip and the label in it: the strip, which paints
        // nothing, is drawn as its outline, so the padding over and under the label has edges.
        paint: empty
          ? {
              kind: 'group',
              bits: [
                { x: 0, y: 0, w: W, h: emptyH, r: 0, paint: none },
                { x: emptyX, y: emptyY, w: emptyW, h: small, r: 0, paint: { kind: 'text', text: emptyText, size: 14, line: small, weight: 400, color: v('ink-secondary') } },
              ],
            }
          : none,
        context: [],
        frame: { x: emptyX - 50, y: -12, w: emptyW + 100, h: emptyH + 24 },
        dims: [
          { kind: 'v', id: 'empty-label.top', label: 'Top padding', token: 's4', y1: 0, y2: emptyY, xa: emptyX, xb: emptyX, edge: emptyX, side: 'start' },
          { kind: 'v', id: 'empty-label.bottom', label: 'Bottom padding', token: 's4', y1: emptyY + small, y2: emptyH, xa: emptyX, xb: emptyX, edge: emptyX, side: 'start' },
          { kind: 'v', id: 'empty-label.line', label: 'Line height', token: 'bodySmall 14/20', y1: emptyY, y2: emptyY + small, xa: emptyX + emptyW, xb: emptyX + emptyW, edge: emptyX + emptyW, side: 'end' },
        ],
      },
    ];
    return pieces;
  },
};

export default timeline;
