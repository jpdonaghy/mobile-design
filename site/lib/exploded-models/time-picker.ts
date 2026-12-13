import { none, v, type Bit, type Model, type Piece, type Rect, type Solo } from '../exploded-types';

/** The press wash: 6% of the ink over the button. */
const WASH = `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)`;

/** The two suggestions the specimen offers. */
const CHIPS = [
  { source: 'Scheduled', label: '5:00 PM' },
  { source: 'Now', label: '6:12 PM' },
];

/** The small time picker on a 12-hour clock, answered 9:30, with the specimen's two suggested
    times under it: the spec's numbers at the comfortable density. The states are the same picker
    used: the hour box focused, PM pressed, PM chosen (its fill is there) and PM reached by the
    keyboard. Of the two suggestions the first comes apart; the second stays on its plane. */
const timePicker: Model = {
  id: 'time-picker',
  name: 'Time picker',
  names: [
    { id: 'meridiem-label', label: 'AM, PM', side: 'end' },
    { id: 'focus-ring', label: 'Focus ring', side: 'end' },
    { id: 'press-layer', label: 'Press layer', side: 'end' },
    { id: 'meridiem-fill', label: 'Chosen fill', side: 'end' },
    { id: 'meridiem-pair', label: 'AM and PM', side: 'end' },
    { id: 'colon-separator', label: 'Colon' },
    { id: 'minute-segment', label: 'Minute box', side: 'end' },
    { id: 'number', label: 'Digits' },
    { id: 'hour-segment', label: 'Hour box' },
    { id: 'chip-label', label: 'Time', side: 'end' },
    { id: 'suggestions-label', label: 'Heading' },
    { id: 'chip-source', label: 'Source' },
    { id: 'suggestion-chip', label: 'Suggestion' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'focused', label: 'Focused' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'pm', label: 'PM' },
    { id: 'keyboard', label: 'Keyboard' },
  ],
  gap: 34,
  shade: 0.35,
  build(env, state) {
    const focused = state === 'focused';
    const pressed = state === 'pressed';
    const pm = state === 'pm' || state === 'keyboard';
    const keys = state === 'keyboard';

    /** Tabular figures: every digit as wide as the face's 4. */
    const tab = (text: string, size: number, weight: number) => env.text(text.replace(/[0-9]/g, '4'), size, weight);

    // Across the top: the hour box, the colon with s1 either side, the minute box, s2, then AM and
    // PM: a thin frame, 84 by 46, centred on the row, holding two buttons 40 by 44, 2 apart, with
    // 1 of padding.
    const unit = 48;
    const colonW = tab(':', 16, 500);
    const colonX = unit + 4;
    const minX = colonX + colonW + 4;
    const pairX = minX + unit + 8;
    const pairW = 84;
    const pairH = 46;
    const pairY = (unit - pairH) / 2;
    const btnW = 40;
    const btnH = 44;
    const btnY = pairY + 1;
    const amBtnX = pairX + 1;
    const pmBtnX = amBtnX + btnW + 2;
    const md = env.radius('md');
    const segR = Math.min(md, unit / 2);
    const frameR = Math.max(0, md - 2);
    const btnR = Math.max(0, md - 3);

    // The digits, centred in their boxes on a 24 line; AM and PM on a 20 line.
    const hourText = '9';
    const minuteText = '30';
    const digitY = (unit - 24) / 2;
    const hourW = tab(hourText, 16, 500);
    const hourX = (unit - hourW) / 2;
    const amW = env.text('AM', 14, 500);
    const pmW = env.text('PM', 14, 500);
    const amX = amBtnX + (btnW - amW) / 2;
    const pmLX = pmBtnX + (btnW - pmW) / 2;
    const labelY = btnY + (btnH - 20) / 2;

    // The fill under the chosen button, the whole button.
    const fillX = pm ? pmBtnX : amBtnX;

    // PM pressed: the button and its wash shrink to 0.97 about the button's middle. The wash only
    // shows pressed, so it stands where it is then in every state.
    const k = 0.97;
    const cx = pmBtnX + btnW / 2;
    const cy = btnY + btnH / 2;
    const squeeze = (r: Rect, by: number): Rect => ({ x: cx + (r.x - cx) * by, y: cy + (r.y - cy) * by, w: r.w * by, h: r.h * by });
    const wash = squeeze({ x: pmBtnX, y: btnY, w: btnW, h: btnH }, k);
    const washR = btnR * k;
    const pmBy = pressed ? k : 1;
    const pmLabel = squeeze({ x: pmLX, y: labelY, w: pmW, h: 20 }, pmBy);

    // Under the row, s2 down: the heading, s1, then the chips, 8 apart. In a chip: s3, the source,
    // s1, the time, s3; the content centred in the 48 high pill.
    const headY = unit + 8;
    const headText = 'Suggested times';
    const headW = env.text(headText, 14, 500);
    const chipY = headY + 20 + 4;
    const chipH = 48;
    const chips = CHIPS.reduce<Array<{ x: number; w: number; srcW: number; lblW: number }>>((list, chip) => {
      const srcW = env.text(chip.source, 14, 500);
      const lblW = tab(chip.label, 12, 400);
      const x = list.length ? list[list.length - 1]!.x + list[list.length - 1]!.w + 8 : 0;
      return [...list, { x, w: 12 + srcW + 4 + lblW + 12, srcW, lblW }];
    }, []);
    const [c1, c2] = chips as [(typeof chips)[number], (typeof chips)[number]];
    const srcY = chipY + 14;
    const lblY = chipY + 16;
    const srcX = (c: typeof c1) => c.x + 12;
    const lblX = (c: typeof c1) => c.x + 12 + c.srcW + 4;
    const W = Math.max(pairX + pairW, c2.x + c2.w);
    const H = chipY + chipH;

    const ink = v('ink-primary');
    const quiet = v('ink-secondary');
    const text = (value: string, size: number, line: number, weight: number, color: string, tabular?: boolean): Solo => ({
      kind: 'text',
      text: value,
      size,
      line,
      weight,
      color,
      ...(tabular ? { tabular } : {}),
    });
    const segment = (ring: string): Solo => ({ kind: 'box', fill: v('surfaces-surface'), ring: { w: 1, color: ring } });
    const chipBox: Solo = { kind: 'box', fill: v('surfaces-surface'), ring: { w: 1, color: v('hairlines-line-strong') } };
    const digits = (x: number, value: string): Bit => ({ x, y: digitY, w: unit, h: 24, r: 0, paint: { kind: 'text', text: value, size: 16, line: 24, weight: 500, color: ink, tabular: true, align: 'center' } });
    const digitBits: Bit[] = [
      // Focused, the whole of the hour is selected.
      ...(focused ? [{ x: hourX, y: digitY, w: hourW, h: 24, r: 0, paint: { kind: 'box', fill: v('brand-soft') } as Solo }] : []),
      digits(0, hourText),
      digits(minX, minuteText),
    ];

    // How far forward each piece stands. The top row stands highest and rises from left to right:
    // the two boxes, the digits of both over them (the spec lists the minute box after the digits,
    // but the minute's digits lie on it), the colon, then AM and PM with its fill, the press
    // wash, the focus ring and the words a full step apart, so none passes over another.
    // The suggestions stand lower, the chips lowest: the second chip and its words lie on one
    // plane; the first chip, its source and its time rise from it.
    const at = {
      rest: 0.6,
      chip: 1.6,
      source: 2.5,
      time: 2.9,
      heading: 3.3,
      hour: 3.7,
      minute: 4.1,
      number: 5.0,
      colon: 5.4,
      pair: 5.8,
      fill: 6.9,
      press: 8.0,
      ring: 9.1,
      words: 10.0,
    };
    const seat = { x: c1.x + c1.w / 2, y: chipY + chipH / 2 };

    const left: Rect = { x: -8, y: -8, w: minX + unit + 16, h: unit + 16 };
    const pairFrame: Rect = { x: pairX - 8, y: -8, w: pairW + 16, h: unit + 16 };
    const chipsFrame: Rect = { x: -8, y: chipY - 8, w: c2.x + c2.w + 16, h: chipH + 16 };
    const whole: Rect = { x: -8, y: -8, w: W + 16, h: H + 16 };

    const pieces: Piece[] = [
      {
        id: 'hour-segment',
        label: 'Hour box',
        side: 'start',
        level: at.hour,
        x: 0,
        y: 0,
        w: unit,
        h: unit,
        r: segR,
        ground: true,
        paint: segment(v(focused ? 'brand-primary' : 'hairlines-line-strong')),
        context: [],
        frame: { x: -8, y: -8, w: unit + 16, h: unit + 16 },
        dims: [
          { kind: 'h', id: 'hour-segment.width', label: 'Width', token: 'standardTapTarget', x1: 0, x2: unit, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'hour-segment.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: unit, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'r', id: 'hour-segment.corner', label: 'Corner', token: 'radius.md', x: 0, y: 0, r: segR },
          { kind: 'in', id: 'hour-segment.border', label: 'Border', x1: unit - 1, x2: unit, y: unit / 2 },
        ],
      },
      {
        id: 'number',
        label: 'Digits',
        side: 'start',
        level: at.number,
        x: 0,
        y: 0,
        w: minX + unit,
        h: unit,
        r: 0,
        anchor: { x: hourX, y: digitY },
        paint: { kind: 'group', each: true, bits: digitBits },
        context: ['hour-segment', 'colon-separator', 'minute-segment'],
        frame: left,
        dims: [
          { kind: 'v', id: 'number.line', label: 'Line height', token: 'label 16/24', y1: digitY, y2: digitY + 24, xa: hourX, xb: hourX, edge: 0, side: 'start' },
          { kind: 'h', id: 'number.box', label: 'Centred in', x1: 0, x2: unit, ya: digitY + 24, yb: digitY + 24, edge: unit, side: 'below' },
        ],
      },
      {
        id: 'colon-separator',
        label: 'Colon',
        side: 'start',
        level: at.colon,
        x: colonX,
        y: digitY,
        w: colonW,
        h: 24,
        r: 0,
        paint: text(':', 16, 24, 500, ink, true),
        context: ['hour-segment', 'minute-segment', 'number'],
        frame: left,
        dims: [
          { kind: 'h', id: 'colon-separator.before', label: 'Gap before', token: 's1', x1: unit, x2: colonX, ya: digitY, yb: digitY, edge: 0, side: 'above' },
          { kind: 'h', id: 'colon-separator.after', label: 'Gap after', token: 's1', x1: colonX + colonW, x2: minX, ya: digitY + 24, yb: digitY + 24, edge: unit, side: 'below' },
        ],
      },
      {
        id: 'minute-segment',
        label: 'Minute box',
        side: 'end',
        level: at.minute,
        x: minX,
        y: 0,
        w: unit,
        h: unit,
        r: segR,
        ground: true,
        paint: segment(v('hairlines-line-strong')),
        context: [],
        frame: { x: minX - 8, y: -8, w: unit + 16, h: unit + 16 },
        dims: [
          { kind: 'h', id: 'minute-segment.width', label: 'Width', token: 'standardTapTarget', x1: minX, x2: minX + unit, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'minute-segment.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: unit, xa: minX + unit, xb: minX + unit, edge: minX + unit, side: 'end' },
          { kind: 'r', id: 'minute-segment.corner', label: 'Corner', token: 'radius.md', x: minX, y: 0, r: segR },
        ],
      },
      {
        id: 'meridiem-pair',
        label: 'AM and PM',
        side: 'end',
        level: at.pair,
        x: pairX,
        y: pairY,
        w: pairW,
        h: pairH,
        r: frameR,
        // No fill: the frame is a 1 edge, painted inside.
        paint: { kind: 'box', ring: { w: 1, color: v('hairlines-line-strong') } },
        context: ['minute-segment'],
        frame: { x: minX - 8, y: -8, w: pairX + pairW - minX + 16, h: unit + 16 },
        dims: [
          { kind: 'h', id: 'meridiem-pair.width', label: 'Width', x1: pairX, x2: pairX + pairW, ya: pairY, yb: pairY, edge: 0, side: 'above' },
          { kind: 'v', id: 'meridiem-pair.height', label: 'Height', y1: pairY, y2: pairY + pairH, xa: pairX + pairW, xb: pairX + pairW, edge: pairX + pairW, side: 'end' },
          { kind: 'r', id: 'meridiem-pair.corner', label: 'Corner', token: 'radius.md - 2', x: pairX, y: pairY, r: frameR },
          { kind: 'in', id: 'meridiem-pair.padding', label: 'Padding', x1: pairX, x2: pairX + 1, y: unit / 2 },
          { kind: 'h', id: 'meridiem-pair.gap', label: 'Gap', token: 's2', x1: minX + unit, x2: pairX, ya: unit / 2, yb: unit / 2, edge: unit, side: 'below' },
        ],
      },
      {
        id: 'meridiem-fill',
        label: 'Chosen fill',
        side: 'end',
        level: at.fill,
        x: fillX,
        y: btnY,
        w: btnW,
        h: btnH,
        r: btnR,
        paint: { kind: 'box', fill: v('neutral-soft') },
        context: ['meridiem-pair'],
        frame: pairFrame,
        dims: [
          { kind: 'h', id: 'meridiem-fill.width', label: 'Width', x1: fillX, x2: fillX + btnW, ya: btnY, yb: btnY, edge: 0, side: 'above' },
          { kind: 'v', id: 'meridiem-fill.height', label: 'Height', y1: btnY, y2: btnY + btnH, xa: pm ? fillX : fillX + btnW, xb: pm ? fillX : fillX + btnW, edge: pm ? fillX : fillX + btnW, side: pm ? 'start' : 'end' },
          { kind: 'h', id: 'meridiem-fill.gap', label: 'Gap between buttons', token: 's1/2', x1: amBtnX + btnW, x2: pmBtnX, ya: btnY + btnH, yb: btnY + btnH, edge: unit, side: 'below' },
          { kind: 'r', id: 'meridiem-fill.corner', label: 'Corner', token: 'radius.md - 3', x: fillX, y: btnY, r: btnR },
        ],
      },
      {
        id: 'press-layer',
        label: 'Press layer',
        side: 'end',
        level: at.press,
        ...wash,
        r: washR,
        paint: pressed ? { kind: 'box', fill: WASH } : none,
        context: ['meridiem-pair', 'meridiem-fill'],
        frame: pairFrame,
        dims: [
          { kind: 'h', id: 'press-layer.width', label: 'Width', token: 'standardTapTarget × pressScale', x1: wash.x, x2: wash.x + wash.w, ya: wash.y, yb: wash.y, edge: 0, side: 'above' },
          { kind: 'v', id: 'press-layer.height', label: 'Height', y1: wash.y, y2: wash.y + wash.h, xa: wash.x + wash.w, xb: wash.x + wash.w, edge: pairX + pairW, side: 'end' },
          { kind: 'r', id: 'press-layer.corner', label: 'Corner', x: wash.x, y: wash.y, r: washR },
        ],
      },
      {
        id: 'focus-ring',
        label: 'Focus ring',
        side: 'end',
        level: at.ring,
        x: pmBtnX,
        y: btnY,
        w: btnW,
        h: btnH,
        r: btnR,
        paint: keys ? { kind: 'box', ring: { w: 1, color: v('brand-primary') } } : none,
        context: ['meridiem-pair', 'meridiem-fill'],
        frame: pairFrame,
        dims: [
          { kind: 'h', id: 'focus-ring.width', label: 'Width', x1: pmBtnX, x2: pmBtnX + btnW, ya: btnY, yb: btnY, edge: 0, side: 'above' },
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', token: 'radius.md - 3', x: pmBtnX, y: btnY, r: btnR },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', x1: pmBtnX + btnW - 1, x2: pmBtnX + btnW, y: unit / 2 },
        ],
      },
      {
        id: 'meridiem-label',
        label: 'AM, PM',
        side: 'end',
        level: at.words,
        x: amX,
        y: labelY,
        w: pmLX + pmW - amX,
        h: 20,
        r: 0,
        paint: {
          kind: 'group',
          each: true,
          bits: [
            { x: amX, y: labelY, w: amW, h: 20, r: 0, paint: text('AM', 14, 20, 500, pm ? quiet : ink) },
            { ...pmLabel, r: 0, paint: text('PM', 14 * pmBy, 20 * pmBy, 500, pm ? ink : quiet) },
          ],
        },
        context: ['meridiem-pair', 'meridiem-fill'],
        frame: pairFrame,
        dims: [
          { kind: 'v', id: 'meridiem-label.line', label: 'Line height', token: 'labelSmall 14/20', y1: labelY, y2: labelY + 20, xa: amX, xb: amX, edge: pairX, side: 'start' },
          { kind: 'h', id: 'meridiem-label.box', label: 'Centred in', x1: amBtnX, x2: amBtnX + btnW, ya: labelY + 20, yb: labelY + 20, edge: unit, side: 'below' },
        ],
      },
      {
        id: 'suggestions-label',
        label: 'Heading',
        side: 'start',
        level: at.heading,
        x: 0,
        y: headY,
        w: headW,
        h: 20,
        r: 0,
        paint: text(headText, 14, 20, 500, quiet),
        context: ['hour-segment', 'number', 'colon-separator', 'minute-segment', 'meridiem-pair', 'meridiem-fill', 'meridiem-label', 'suggestion-chip', 'chip-source', 'chip-label'],
        frame: whole,
        dims: [
          { kind: 'v', id: 'suggestions-label.line', label: 'Line height', token: 'kicker 14/20', y1: headY, y2: headY + 20, xa: headW, xb: headW, edge: headW, side: 'end' },
          { kind: 'v', id: 'suggestions-label.above', label: 'Gap above', token: 's2', y1: unit, y2: headY, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'suggestions-label.below', label: 'Gap below', token: 's1', y1: headY + 20, y2: chipY, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'suggestion-chip',
        label: 'Suggestion',
        side: 'start',
        level: at.chip,
        x: c1.x,
        y: chipY,
        w: c1.w,
        h: chipH,
        r: chipH / 2,
        ground: true,
        anchor: { x: c1.x, y: chipY + chipH / 2 },
        paint: { kind: 'group', each: true, bits: [{ x: c1.x, y: chipY, w: c1.w, h: chipH, r: chipH / 2, paint: chipBox }] },
        rest: { level: at.rest, bits: [{ x: c2.x, y: chipY, w: c2.w, h: chipH, r: chipH / 2, paint: chipBox }] },
        seat,
        context: [],
        frame: chipsFrame,
        dims: [
          { kind: 'v', id: 'suggestion-chip.height', label: 'Height', token: 'standardTapTarget', y1: chipY, y2: chipY + chipH, xa: c1.x, xb: c1.x, edge: c1.x, side: 'start' },
          { kind: 'r', id: 'suggestion-chip.corner', label: 'Corner', token: 'radius.pill', x: c1.x, y: chipY, r: chipH / 2 },
          { kind: 'h', id: 'suggestion-chip.gap', label: 'Gap', token: 's2', x1: c1.x + c1.w, x2: c2.x, ya: chipY + chipH / 2, yb: chipY + chipH / 2, edge: chipY + chipH, side: 'below' },
          { kind: 'in', id: 'suggestion-chip.border', label: 'Border', x1: c1.x + c1.w - 1, x2: c1.x + c1.w, y: chipY + chipH / 2 },
        ],
      },
      {
        id: 'chip-source',
        label: 'Source',
        side: 'start',
        level: at.source,
        x: srcX(c1),
        y: srcY,
        w: c1.srcW,
        h: 20,
        r: 0,
        paint: { kind: 'group', each: true, bits: [{ x: srcX(c1), y: srcY, w: c1.srcW, h: 20, r: 0, paint: text(CHIPS[0]!.source, 14, 20, 500, quiet, true) }] },
        rest: { level: at.rest, bits: [{ x: srcX(c2), y: srcY, w: c2.srcW, h: 20, r: 0, paint: text(CHIPS[1]!.source, 14, 20, 500, quiet, true) }] },
        seat,
        context: ['suggestion-chip', 'chip-label'],
        frame: chipsFrame,
        dims: [
          { kind: 'v', id: 'chip-source.line', label: 'Line height', token: 'kicker 14/20', y1: srcY, y2: srcY + 20, xa: srcX(c1), xb: srcX(c1), edge: c1.x, side: 'start' },
          { kind: 'h', id: 'chip-source.pad', label: 'Side padding', token: 's3', x1: c1.x, x2: srcX(c1), ya: chipY + chipH / 2, yb: srcY + 20, edge: chipY + chipH, side: 'below' },
          { kind: 'h', id: 'chip-source.gap', label: 'Gap', token: 's1', x1: srcX(c1) + c1.srcW, x2: lblX(c1), ya: srcY, yb: lblY, edge: chipY, side: 'above' },
        ],
      },
      {
        id: 'chip-label',
        label: 'Time',
        side: 'end',
        level: at.time,
        x: lblX(c1),
        y: lblY,
        w: c1.lblW,
        h: 16,
        r: 0,
        paint: { kind: 'group', each: true, bits: [{ x: lblX(c1), y: lblY, w: c1.lblW, h: 16, r: 0, paint: text(CHIPS[0]!.label, 12, 16, 400, quiet, true) }] },
        rest: { level: at.rest, bits: [{ x: lblX(c2), y: lblY, w: c2.lblW, h: 16, r: 0, paint: text(CHIPS[1]!.label, 12, 16, 400, quiet, true) }] },
        seat,
        // What it sits on: the chip. Its line height stands where the source would be.
        context: ['suggestion-chip'],
        frame: chipsFrame,
        dims: [
          { kind: 'v', id: 'chip-label.line', label: 'Line height', token: 'metadata 12/16', y1: lblY, y2: lblY + 16, xa: lblX(c1), xb: lblX(c1), edge: lblX(c1), side: 'start' },
          { kind: 'h', id: 'chip-label.pad', label: 'End padding', token: 's3', x1: lblX(c1) + c1.lblW, x2: c1.x + c1.w, ya: lblY + 16, yb: chipY + chipH / 2, edge: chipY + chipH, side: 'below' },
        ],
      },
    ];
    return pieces;
  },
};

export default timePicker;
