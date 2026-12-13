import { none, v, type Bit, type Dim, type Model, type Piece, type Rect, type Solo } from '../exploded-types';

/** The press wash: 6% of the ink over the button. */
const WASH = `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)`;

/** The amount as the box shows it at rest in each unit: the specimen's 250, in dollars, then kept
    as a percentage when the unit changes (the number stays, padded to two places). */
const MONEY = '$250.00';
const PERCENT = '250.00%';
const ZERO = '0.00';

/** The amount picker inside its Field, at the comfortable density and the width the gallery gives
    it: the Field's label 6 above the box, the box 56 high because the picker's row is 48 with 4
    above and below, padded 16 at each side. In the row: the amount editor, 8, then the unit toggle
    with its thumb under the chosen unit. The states are the same box used: empty, a finger on the
    percent button, percent chosen (the thumb slides there) and percent reached by the keyboard. */
const fixedPercentPicker: Model = {
  id: 'fixed-percent-picker',
  name: 'Fixed percent picker',
  names: [
    { id: 'label', label: 'Label' },
    { id: 'unit-label', label: 'Unit label', side: 'end' },
    { id: 'focus-ring', label: 'Focus ring', side: 'end' },
    { id: 'press-layer', label: 'Press layer', side: 'end' },
    { id: 'amount-text', label: 'Amount' },
    { id: 'unit-button', label: 'Unit button', side: 'end' },
    { id: 'placeholder', label: 'Placeholder' },
    { id: 'thumb', label: 'Thumb', side: 'end' },
    { id: 'amount-editor', label: 'Amount editor' },
    { id: 'unit-toggle', label: 'Unit toggle', side: 'end' },
    { id: 'tenant', label: 'Control' },
    { id: 'enclosure', label: 'Box' },
  ],
  gap: 44,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'empty', label: 'Empty' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'percent', label: 'Percent' },
    { id: 'keyboard', label: 'Keyboard' },
  ],
  build(env, state) {
    const empty = state === 'empty';
    const pressed = state === 'pressed';
    const percent = state === 'percent' || state === 'keyboard';
    const keys = state === 'keyboard';

    /** Tabular figures: every digit as wide as the face's 4. */
    const tab = (text: string, size: number, weight: number) => env.text(text.replace(/[0-9]/g, '4'), size, weight);

    const W = 320;
    const pad = 16;
    const md = env.radius('md');

    // The label row, 20 high, then 6 down to the box.
    const labelText = 'Contribution';
    const labelW = env.text(labelText, 14, 500);
    const rowH = 20;
    const ey = rowH + 6;

    // The box: the picker's row, 4 down, 48 high, 4 up, so 56; the control padded 16 at each side.
    const rowY = ey + 4;
    const unit = 48;
    const eh = 4 + unit + 4;
    const encR = Math.min(md, eh / 2);

    // In the row: the toggle at the end, two buttons of 48; 8 before it, the editor takes the rest.
    const pairW = 2 * unit;
    const tx = W - pad - pairW;
    const edX = pad;
    const edW = tx - 8 - pad;
    const toggleR = Math.min(md, unit / 2);

    // The amount and the zero, on a 24 line, centred in the 48 high editor.
    const textY = rowY + (unit - 24) / 2;
    const zeroW = tab(ZERO, 16, 500);
    const amount = percent ? PERCENT : MONEY;

    // The thumb under the chosen button, 3 in from the track all round.
    const inset = 3;
    const thumbS = unit - 2 * inset;
    const thumbR = Math.min(Math.max(0, md - inset), thumbS / 2);
    const thumbX = tx + (percent ? unit : 0) + inset;
    const thumbY = rowY + inset;

    // The unit labels, centred in their buttons on a 20 line.
    const dollarW = env.text('$', 14, 500);
    const pctW = env.text('%', 14, 500);
    const pctSlot = tx + unit;
    const dollarX = tx + (unit - dollarW) / 2;
    const pctX = pctSlot + (unit - pctW) / 2;
    const labelY = rowY + (unit - 20) / 2;

    // The percent button pressed: its wash and its label shrink to 0.97 about the button's middle.
    // The wash only shows pressed, so it stands where it is then in every state.
    const k = 0.97;
    const cx = pctSlot + unit / 2;
    const cy = rowY + unit / 2;
    const squeeze = (r: Rect, by: number): Rect => ({ x: cx + (r.x - cx) * by, y: cy + (r.y - cy) * by, w: r.w * by, h: r.h * by });
    const face: Rect = { x: pctSlot + inset, y: thumbY, w: thumbS, h: thumbS };
    const wash = squeeze(face, k);
    const washR = thumbR * k;
    const pctBy = pressed ? k : 1;
    const pctLabel = squeeze({ x: pctX, y: labelY, w: pctW, h: 20 }, pctBy);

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
    const buttons: Bit[] = [
      { x: tx, y: rowY, w: unit, h: unit, r: 0, paint: none },
      { x: pctSlot, y: rowY, w: unit, h: unit, r: 0, paint: none },
    ];

    // How far forward each piece stands. The box is lowest and the label highest, so as the stack
    // opens up nothing passes over another. The control lies on the box; in it the editor and the
    // toggle share a plane, side by side. Over the toggle the thumb, the buttons, the press wash,
    // the focus ring and the two units, a full step apart; over the editor the zero, then the
    // amount, each between two of those, so the amount's long line never runs on into the buttons.
    const at = {
      enclosure: 0,
      tenant: 1,
      row: 2,
      placeholder: 3.5,
      amount: 5.5,
      thumb: 3,
      buttons: 4,
      press: 5,
      ring: 6,
      units: 7,
      label: 8,
    };

    const boxFrame: Rect = { x: -6, y: ey - 8, w: W + 12, h: eh + 16 };
    const editorFrame: Rect = { x: -6, y: ey - 8, w: tx + 6, h: eh + 16 };
    const toggleFrame: Rect = { x: tx - 10, y: rowY - 8, w: pairW + 20, h: unit + 16 };
    const lineDim = (id: string, y: number, x: number): Dim => ({ kind: 'v', id: `${id}.line`, label: 'Line height', token: 'label 16/24', y1: y, y2: y + 24, xa: x, xb: x, edge: 0, side: 'start' });
    const startPad = (id: string, y: number): Dim => ({ kind: 'h', id: `${id}.start`, label: 'Start padding', token: 's4', x1: 0, x2: pad, ya: ey + eh / 2, yb: y, edge: ey + eh, side: 'below' });

    const pieces: Piece[] = [
      {
        id: 'label',
        label: 'Label',
        side: 'start',
        level: at.label,
        x: 0,
        y: 0,
        w: labelW,
        h: rowH,
        r: 0,
        paint: text(labelText, 14, 20, 500, ink),
        context: ['enclosure'],
        frame: { x: -6, y: -8, w: labelW + 44, h: ey + 16 },
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'labelSmall 14/20', y1: 0, y2: rowH, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'label.below', label: 'Gap to box', token: 's1 + s1 / 2', y1: rowH, y2: ey, xa: labelW, xb: labelW, edge: labelW, side: 'end' },
        ],
      },
      {
        id: 'enclosure',
        label: 'Box',
        side: 'start',
        level: at.enclosure,
        ground: true,
        x: 0,
        y: ey,
        w: W,
        h: eh,
        r: encR,
        paint: { kind: 'box', fill: v('surfaces-surface'), ring: { w: 1, color: v(keys ? 'brand-primary' : 'hairlines-line-control') } },
        context: [],
        frame: boxFrame,
        dims: [
          { kind: 'v', id: 'enclosure.height', label: 'Height', token: 'standardTapTarget + 2 × s1', y1: ey, y2: ey + eh, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'r', id: 'enclosure.corner', label: 'Corner', token: 'radius.md', x: 0, y: ey, r: encR },
          { kind: 'in', id: 'enclosure.stroke', label: 'Border', x1: W - 1, x2: W, y: ey + eh / 2 },
        ],
      },
      {
        id: 'tenant',
        label: 'Control',
        side: 'start',
        level: at.tenant,
        x: pad,
        y: ey,
        w: W - 2 * pad,
        h: eh,
        r: 0,
        paint: none,
        context: ['enclosure', 'unit-toggle'],
        frame: boxFrame,
        dims: [
          { kind: 'v', id: 'tenant.height', label: 'Height', y1: ey, y2: ey + eh, xa: W - pad, xb: W - pad, edge: W, side: 'end' },
          { kind: 'h', id: 'tenant.start', label: 'Start padding', token: 's4', x1: 0, x2: pad, ya: ey + eh / 2, yb: ey + eh, edge: ey + eh, side: 'below' },
          { kind: 'h', id: 'tenant.end', label: 'End padding', token: 's4', x1: W - pad, x2: W, ya: ey + eh, yb: ey + eh / 2, edge: ey + eh, side: 'below' },
        ],
      },
      {
        id: 'amount-editor',
        label: 'Amount editor',
        side: 'start',
        level: at.row,
        x: edX,
        y: rowY,
        w: edW,
        h: unit,
        r: 0,
        paint: none,
        context: ['enclosure', 'unit-toggle'],
        frame: boxFrame,
        dims: [
          { kind: 'v', id: 'amount-editor.height', label: 'Height', token: 'standardTapTarget', y1: rowY, y2: rowY + unit, xa: edX, xb: edX, edge: 0, side: 'start' },
          startPad('amount-editor', rowY + unit),
          { kind: 'h', id: 'amount-editor.gap', label: 'Gap to toggle', token: 's2', x1: edX + edW, x2: tx, ya: rowY + unit, yb: rowY + unit, edge: ey + eh, side: 'below' },
        ],
      },
      {
        id: 'placeholder',
        label: 'Placeholder',
        side: 'start',
        level: at.placeholder,
        x: edX,
        y: textY,
        w: zeroW,
        h: 24,
        r: 0,
        paint: empty ? text(ZERO, 16, 24, 500, v('ink-quaternary'), true) : none,
        context: ['enclosure'],
        frame: { x: -6, y: ey - 8, w: pad + zeroW + 40, h: eh + 16 },
        dims: [lineDim('placeholder', textY, edX), startPad('placeholder', textY + 24)],
      },
      {
        id: 'amount-text',
        label: 'Amount',
        side: 'start',
        level: at.amount,
        x: edX,
        y: textY,
        w: edW,
        h: 24,
        r: 0,
        anchor: { x: edX, y: textY },
        paint: empty ? none : text(amount, 16, 24, 500, ink, true),
        context: ['enclosure'],
        frame: editorFrame,
        dims: [lineDim('amount-text', textY, edX), startPad('amount-text', textY + 24)],
      },
      {
        id: 'unit-toggle',
        label: 'Unit toggle',
        side: 'end',
        level: at.row,
        x: tx,
        y: rowY,
        w: pairW,
        h: unit,
        r: toggleR,
        paint: { kind: 'box', fill: v('surfaces-surface2') },
        context: ['enclosure'],
        frame: { x: tx - 24, y: ey - 8, w: W - tx + 30, h: eh + 16 },
        dims: [
          { kind: 'h', id: 'unit-toggle.width', label: 'Width', token: '2 × standardTapTarget', x1: tx, x2: tx + pairW, ya: rowY, yb: rowY, edge: ey, side: 'above' },
          // The top padding and the height stand one under the other at the end, clear of the corner.
          { kind: 'v', id: 'unit-toggle.top', label: 'Top padding', token: 's1', y1: ey, y2: rowY, xa: W, xb: tx + pairW, edge: W, side: 'end' },
          { kind: 'v', id: 'unit-toggle.height', label: 'Height', token: 'standardTapTarget', y1: rowY, y2: rowY + unit, xa: tx + pairW, xb: tx + pairW, edge: W, side: 'end' },
          { kind: 'r', id: 'unit-toggle.corner', label: 'Corner', token: 'radius.md', x: tx, y: rowY, r: toggleR },
        ],
      },
      {
        id: 'thumb',
        label: 'Thumb',
        side: 'end',
        level: at.thumb,
        x: thumbX,
        y: thumbY,
        w: thumbS,
        h: thumbS,
        r: thumbR,
        paint: { kind: 'box', fill: v('surfaces-surface'), ring: { w: 1, color: v('ink-tertiary') } },
        context: ['unit-toggle'],
        frame: toggleFrame,
        dims: [
          { kind: 'h', id: 'thumb.width', label: 'Width', x1: thumbX, x2: thumbX + thumbS, ya: thumbY, yb: thumbY, edge: rowY, side: 'above' },
          // The height stands on the side of the thumb towards the other button, the inset on the
          // side towards the end of the track.
          percent
            ? { kind: 'v', id: 'thumb.height', label: 'Height', y1: thumbY, y2: thumbY + thumbS, xa: thumbX, xb: thumbX, edge: thumbX, side: 'start', level: 1 }
            : { kind: 'v', id: 'thumb.height', label: 'Height', y1: thumbY, y2: thumbY + thumbS, xa: thumbX + thumbS, xb: thumbX + thumbS, edge: thumbX + thumbS, side: 'end' },
          percent
            ? { kind: 'in', id: 'thumb.inset', label: 'Inset', token: 'binaryChoiceInset', x1: thumbX + thumbS, x2: tx + pairW, y: cy }
            : { kind: 'in', id: 'thumb.inset', label: 'Inset', token: 'binaryChoiceInset', x1: tx, x2: thumbX, y: cy },
          { kind: 'r', id: 'thumb.corner', label: 'Corner', token: 'radius.md - 3', x: thumbX, y: thumbY, r: thumbR },
        ],
      },
      {
        id: 'unit-button',
        label: 'Unit button',
        side: 'end',
        level: at.buttons,
        x: tx,
        y: rowY,
        w: pairW,
        h: unit,
        r: 0,
        paint: { kind: 'group', each: true, bits: buttons },
        context: ['unit-toggle', 'thumb', 'unit-label'],
        frame: toggleFrame,
        dims: [
          { kind: 'h', id: 'unit-button.width', label: 'Width', token: 'standardTapTarget', x1: tx, x2: tx + unit, ya: rowY, yb: rowY, edge: rowY, side: 'above' },
          { kind: 'h', id: 'unit-button.second', label: 'Same width', token: 'standardTapTarget', x1: pctSlot, x2: tx + pairW, ya: rowY, yb: rowY, edge: rowY, side: 'above' },
          { kind: 'v', id: 'unit-button.height', label: 'Height', token: 'standardTapTarget', y1: rowY, y2: rowY + unit, xa: tx + pairW, xb: tx + pairW, edge: tx + pairW, side: 'end' },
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
        context: ['unit-toggle', 'thumb'],
        frame: toggleFrame,
        dims: [
          // The thumb's face, 42, shrunk by the press.
          { kind: 'h', id: 'press-layer.width', label: 'Width', token: 'thumb × pressScale', x1: wash.x, x2: wash.x + wash.w, ya: wash.y, yb: wash.y, edge: rowY, side: 'above' },
          { kind: 'v', id: 'press-layer.height', label: 'Height', token: 'thumb × pressScale', y1: wash.y, y2: wash.y + wash.h, xa: wash.x + wash.w, xb: wash.x + wash.w, edge: tx + pairW, side: 'end' },
        ],
      },
      {
        id: 'focus-ring',
        label: 'Focus ring',
        side: 'end',
        level: at.ring,
        ...face,
        r: thumbR,
        paint: keys ? { kind: 'box', ring: { w: 1, color: v('brand-primary') } } : none,
        context: ['unit-toggle', 'thumb'],
        frame: toggleFrame,
        dims: [
          { kind: 'h', id: 'focus-ring.width', label: 'Width', x1: face.x, x2: face.x + face.w, ya: face.y, yb: face.y, edge: rowY, side: 'above' },
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', token: 'radius.md - 3', x: face.x, y: face.y, r: thumbR },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', x1: face.x + face.w - 1, x2: face.x + face.w, y: cy },
        ],
      },
      {
        id: 'unit-label',
        label: 'Unit label',
        side: 'end',
        level: at.units,
        x: dollarX,
        y: labelY,
        w: pctX + pctW - dollarX,
        h: 20,
        r: 0,
        paint: {
          kind: 'group',
          each: true,
          bits: [
            { x: dollarX, y: labelY, w: dollarW, h: 20, r: 0, paint: text('$', 14, 20, 500, percent ? quiet : ink) },
            { ...pctLabel, r: 0, paint: text('%', 14 * pctBy, 20 * pctBy, 500, percent ? ink : quiet) },
          ],
        },
        context: ['unit-toggle', 'thumb'],
        frame: toggleFrame,
        // The measures stand on the glyph the thumb is not under, on the track's free end, so their
        // lines start at the glyph and never cross the thumb. Pressed, the percent sign is shrunk.
        dims: [
          percent
            ? { kind: 'v', id: 'unit-label.line', label: 'Line height', token: 'labelSmall 14/20', y1: labelY, y2: labelY + 20, xa: dollarX, xb: dollarX, edge: tx, side: 'start' }
            : {
                kind: 'v',
                id: 'unit-label.line',
                label: 'Line height',
                token: pressed ? '14/20 × pressScale' : 'labelSmall 14/20',
                y1: pctLabel.y,
                y2: pctLabel.y + pctLabel.h,
                xa: pctLabel.x + pctLabel.w,
                xb: pctLabel.x + pctLabel.w,
                edge: tx + pairW,
                side: 'end',
              },
          { kind: 'h', id: 'unit-label.box', label: 'Centred in', token: 'standardTapTarget', x1: percent ? tx : pctSlot, x2: (percent ? tx : pctSlot) + unit, ya: labelY + 20, yb: labelY + 20, edge: rowY + unit, side: 'below' },
        ],
      },
    ];
    return pieces;
  },
};

export default fixedPercentPicker;
