import { none, v, type Bit, type Dim, type Model, type Piece, type Rect, type Solo } from '../exploded-types';

/** The glyphs, as lines on a 24 grid: Close's cross, the search glass and the danger mark; the
    check on a 12 grid. */
const CROSS = 'M6 6l12 12M18 6 6 18';
const SEARCH = 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14ZM16 16l5 5';
const DANGER = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18ZM9 9l6 6M15 9l-6 6';
const CHECK = 'M2.5 6.5 5 9l4.5-5.5';
/** The check of a filter chip that is on, on the chip's 14 grid. */
const CHIP_CHECK = 'M2.75 7.5l2.5 2.5 6-6';

/** A share of a token, as the press wash is written. */
const share = (name: string, pct: number) => `color-mix(in srgb, ${v(name)} ${pct}%, transparent)`;

/** The sheet of timecards to approve, as the specimen opens it on its 360 by 720 screen, at the
    half detent and the comfortable density, with the "Late punches" filter on and the first card
    picked: so its row shows every piece a row can have (a description, a line under it, a value
    and its label). That row comes apart; the row under it stays on its plane, drawn as far as
    the body shows it whole. The states are that row pressed and focused, the sheet saving (Close,
    Select all, Clear and Cancel turn off, the commit button shows its spinner), and a save that
    failed, whose banner pushes everything under it down. The scrim is the route's and is not
    drawn, as the sheet's own model has it; the body's top fade is a gradient, which cannot be
    drawn. The Select all row shows a dash and "3 selected", as the built sheet's golden does. */
const multiSelectSheet: Model = {
  id: 'multi-select-sheet',
  name: 'Multi-select sheet',
  names: [
    { id: 'title', label: 'Title' },
    { id: 'subtitle', label: 'Subtitle' },
    { id: 'failure-banner', label: 'Failure' },
    { id: 'count', label: 'Count' },
    { id: 'select-all-label', label: 'Select all label' },
    { id: 'select-all-checkbox', label: 'Select all box' },
    { id: 'focus-ring', label: 'Focus ring' },
    { id: 'label', label: 'Label' },
    { id: 'check', label: 'Check' },
    { id: 'checkbox', label: 'Checkbox' },
    { id: 'description', label: 'Description' },
    { id: 'supporting-line', label: 'Extra line' },
    { id: 'surface', label: 'Surface' },
    { id: 'grabber', label: 'Grabber', side: 'end' },
    { id: 'close', label: 'Close', side: 'end' },
    { id: 'search-field', label: 'Search', side: 'end' },
    { id: 'filter-chip', label: 'Filter', side: 'end' },
    { id: 'primary', label: 'Commit', side: 'end' },
    { id: 'secondary', label: 'Cancel', side: 'end' },
    { id: 'footer-line', label: 'Footer line', side: 'end' },
    { id: 'clear', label: 'Clear', side: 'end' },
    { id: 'select-all', label: 'Select all', side: 'end' },
    { id: 'press-layer', label: 'Press layer', side: 'end' },
    { id: 'trailing', label: 'Value', side: 'end' },
    { id: 'trailing-label', label: 'Value label', side: 'end' },
    { id: 'divider', label: 'Divider', side: 'end' },
    { id: 'row', label: 'Row', side: 'end' },
  ],
  gap: 34,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'focused', label: 'Focused' },
    { id: 'saving', label: 'Saving' },
    { id: 'failed', label: 'Not saved' },
  ],
  build(env, state) {
    const pressed = state === 'pressed';
    const saving = state === 'saving';
    const failed = state === 'failed';

    const W = 360;
    const pad = 20;
    /** The row's box for the focus ring: padScreen - s2 in from each side, corners md - 6. */
    const boxX = pad - 8;
    const boxR = Math.max(0, env.radius('md') - 6);
    // The half detent: 0.68 of the screen.
    const H = Math.round(720 * 0.68 * 10) / 10;
    const lg = env.radius('lg');
    const sm = env.radius('sm');
    const xs = env.radius('xs');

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

    // Down the sheet: 8 and the grabber; the head, 12 over and under its title and subtitle; below
    // it 12, the failure when there is one and 12 more, the search, 12, the chips; the body, 12 in,
    // the Select all row and the rows; the footer, a 1 line, then 20 over the commit button's 48, 8, Cancel's 48
    // and 12 under it.
    const grab: Rect = { x: (W - 32) / 2, y: 8, w: 32, h: 4 };
    const headY = 12;
    const titleY = headY + 12;
    const subY = titleY + 28 + 4;
    const headEnd = subY + 24 + 12;
    const bannerY = headEnd + 12;
    const bannerH = 14 + 22 + 14;
    const shift = failed ? bannerH + 12 : 0;
    const searchY = bannerY + shift;
    const chipsY = searchY + 48 + 12;
    const chipH = 44;
    const pillH = 32;
    const bodyY = chipsY + chipH;
    const headerY = bodyY + 12;
    const row1Y = headerY + 48;
    const rowH = 8 + 24 + 2 + 20 + 2 + 20 + 8;
    const row2Y = row1Y + rowH;
    const footY = H - (1 + 20 + 48 + 8 + 48 + 12);
    /** What the body shows of a box: none of it past the footer. */
    const shows = (y: number, h: number) => y + h <= footY;
    const clip = (y: number, h: number) => Math.max(0, Math.min(h, footY - y));

    // The head: the title, the subtitle under it, and Close, a 36 circle in a 48 tap area at the
    // end, lifted so the circle's top meets the title's.
    const title = 'Approve timecards';
    const subtitle = 'Week of 1 December';
    const titleW = env.text(title, 24, 700, -0.24);
    const subW = env.text(subtitle, 16, 400);
    const close: Rect = { x: W - pad - 48, y: titleY - 6, w: 48, h: 48 };
    const circle: Rect = { x: close.x + 6, y: titleY, w: 36, h: 36 };

    // The Select all row, 48 tall: the checkbox in the rows' column, centred on the row, the label
    // 12 after it where the rows' labels start, the count 8 after the label, and Clear at the end,
    // which keeps a 48 tap area round its 8 by 4 padding. A 1 line closes the row at its foot.
    const selectLabel = 'Select all';
    const selectLabelW = env.text(selectLabel, 16, 500);
    const countText = '3 selected';
    const countTextW = env.text(countText, 12, 500);
    const clearText = 'Clear';
    const clearTextW = env.text(clearText, 16, 500);
    const clearW = 8 + clearTextW + 8;
    const clear: Rect = { x: W - pad - clearW, y: headerY, w: clearW, h: 48 };
    const clearBox: Rect = { x: clear.x, y: headerY + 8, w: clearW, h: 32 };
    const allBox: Rect = { x: pad, y: headerY + 13, w: 22, h: 22 };
    const allTextX = pad + 22 + 12;
    const allLabelY = headerY + 12;
    const allCountX = allTextX + selectLabelW + 8;
    const allCountY = headerY + 16;
    const allLineY = headerY + 47;

    // The chips, 8 apart: each pill 19 either side of its word, which keeps room for the check,
    // in a tap area at least 44 that holds it in its middle. The third is on: its check 10 in,
    // its word 2 after that, and the pill no wider for it.
    const chipWords = ['All', 'Overtime', 'Late punches'];
    const active = 2;
    let cx = pad;
    const chips = chipWords.map((word) => {
      const wordW = env.text(word, 14, 500);
      const pillW = Math.max(pillH, 19 + wordW + 19);
      const tapW = Math.max(chipH, pillW);
      const chip = { word, wordW, x: cx, tapW, pillX: cx + (tapW - pillW) / 2, pillW };
      cx += tapW + 8;
      return chip;
    });
    const chipsEnd = cx - 8;
    const lastChip = chips[chips.length - 1]!;
    const prevChip = chips[chips.length - 2]!;

    // A row: 8 over and under; the checkbox at the start, dropped 2 to sit by the label, 12 to the
    // text: the label, then 2 and the description, then 2 and the extra line. The value and its
    // label at the end, centred on the row's content.
    const textX = pad + 22 + 12;
    const box = (y: number): Rect => ({ x: pad, y: y + 8 + 2, w: 22, h: 22 });
    const labelY = (y: number) => y + 8;
    const descY = (y: number) => y + 8 + 24 + 2;
    const supY = (y: number) => y + 8 + 24 + 2 + 20 + 2;
    const colY = (y: number) => y + 8 + (24 + 2 + 20 + 2 + 20 - (24 + 2 + 20)) / 2;
    const rows = [
      { label: 'Ana Ruiz', desc: 'Bakery · 1 to 7 December', sup: 'Late punch on Tuesday', value: '36.0', unit: 'hours', picked: true },
      { label: 'Lena Fischer', desc: 'Deli · 1 to 7 December', sup: 'Late punch on Tuesday', value: '32.0', unit: 'hours', picked: false },
    ];
    const one = rows[0]!;
    const two = rows[1]!;
    // A picked row keeps its inks: the checkbox says it.
    const inkOf = (_picked: boolean) => v('ink-primary');
    const quietOf = (_picked: boolean) => v('ink-secondary');
    const labelW = env.text(one.label, 16, 500);
    const label2W = env.text(two.label, 16, 500);
    const descW = env.text(one.desc, 14, 400);
    const supW = env.text(one.sup, 14, 400);
    const valueW = env.text(one.value, 20, 500);
    const unitW = env.text(one.unit, 14, 400);
    const valueX = W - pad - valueW;
    const unitX = W - pad - unitW;
    const b1 = box(row1Y);
    const b2 = box(row2Y);
    const glyph: Rect = { x: b1.x + 5, y: b1.y + 5, w: 12, h: 12 };
    const row1Shown = clip(row1Y, rowH);
    const row1Whole = row1Shown === rowH;
    // The focus ring and the divider paint where the rows are at rest, and keep that place in
    // every state. The press wash keeps to its row: left where the rows were, it would lie under
    // the list's header that the failure pushes down there, and the spec has it in front.
    const homeY = row1Y - shift;
    const lineY = homeY + rowH - 1;

    /** Row two's own pieces, those the body shows whole: they stay on the rows' plane. */
    const restOf = (bit: Bit | null): Bit[] => (bit && shows(bit.y, bit.h) ? [bit] : []);
    const two2 = {
      box: restOf({ ...b2, r: xs, paint: { kind: 'box', ring: { w: 2, color: v('hairlines-line-control') } } }),
      label: restOf(text(textX, labelY(row2Y), two.label, 16, 24, 500, inkOf(false), { tabular: true })),
      desc: restOf(text(textX, descY(row2Y), two.desc, 14, 20, 400, quietOf(false))),
      sup: restOf(text(textX, supY(row2Y), two.sup, 14, 20, 400, quietOf(false))),
      value: restOf(text(W - pad - env.text(two.value, 20, 500), colY(row2Y), two.value, 20, 24, 500, inkOf(false))),
      unit: restOf(text(W - pad - env.text(two.unit, 14, 400), colY(row2Y) + 26, two.unit, 14, 20, 400, quietOf(false))),
    };

    // How far forward each piece stands. The sheet's parts lie one under the other, so the higher
    // a part is on the sheet, the further forward it stands. On the sheet's face lie the row's
    // fill, just over the sheet, and the hairline at its foot, high enough to clear that fill
    // (they are one colour); the value and its label stand off the sheet's end edge. The rest of
    // the row clears the sheet's top edge whole, even when the failure pushes the rows down, so
    // its names' lines are seen: the extra line, the description and the label, each over the
    // one under it; the checkbox and its check beside them, between the label's line and the
    // description's. The press wash, which the spec puts in front of the whole row, stands over them,
    // and the focus ring round the row's box over that. Then the list's header, the chips, the search, the failure (a step before the
    // search, on the search's place while there is none), the subtitle, the title and Close, and
    // the grabber.
    const step = 0.4;
    const lift = 9.59;
    const at = {
      surface: 0,
      row: 0.4,
      divider: 2.25,
      unit: 3.85,
      value: 4.25,
      supporting: lift - 2 * step,
      checkbox: lift - 0.633,
      description: lift - step,
      check: lift - 0.082,
      label: lift,
      press: lift + 1.716 + step,
      focus: lift + 1.716 + 1.5 * step,
      header: lift + 1.716 + 2 * step,
      chips: lift + 1.716 + 3 * step,
      search: lift + 1.716 + 4 * step,
      failure: lift + 1.716 + 5 * step,
      subtitle: lift + 1.716 + 6 * step,
      title: lift + 1.716 + 7 * step,
      grabber: lift + 1.716 + 8 * step,
      footerLine: 1.3,
    };

    /** A band across the whole sheet, with a little air. */
    const band = (y: number, h: number): Rect => ({ x: -8, y: y - 8, w: W + 16, h: h + 16 });

    // A row has no fill of its own, picked or not.
    const rowFill: Solo = none;
    const rowBox: Rect = { x: 0, y: row1Y, w: W, h: row1Shown };

    const clearBits: Bit[] = [
      { ...clearBox, r: sm, paint: saving ? { kind: 'box', fill: v('surfaces-surface2'), ring: { w: 1, color: v('hairlines-line') } } : none },
      text(clearBox.x + 8, clearBox.y + 4, clearText, 16, 24, 500, v(saving ? 'ink-quaternary' : 'wayfinding-link'), { tabular: true }),
    ];
    // The Select all box: a dash while some are picked, in a disabled row's colours while saving.
    const boxFill = v(saving ? 'ink-quaternary' : 'selection-indicator');
    const allInk = v(saving ? 'ink-quaternary' : 'ink-primary');
    const allQuiet = v(saving ? 'ink-quaternary' : 'ink-secondary');
    const dash: Rect = { x: allBox.x + 6, y: allBox.y + 10, w: 10, h: 2 };

    // The footer's two buttons, full width. Saving, the commit button keeps its fill at 60% and
    // shows its spinner in place of the label; Cancel takes the disabled look.
    const btnW = W - 2 * pad;
    const commitY = footY + 1 + 20;
    const cancelY = commitY + 48 + 8;
    const md = env.radius('md');
    const commitPaint: Piece['paint'] = {
      kind: 'group',
      bits: [
        { x: pad, y: commitY, w: btnW, h: 48, r: md, paint: { kind: 'box', fill: saving ? share('brand-primary', 60) : v('brand-primary') } },
        saving
          ? { x: pad + (btnW - 18) / 2, y: commitY + 15, w: 18, h: 18, r: 9, paint: { kind: 'arc', stroke: 2, color: share('brand-ink', 45) } }
          : text(pad, commitY + 12, 'Approve (3)', 16, 24, 500, v('brand-ink'), { align: 'center', w: btnW }),
      ],
    };
    const cancelPaint: Piece['paint'] = {
      kind: 'group',
      bits: [
        {
          x: pad,
          y: cancelY,
          w: btnW,
          h: 48,
          r: md,
          paint: { kind: 'box', fill: saving ? v('surfaces-surface2') : undefined, ring: { w: 1, color: v(saving ? 'hairlines-line' : 'hairlines-line-strong') } },
        },
        text(pad, cancelY + 12, 'Cancel', 16, 24, 500, v(saving ? 'ink-quaternary' : 'ink-primary'), { align: 'center', w: btnW }),
      ],
    };

    // The search's own corner is the search field's (its spec), so it is not measured here.
    const searchDims: Dim[] = [
      { kind: 'v', id: 'search-field.height', label: 'Height', token: 'standardTapTarget', y1: searchY, y2: searchY + 48, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
      failed
        ? { kind: 'v', id: 'search-field.top', label: 'Gap to failure', token: 's3', y1: bannerY + bannerH, y2: searchY, xa: pad, xb: pad, edge: pad, side: 'start' }
        : { kind: 'v', id: 'search-field.top', label: 'Top padding', token: 's3', y1: headEnd, y2: searchY, xa: pad, xb: pad, edge: pad, side: 'start' },
      { kind: 'v', id: 'search-field.gap', label: 'Gap to filters', token: 's3', y1: searchY + 48, y2: chipsY, xa: pad, xb: pad, edge: pad, side: 'start' },
    ];

    // The plates for the value and its label: close on the end column, so row two's value, under
    // it, is out of the plate.
    const endCol: Rect = { x: W - pad - 64, y: row1Y + 2, w: 64 + pad + 8, h: 70 };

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
        anchor: { x: 0, y: footY + 40 },
        paint: { kind: 'box', fill: v('surfaces-surface') },
        context: [],
        frame: { x: -14, y: -14, w: W + 28, h: H + 28 },
        dims: [
          { kind: 'r', id: 'surface.corner', label: 'Top corners', token: 'radius.lg', x: 0, y: 0, r: lg },
          { kind: 'v', id: 'surface.footer', label: 'Footer', y1: footY, y2: H, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        id: 'grabber',
        label: 'Grabber',
        side: 'end',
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
        id: 'title',
        label: 'Title',
        side: 'start',
        level: at.title,
        x: pad,
        y: titleY,
        w: titleW,
        h: 28,
        r: 0,
        paint: { kind: 'text', text: title, size: 24, line: 28, weight: 700, color: v('ink-primary'), track: -0.24 },
        context: ['surface', 'subtitle'],
        frame: { x: -8, y: headY - 4, w: pad + Math.max(titleW, subW) + 48, h: headEnd - headY + 8 },
        dims: [
          { kind: 'v', id: 'title.top', label: 'Top padding', token: 's3', y1: headY, y2: titleY, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'title.line', label: 'Line height', token: 'sheetTitle 24/28', y1: titleY, y2: titleY + 28, xa: pad + titleW, xb: pad + titleW, edge: pad + Math.max(titleW, subW), side: 'end' },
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
        paint: { kind: 'text', text: subtitle, size: 16, line: 24, weight: 400, color: v('ink-secondary') },
        context: ['surface', 'title'],
        frame: { x: -8, y: headY - 4, w: pad + Math.max(titleW, subW) + 48, h: headEnd - headY + 8 },
        dims: [
          { kind: 'v', id: 'subtitle.gap', label: 'Gap', token: 's1', y1: titleY + 28, y2: subY, xa: pad + titleW, xb: pad + subW, edge: pad + Math.max(titleW, subW), side: 'end' },
          { kind: 'v', id: 'subtitle.line', label: 'Line height', token: 'body 16/24', y1: subY, y2: subY + 24, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'subtitle.bottom', label: 'Bottom padding', token: 's3', y1: subY + 24, y2: headEnd, xa: pad + subW, xb: pad + subW, edge: pad + Math.max(titleW, subW), side: 'end' },
          { kind: 'h', id: 'subtitle.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: subY + 24, yb: subY + 24, edge: headEnd, side: 'below' },
        ],
      },
      {
        id: 'close',
        label: 'Close',
        side: 'end',
        level: at.title,
        ...close,
        r: 0,
        anchor: { x: circle.x + circle.w, y: circle.y + 18 },
        paint: {
          kind: 'group',
          bits: [
            { ...circle, r: 18, paint: saving ? { kind: 'box', fill: v('surfaces-surface2'), ring: { w: 1, color: v('hairlines-line') } } : { kind: 'box', ring: { w: 1, color: v('hairlines-line-strong') } } },
            { x: circle.x + 9, y: circle.y + 9, w: 18, h: 18, r: 0, paint: { kind: 'icon', d: CROSS, view: 24, stroke: 2, color: v(saving ? 'ink-quaternary' : 'ink-primary') } },
          ],
        },
        context: ['surface'],
        frame: { x: close.x - 40, y: headY - 4, w: W - close.x + 52, h: headEnd - headY + 8 },
        dims: [
          { kind: 'h', id: 'close.tap', label: 'Tap area', token: 'standardTapTarget', x1: close.x, x2: close.x + 48, ya: close.y, yb: close.y, edge: close.y, side: 'above' },
          { kind: 'v', id: 'close.circle', label: 'Circle', token: 'button sm', y1: circle.y, y2: circle.y + 36, xa: circle.x, xb: circle.x, edge: close.x, side: 'start' },
          { kind: 'h', id: 'close.end', label: 'End padding', token: 'padScreen', x1: W - pad, x2: W, ya: close.y + 48, yb: close.y + 48, edge: close.y + 48, side: 'below' },
        ],
      },
      {
        id: 'failure-banner',
        label: 'Failure',
        side: 'start',
        level: at.failure,
        x: pad,
        y: bannerY,
        w: W - 2 * pad,
        h: bannerH,
        r: env.radius('md'),
        paint: failed
          ? {
              kind: 'group',
              bits: [
                { x: pad, y: bannerY, w: W - 2 * pad, h: bannerH, r: env.radius('md'), paint: { kind: 'box', fill: v('negative-soft') } },
                { x: pad + 14, y: bannerY + 14, w: 22, h: 22, r: 0, paint: { kind: 'icon', d: DANGER, view: 24, stroke: 1.8, color: v('negative-color') } },
                text(pad + 14 + 22 + 10, bannerY + 14, 'Could not save', 14, 20, 500, v('negative-color')),
              ],
            }
          : none,
        context: ['surface', 'search-field'],
        frame: { x: -8, y: headEnd - 6, w: W + 16, h: bannerH + 12 + 48 + 18 + 6 },
        // The banner's own corner is the banner's (its spec), so it is not measured here.
        dims: [
          { kind: 'v', id: 'failure-banner.top', label: 'Top padding', token: 's3', y1: headEnd, y2: bannerY, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'failure-banner.gap', label: 'Gap to search', token: 's3', y1: bannerY + bannerH, y2: bannerY + bannerH + 12, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'h', id: 'failure-banner.side', label: 'Side padding', token: 'padScreen', x1: W - pad, x2: W, ya: bannerY, yb: bannerY, edge: bannerY, side: 'above' },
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
        r: env.radius('md'),
        anchor: { x: W - pad, y: searchY },
        paint: {
          kind: 'group',
          bits: [
            { x: pad, y: searchY, w: W - 2 * pad, h: 48, r: env.radius('md'), paint: { kind: 'box', fill: v('surfaces-surface2') } },
            { x: pad + 14, y: searchY + 14, w: 20, h: 20, r: 0, paint: { kind: 'icon', d: SEARCH, view: 24, stroke: 2, color: v('ink-tertiary') } },
            text(pad + 48, searchY + 12, 'Search by name or number', 16, 24, 400, v('ink-secondary')),
          ],
        },
        context: failed ? ['surface', 'failure-banner', 'filter-chip'] : ['surface', 'filter-chip'],
        frame: failed ? { x: -8, y: bannerY - 8, w: W + 16, h: chipsY + chipH + 8 - (bannerY - 8) } : { x: -8, y: headEnd - 8, w: W + 16, h: chipsY + chipH + 8 - (headEnd - 8) },
        dims: searchDims,
      },
      {
        id: 'filter-chip',
        label: 'Filter',
        side: 'end',
        level: at.chips,
        x: pad,
        y: chipsY,
        w: chipsEnd - pad,
        h: chipH,
        r: 0,
        anchor: { x: lastChip.pillX + lastChip.pillW, y: chipsY + chipH / 2 },
        paint: {
          kind: 'group',
          each: true,
          bits: chips.flatMap((chip, i): Bit[] => {
            const on = i === active;
            if (!on) {
              return [
                { x: chip.pillX, y: chipsY + 6, w: chip.pillW, h: pillH, r: pillH / 2, paint: { kind: 'box', fill: v('surfaces-surface2'), ring: { w: 1, color: v('hairlines-line') } } },
                text(chip.pillX, chipsY + 6 + 6, chip.word, 14, 20, 500, v('ink-secondary'), { align: 'center', w: chip.pillW }),
              ];
            }
            const ink = v('selection-on-indicator');
            return [
              { x: chip.pillX, y: chipsY + 6, w: chip.pillW, h: pillH, r: pillH / 2, paint: { kind: 'box', fill: v('selection-indicator') } },
              { x: chip.pillX + 10, y: chipsY + 6 + (pillH - 14) / 2, w: 14, h: 14, r: 0, paint: { kind: 'icon', d: CHIP_CHECK, view: 14, stroke: 1.5, color: ink } },
              text(chip.pillX + 26, chipsY + 6 + 6, chip.word, 14, 20, 500, ink),
            ];
          }),
        },
        context: ['surface'],
        frame: { x: -8, y: chipsY - 6, w: chipsEnd + 36, h: chipH + 12 },
        // The pill's corner is the chip's own (its spec), so it is not measured here.
        dims: [
          { kind: 'h', id: 'filter-chip.gap', label: 'Gap', x1: prevChip.x + prevChip.tapW, x2: lastChip.x, ya: chipsY + 6, yb: chipsY + 6, edge: chipsY, side: 'above' },
          { kind: 'v', id: 'filter-chip.pill', label: 'Pill', token: 'minimumTapTarget', y1: chipsY + 6, y2: chipsY + 6 + pillH, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'filter-chip.tap', label: 'Tap area', token: 'touchTarget', y1: chipsY, y2: chipsY + chipH, xa: chipsEnd, xb: chipsEnd, edge: chipsEnd, side: 'end' },
        ],
      },
      {
        id: 'select-all',
        label: 'Select all',
        side: 'end',
        level: at.header,
        x: 0,
        y: headerY,
        w: W,
        h: 48,
        r: 0,
        anchor: { x: W, y: allLineY },
        paint: { kind: 'group', bits: [{ x: pad, y: allLineY, w: W - 2 * pad, h: 1, r: 0, paint: { kind: 'box', fill: v('hairlines-line') } }] },
        context: ['surface', 'select-all-checkbox', 'select-all-label', 'count', 'clear'],
        frame: band(headerY, 48),
        dims: [
          { kind: 'v', id: 'select-all.height', label: 'Height', token: 'standardTapTarget', y1: headerY, y2: headerY + 48, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'v', id: 'select-all.line', label: 'Line', y1: allLineY, y2: allLineY + 1, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'h', id: 'select-all.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: headerY + 48, yb: headerY + 48, edge: headerY + 48, side: 'below' },
        ],
      },
      {
        id: 'select-all-checkbox',
        label: 'Select all box',
        side: 'start',
        level: at.header + 0.2,
        ...allBox,
        r: xs,
        paint: {
          kind: 'group',
          bits: [
            { ...allBox, r: xs, paint: { kind: 'box', fill: boxFill, ring: { w: 2, color: boxFill } } },
            { ...dash, r: 0, paint: { kind: 'box', fill: v('selection-on-indicator') } },
          ],
        },
        context: ['select-all', 'select-all-label'],
        frame: { x: 0, y: headerY - 4, w: allTextX + selectLabelW + 16, h: 56 },
        dims: [
          { kind: 'h', id: 'select-all-checkbox.size', label: 'Size', token: 's5 + s1/2', x1: allBox.x, x2: allBox.x + 22, ya: allBox.y, yb: allBox.y, edge: headerY, side: 'above' },
          { kind: 'h', id: 'select-all-checkbox.side', label: 'From the start', token: 'padScreen', x1: 0, x2: pad, ya: allBox.y + 22, yb: allBox.y + 22, edge: headerY + 48, side: 'below' },
          { kind: 'in', id: 'select-all-checkbox.dash', label: 'Dash', token: 's2 + s1/2', x1: dash.x, x2: dash.x + dash.w, y: dash.y + 1 },
        ],
      },
      {
        id: 'select-all-label',
        label: 'Select all label',
        side: 'start',
        level: at.header + 0.2,
        x: allTextX,
        y: allLabelY,
        w: selectLabelW,
        h: 24,
        r: 0,
        paint: { kind: 'text', text: selectLabel, size: 16, line: 24, weight: 500, color: allInk, tabular: true },
        context: ['select-all', 'select-all-checkbox', 'count'],
        frame: { x: 0, y: headerY - 4, w: allCountX + countTextW + 16, h: 56 },
        dims: [
          { kind: 'v', id: 'select-all-label.line', label: 'Line height', token: 'label 16/24', y1: allLabelY, y2: allLabelY + 24, xa: allTextX + selectLabelW, xb: allTextX + selectLabelW, edge: allTextX + selectLabelW + 6, side: 'end' },
          { kind: 'h', id: 'select-all-label.gap', label: 'Gap', token: 's3', x1: allBox.x + 22, x2: allTextX, ya: allBox.y + 22, yb: allLabelY + 24, edge: headerY + 48, side: 'below' },
        ],
      },
      {
        id: 'count',
        label: 'Count',
        side: 'start',
        level: at.header + 0.2,
        x: allCountX,
        y: allCountY,
        w: countTextW,
        h: 16,
        r: 0,
        paint: { kind: 'text', text: countText, size: 12, line: 16, weight: 500, color: allQuiet, tabular: true },
        context: ['select-all', 'select-all-label'],
        frame: { x: allTextX - 8, y: headerY - 4, w: selectLabelW + 8 + countTextW + 32, h: 56 },
        dims: [
          { kind: 'v', id: 'count.line', label: 'Line height', token: 'metadata 12/16', y1: allCountY, y2: allCountY + 16, xa: allCountX + countTextW, xb: allCountX + countTextW, edge: allCountX + countTextW + 6, side: 'end' },
          { kind: 'h', id: 'count.gap', label: 'Gap', token: 's2', x1: allTextX + selectLabelW, x2: allCountX, ya: allLabelY + 24, yb: allCountY + 16, edge: headerY + 48, side: 'below' },
        ],
      },
      {
        id: 'clear',
        label: 'Clear',
        side: 'end',
        level: at.header + 0.2,
        ...clear,
        r: 0,
        anchor: { x: clear.x + clear.w, y: clearBox.y + 16 },
        paint: { kind: 'group', bits: clearBits },
        context: ['select-all'],
        frame: { x: clear.x - 44, y: headerY - 8, w: W - clear.x + 52, h: 64 },
        dims: [
          { kind: 'v', id: 'clear.tap', label: 'Tap area', token: 'standardTapTarget', y1: headerY, y2: headerY + 48, xa: clear.x, xb: clear.x, edge: clear.x, side: 'start' },
          { kind: 'h', id: 'clear.inner', label: 'Inner padding', token: 's2', x1: clear.x + clear.w - 8, x2: clear.x + clear.w, ya: clearBox.y + 4, yb: clearBox.y, edge: headerY, side: 'above' },
          { kind: 'h', id: 'clear.end', label: 'End padding', token: 'padScreen', x1: W - pad, x2: W, ya: headerY + 48, yb: headerY + 48, edge: headerY + 48, side: 'below' },
          { kind: 'r', id: 'clear.corner', label: 'Corner', token: 'radius.sm', x: clearBox.x, y: clearBox.y, r: sm },
        ],
      },
      {
        id: 'row',
        label: 'Row',
        side: 'end',
        level: at.row,
        ...rowBox,
        r: 0,
        paint: rowFill,
        context: ['surface', 'checkbox', 'check', 'label', 'description', 'supporting-line', 'trailing', 'trailing-label', 'divider'],
        frame: { x: -8, y: row1Y - 8, w: W + 16, h: Math.min(footY, row2Y + rowH) + 4 - (row1Y - 8) },
        // Its paddings are read off row two, the same row unpicked on the same plane. When the failure pushes the rows down, the footer hides row
        // two and the foot of row one: nothing is left on the plate to read a padding off.
        dims: [
          ...(row1Whole ? [{ kind: 'v' as const, id: 'row.height', label: 'Height', token: 'at least rowH', y1: row1Y, y2: row1Y + rowH, xa: W, xb: W, edge: W, side: 'end' as const }] : []),
          ...(two2.label.length
            ? [
                { kind: 'v' as const, id: 'row.top', label: 'Top padding', token: 's2', y1: row2Y, y2: labelY(row2Y), xa: textX + label2W, xb: W - pad - env.text(two.value, 20, 500), edge: W, side: 'end' as const, level: 1 },
                { kind: 'h' as const, id: 'row.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: b2.y + 22, yb: b2.y + 22, edge: b2.y + 22, side: 'below' as const },
              ]
            : []),
        ],
      },
      {
        id: 'divider',
        label: 'Divider',
        side: 'end',
        level: at.divider,
        x: 0,
        y: lineY,
        w: W,
        h: 1,
        r: 0,
        anchor: { x: W, y: lineY },
        paint: shows(row1Y + rowH - 1, 1) ? { kind: 'box', fill: v('hairlines-line') } : none,
        // The plate shows the line alone, at the sheet's start edge, where it begins.
        context: ['surface'],
        frame: { x: -8, y: lineY - 14, w: 64, h: 29 },
        dims: [{ kind: 'v', id: 'divider.line', label: 'Line', y1: lineY, y2: lineY + 1, xa: 0, xb: 0, edge: 0, side: 'start' }],
      },
      {
        side: 'start',
        id: 'focus-ring',
        label: 'Focus ring',
        level: at.focus,
        x: boxX - 4,
        y: homeY - 4,
        w: W - 2 * boxX + 8,
        h: rowH + 8,
        r: boxR + 4,
        paint: state === 'focused' ? { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } } : none,
        context: ['row'],
        frame: { x: -8, y: homeY - 8, w: 96, h: rowH + 16 },
        dims: [
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', x: boxX - 4, y: homeY - 4, r: boxR + 4 },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', x1: boxX - 4, x2: boxX - 2, y: homeY + rowH / 2 },
          { kind: 'in', id: 'focus-ring.gap', label: 'Gap', token: 's1 / 2', x1: boxX - 2, x2: boxX, y: homeY + rowH / 2 + 12 },
          { kind: 'h', id: 'focus-ring.inset', label: 'Inset', token: 'padScreen - s2', x1: 0, x2: boxX, ya: homeY + rowH, yb: homeY + rowH, edge: homeY + rowH, side: 'below' },
        ],
      },
      {
        id: 'checkbox',
        label: 'Checkbox',
        side: 'start',
        level: at.checkbox,
        ...b1,
        r: xs,
        paint: { kind: 'group', each: true, bits: [{ ...b1, r: xs, paint: { kind: 'box', fill: v('selection-indicator'), ring: { w: 2, color: v('selection-indicator') } } }] },
        rest: { level: at.row, bits: two2.box },
        seat: { x: b1.x + 11, y: b1.y + 11 },
        context: ['row', 'check', 'label'],
        // Both boxes whole: row one's, picked, whose border is its fill's colour, and row two's,
        // empty, whose border shows. The border and the corner are read off row two's.
        frame: two2.box.length
          ? { x: 0, y: row1Y - 2, w: textX + Math.max(labelW, label2W) + 8, h: b2.y + 22 + 10 - (row1Y - 2) }
          : { x: 0, y: row1Y - 2, w: textX + labelW + 8, h: rowH / 2 + 12 },
        dims: [
          { kind: 'h', id: 'checkbox.size', label: 'Size', token: 's5 + s1/2', x1: b1.x, x2: b1.x + 22, ya: b1.y + 22, yb: b1.y + 22, edge: b1.y + 22, side: 'below' },
          { kind: 'v', id: 'checkbox.drop', label: 'Drop', token: 's1/2', y1: labelY(row1Y), y2: b1.y, xa: textX, xb: b1.x, edge: b1.x, side: 'start' },
          ...(two2.box.length
            ? [
                { kind: 'r' as const, id: 'checkbox.corner', label: 'Corner', token: 'radius.xs', x: b2.x, y: b2.y, r: xs },
                { kind: 'in' as const, id: 'checkbox.border', label: 'Border', x1: b2.x + 20, x2: b2.x + 22, y: b2.y + 11 },
              ]
            : [{ kind: 'r' as const, id: 'checkbox.corner', label: 'Corner', token: 'radius.xs', x: b1.x, y: b1.y, r: xs }]),
        ],
      },
      {
        id: 'check',
        label: 'Check',
        side: 'start',
        level: at.check,
        ...glyph,
        r: 0,
        anchor: { x: glyph.x, y: glyph.y },
        paint: { kind: 'icon', d: CHECK, view: 12, stroke: 1.8, color: v('selection-on-indicator') },
        context: ['checkbox'],
        frame: { x: b1.x - 10, y: b1.y - 10, w: 42, h: 42 },
        dims: [
          { kind: 'h', id: 'check.size', label: 'Size', token: 's3', x1: glyph.x, x2: glyph.x + 12, ya: glyph.y, yb: glyph.y, edge: b1.y, side: 'above' },
          { kind: 'v', id: 'check.inset', label: 'Inset', y1: b1.y, y2: glyph.y, xa: b1.x + 22, xb: glyph.x + 12, edge: b1.x + 22, side: 'end' },
        ],
      },
      {
        id: 'label',
        label: 'Label',
        side: 'start',
        level: at.label,
        x: textX,
        y: labelY(row1Y),
        w: labelW,
        h: 24,
        r: 0,
        paint: { kind: 'group', each: true, bits: [text(textX, labelY(row1Y), one.label, 16, 24, 500, inkOf(true), { tabular: true })] },
        rest: { level: at.row, bits: two2.label },
        seat: { x: textX + labelW / 2, y: labelY(row1Y) + 12 },
        context: ['row', 'checkbox', 'check', 'description'],
        frame: { x: 10, y: row1Y + 2, w: textX + Math.max(labelW, descW) + 16 - 10, h: descY(row1Y) + 20 + 4 - (row1Y + 2) },
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'label 16/24', y1: labelY(row1Y), y2: labelY(row1Y) + 24, xa: textX + labelW, xb: textX + labelW, edge: textX + Math.max(labelW, descW), side: 'end' },
          { kind: 'h', id: 'label.gap', label: 'Gap', token: 's3', x1: b1.x + 22, x2: textX, ya: b1.y, yb: labelY(row1Y), edge: row1Y + 2, side: 'above' },
        ],
      },
      {
        id: 'description',
        label: 'Description',
        side: 'start',
        level: at.description,
        x: textX,
        y: descY(row1Y),
        w: descW,
        h: 20,
        r: 0,
        anchor: { x: textX, y: descY(row1Y) + 20 },
        paint: { kind: 'group', each: true, bits: [text(textX, descY(row1Y), one.desc, 14, 20, 400, quietOf(true))] },
        rest: { level: at.row, bits: two2.desc },
        seat: { x: textX + descW / 2, y: descY(row1Y) + 10 },
        context: ['row', 'label', 'supporting-line'],
        frame: { x: textX - 8, y: row1Y + 2, w: Math.max(labelW, descW, supW) + 52, h: supY(row1Y) + 20 + 4 - (row1Y + 2) },
        dims: [
          { kind: 'v', id: 'description.line', label: 'Line height', token: 'bodySmall 14/20', y1: descY(row1Y), y2: descY(row1Y) + 20, xa: textX, xb: textX, edge: textX, side: 'start' },
          { kind: 'v', id: 'description.gap', label: 'Gap', token: 's1/2', y1: descY(row1Y) - 2, y2: descY(row1Y), xa: textX + labelW, xb: textX + descW, edge: textX + Math.max(labelW, descW, supW), side: 'end' },
        ],
      },
      {
        id: 'supporting-line',
        label: 'Extra line',
        side: 'start',
        level: at.supporting,
        x: textX,
        y: supY(row1Y),
        w: supW,
        h: 20,
        r: 0,
        paint: { kind: 'group', each: true, bits: [text(textX, supY(row1Y), one.sup, 14, 20, 400, quietOf(true))] },
        rest: { level: at.row, bits: two2.sup },
        seat: { x: textX + supW / 2, y: supY(row1Y) + 10 },
        context: ['row', 'description'],
        frame: { x: textX - 8, y: descY(row1Y) - 6, w: Math.max(descW, supW) + 52, h: row1Y + row1Shown + 4 - (descY(row1Y) - 6) },
        dims: [
          { kind: 'v', id: 'supporting-line.line', label: 'Line height', token: 'bodySmall 14/20', y1: supY(row1Y), y2: supY(row1Y) + 20, xa: textX, xb: textX, edge: textX, side: 'start' },
          { kind: 'v', id: 'supporting-line.gap', label: 'Gap', token: 's1/2', y1: supY(row1Y) - 2, y2: supY(row1Y), xa: textX + descW, xb: textX + supW, edge: textX + Math.max(descW, supW), side: 'end' },
          ...(row1Whole
            ? [{ kind: 'v' as const, id: 'supporting-line.bottom', label: 'Bottom padding', token: 's2', y1: supY(row1Y) + 20, y2: row1Y + rowH, xa: textX + supW, xb: textX + supW, edge: textX + Math.max(descW, supW), side: 'end' as const }]
            : []),
        ],
      },
      {
        id: 'trailing',
        label: 'Value',
        side: 'end',
        level: at.value,
        x: valueX,
        y: colY(row1Y),
        w: valueW,
        h: 24,
        r: 0,
        paint: { kind: 'group', each: true, bits: [text(valueX, colY(row1Y), one.value, 20, 24, 500, inkOf(true))] },
        rest: { level: at.row, bits: two2.value },
        seat: { x: valueX + valueW / 2, y: colY(row1Y) + 12 },
        context: ['row', 'trailing-label'],
        frame: endCol,
        dims: [
          { kind: 'v', id: 'trailing.line', label: 'Line height', token: 'title 20/24', y1: colY(row1Y), y2: colY(row1Y) + 24, xa: valueX, xb: valueX, edge: Math.min(valueX, unitX), side: 'start' },
          { kind: 'h', id: 'trailing.end', label: 'End padding', token: 'padScreen', x1: W - pad, x2: W, ya: colY(row1Y), yb: colY(row1Y), edge: colY(row1Y), side: 'above' },
        ],
      },
      {
        id: 'trailing-label',
        label: 'Value label',
        side: 'end',
        level: at.unit,
        x: unitX,
        y: colY(row1Y) + 26,
        w: unitW,
        h: 20,
        r: 0,
        paint: { kind: 'group', each: true, bits: [text(unitX, colY(row1Y) + 26, one.unit, 14, 20, 400, quietOf(true))] },
        rest: { level: at.row, bits: two2.unit },
        seat: { x: unitX + unitW / 2, y: colY(row1Y) + 36 },
        context: ['row', 'trailing'],
        frame: endCol,
        dims: [
          { kind: 'v', id: 'trailing-label.line', label: 'Line height', token: 'bodySmall 14/20', y1: colY(row1Y) + 26, y2: colY(row1Y) + 46, xa: unitX, xb: unitX, edge: Math.min(valueX, unitX), side: 'start' },
          { kind: 'v', id: 'trailing-label.gap', label: 'Gap', y1: colY(row1Y) + 24, y2: colY(row1Y) + 26, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
        ],
      },
      {
        id: 'press-layer',
        label: 'Press layer',
        side: 'end',
        level: at.press,
        ...rowBox,
        r: 0,
        paint: pressed ? { kind: 'box', fill: share('ink-primary', 6) } : none,
        context: ['row', 'checkbox', 'check', 'label', 'description', 'supporting-line', 'trailing', 'trailing-label', 'divider'],
        frame: { x: -8, y: row1Y - 8, w: W + 16, h: row1Shown + 12 },
        // Its width is the screen's: a sample, drawn and given no figure.
        dims: row1Whole ? [{ kind: 'v', id: 'press-layer.height', label: 'Height', y1: row1Y, y2: row1Y + rowH, xa: 0, xb: 0, edge: 0, side: 'start' }] : [],
      },
      {
        id: 'primary',
        label: 'Commit',
        side: 'end',
        level: 1,
        x: pad,
        y: commitY,
        w: btnW,
        h: 48,
        r: md,
        paint: commitPaint,
        context: ['surface', 'secondary', 'footer-line'],
        frame: { x: -8, y: footY + 6, w: W + 16, h: H - footY + 2 },
        dims: [
          { kind: 'v', id: 'primary.height', label: 'Height', token: 'controlH', y1: commitY, y2: commitY + 48, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
          { kind: 'v', id: 'primary.top', label: 'Top padding', token: 's5', y1: footY + 1, y2: commitY, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'r', id: 'primary.corner', label: 'Corner', token: 'radius.md', x: pad, y: commitY, r: md },
        ],
      },
      {
        id: 'secondary',
        label: 'Cancel',
        side: 'end',
        level: 1,
        x: pad,
        y: cancelY,
        w: btnW,
        h: 48,
        r: md,
        paint: cancelPaint,
        context: ['surface', 'primary', 'footer-line'],
        frame: { x: -8, y: footY + 6, w: W + 16, h: H - footY + 2 },
        dims: [
          { kind: 'v', id: 'secondary.gap', label: 'Gap above', token: 's2', y1: commitY + 48, y2: cancelY, xa: W - pad, xb: W - pad, edge: W - pad, side: 'end' },
          { kind: 'v', id: 'secondary.height', label: 'Height', token: 'controlH', y1: cancelY, y2: cancelY + 48, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'v', id: 'secondary.bottom', label: 'Bottom padding', token: 's3', y1: cancelY + 48, y2: H, xa: pad, xb: pad, edge: pad, side: 'start' },
          { kind: 'in', id: 'secondary.border', label: 'Border', x1: pad + btnW - 1, x2: pad + btnW, y: cancelY + 24 },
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
        context: ['surface', 'primary', 'secondary'],
        frame: { x: -8, y: footY - 8, w: W + 16, h: 17 },
        dims: [
          { kind: 'h', id: 'footer-line.width', label: 'Full width', x1: 0, x2: W, ya: footY + 1, yb: footY + 1, edge: footY + 1, side: 'below' },
        ],
      },
    ];
    return pieces;
  },
};

export default multiSelectSheet;
