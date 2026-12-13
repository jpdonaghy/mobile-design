import { none, v, type Bit, type Dim, type Model, type Paint, type Rect } from '../exploded-types';

/** The danger glyph of the error line, as lines on a 24 grid: an x in a circle. */
const CANCEL = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18ZM9 9l6 6M15 9l-6 6';

type Look = 'idle' | 'focus' | 'error' | 'muted';

/** What the Field shows in each state: the hours question the gallery's first variant asks. */
interface Form {
  value: string;
  look: Look;
  help?: string;
  error?: string;
}

const HELP = 'Available: 16 hours';
const FORMS: Record<string, Form> = {
  rest: { value: '12', look: 'idle', help: HELP },
  focused: { value: '12', look: 'focus', help: HELP },
  error: { value: '24', look: 'error', error: 'Enter 16 hours or fewer.' },
  disabled: { value: '12', look: 'muted', help: HELP },
  'no-help': { value: '12', look: 'idle' },
};

/** The enclosure's fill and border in each look, first match wins (field.md, Variants). */
const BOX: Record<Look, { fill: string; border: string }> = {
  idle: { fill: 'surfaces-surface', border: 'hairlines-line-control' },
  focus: { fill: 'surfaces-surface', border: 'brand-primary' },
  error: { fill: 'surfaces-surface', border: 'negative-color' },
  muted: { fill: 'surfaces-surface2', border: 'hairlines-line' },
};

/** The frame a form question sits in, at the comfortable density and the width the gallery gives
    it: the label and the required mark, 6 above the box; the box with the control in it, padded
    16 at each side; and the one line below, 4 under the box, for help or an error. The control
    is a text input, drawn whole. */
const field: Model = {
  id: 'field',
  name: 'Field',
  names: [
    { id: 'required-mark', label: 'Required mark', side: 'end' },
    { id: 'label', label: 'Label' },
    { id: 'control', label: 'Control', side: 'end' },
    { id: 'enclosure', label: 'Box' },
    { id: 'foot', label: 'Help line' },
  ],
  gap: 36,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'focused', label: 'Focused' },
    { id: 'error', label: 'Error' },
    { id: 'disabled', label: 'Disabled' },
    { id: 'no-help', label: 'No help' },
  ],
  build(env, state) {
    const form = FORMS[state] ?? FORMS.rest!;
    const muted = form.look === 'muted';
    const W = 320;
    const pad = 16;
    const md = env.radius('md');

    // The label row: the label, then the red asterisk 2 after it, in the label's own 20 high line.
    const rowH = 20;
    const labelW = env.text('Hours', 14, 500);
    const bx = labelW + 2;
    const by = 0;
    const bw = env.text('*', 15, 700);
    const bh = rowH;

    // The box, 6 under the row, at least controlH tall, the control centred in it and padded 16
    // at each side.
    const ey = rowH + 6;
    const eh = 48;
    const cx = pad;
    const cw = W - 2 * pad;
    const vy = ey + (eh - 24) / 2;
    const valueW = env.text(form.value, 16, 400);

    // The line below: 4 under the box, 20 high whatever it holds. A one-line error is 18 high
    // (its glyph) and sits centred in the line.
    const fy = ey + eh + 4;
    const fh = 20;
    const msgW = env.text(form.error ?? '', 12, 400);

    const box = BOX[form.look];
    const control: Rect = { x: cx, y: ey, w: cw, h: eh };

    const controlPaint: Paint = {
      kind: 'group',
      bits: [
        { ...control, r: 0, paint: none },
        { x: cx, y: vy, w: valueW, h: 24, r: 0, paint: { kind: 'text', text: form.value, size: 16, line: 24, weight: 400, color: v(muted ? 'ink-quaternary' : 'ink-primary') } },
        ...(form.look === 'focus' ? [{ x: cx + valueW, y: vy + 2, w: 2, h: 20, r: 0, paint: { kind: 'box' as const, fill: v('brand-primary') } }] : []),
      ],
    };
    const errorBits: Bit[] = [
      { x: 0, y: fy + 1, w: 18, h: 18, r: 0, paint: { kind: 'icon', d: CANCEL, view: 24, stroke: 2, color: v('negative-color') } },
      { x: 26, y: fy + 2, w: msgW, h: 16, r: 0, paint: { kind: 'text', text: form.error ?? '', size: 12, line: 16, weight: 400, color: v('negative-color') } },
    ];
    const footPaint: Paint = form.error
      ? { kind: 'group', bits: errorBits }
      : form.help
        ? { kind: 'text', text: form.help, size: 14, line: 20, weight: 400, color: v('ink-secondary') }
        : none;

    // How far forward each piece stands. The line below is lowest and the label row highest, so
    // as the stack opens up and to the right nothing passes over the box. The control stands
    // well clear of the box it sits in. The help line is a little off the floor, clear of the
    // shadow the rest throws there.
    const at = { foot: 0.6, enclosure: 1.1, control: 2.3, label: 3.0 };

    const boxFrame: Rect = { x: -6, y: ey - 8, w: W + 12, h: eh + 16 };
    const footDims: Dim[] = form.error
      ? [
          { kind: 'v', id: 'foot.line', label: 'Line height', token: 'bodySmall 14/20', y1: fy, y2: fy + fh, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'foot.gap', label: 'Gap to box', token: 's1', y1: ey + eh, y2: fy, xa: md, xb: 0, edge: 0, side: 'start', level: 1 },
          { kind: 'h', id: 'foot.icon', label: 'Icon', x1: 0, x2: 18, ya: fy + 19, yb: fy + 19, edge: fy + fh, side: 'below' },
          { kind: 'h', id: 'foot.iconGap', label: 'Icon gap', token: 's2', x1: 18, x2: 26, ya: fy + 10, yb: fy + 18, edge: fy + fh, side: 'below', level: 1 },
        ]
      : [
          { kind: 'v', id: 'foot.line', label: 'Line height', token: 'bodySmall 14/20', y1: fy, y2: fy + fh, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'foot.gap', label: 'Gap to box', token: 's1', y1: ey + eh, y2: fy, xa: W - md, xb: W, edge: W, side: 'end' },
        ];

    return [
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
        paint: { kind: 'text', text: 'Hours', size: 14, line: 20, weight: 500, color: v(muted ? 'ink-secondary' : 'ink-primary') },
        context: ['required-mark', 'enclosure'],
        frame: { x: -6, y: -6, w: bx + bw + 12, h: ey + 14 },
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'labelSmall 14/20', y1: 0, y2: rowH, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'label.gap', label: 'Gap to the mark', token: 's1 / 2', x1: labelW, x2: bx, ya: 0, yb: by, edge: 0, side: 'above' },
          { kind: 'v', id: 'label.below', label: 'Gap to box', token: 's1 + s1 / 2', y1: rowH, y2: ey, xa: bx + bw, xb: bx + bw, edge: bx + bw, side: 'end' },
        ],
      },
      {
        id: 'required-mark',
        label: 'Required mark',
        side: 'end',
        level: at.label,
        x: bx,
        y: by,
        w: bw,
        h: bh,
        r: 0,
        paint: { kind: 'text', text: '*', size: 15, line: bh, weight: 700, color: v('negative-color') },
        // Framed close, on its own. The gap is drawn on the label's plate.
        context: [],
        frame: { x: bx - 14, y: -8, w: bw + 28, h: bh + 16 },
        dims: [],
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
        r: md,
        paint: { kind: 'box', fill: v(box.fill), ring: { w: 1, color: v(box.border) } },
        context: [],
        frame: boxFrame,
        dims: [
          { kind: 'v', id: 'enclosure.height', label: 'Height', token: 'controlH', y1: ey, y2: ey + eh, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'r', id: 'enclosure.corner', label: 'Corner', token: 'radius.md', x: 0, y: ey, r: md },
          { kind: 'in', id: 'enclosure.stroke', label: 'Border', x1: W - 1, x2: W, y: ey + eh / 2 },
        ],
      },
      {
        id: 'control',
        label: 'Control',
        side: 'end',
        level: at.control,
        ...control,
        r: 0,
        paint: controlPaint,
        context: ['enclosure'],
        frame: boxFrame,
        dims: [
          { kind: 'v', id: 'control.height', label: 'Height', y1: ey, y2: ey + eh, xa: cx + cw, xb: cx + cw, edge: W, side: 'end' },
          { kind: 'h', id: 'control.start', label: 'Start padding', token: 's4', x1: 0, x2: cx, ya: ey + eh / 2, yb: ey + eh, edge: ey + eh, side: 'below' },
          { kind: 'h', id: 'control.end', label: 'End padding', token: 's4', x1: cx + cw, x2: W, ya: ey + eh, yb: ey + eh / 2, edge: ey + eh, side: 'below' },
        ],
      },
      {
        id: 'foot',
        label: 'Help line',
        side: 'start',
        level: at.foot,
        x: 0,
        y: fy,
        w: W,
        h: fh,
        r: 0,
        paint: footPaint,
        context: ['enclosure'],
        // An error is framed close: the glyph, its gap and the message.
        frame: form.error ? { x: -8, y: fy - 12, w: 26 + msgW + 14, h: fh + 20 } : { x: -6, y: fy - 10, w: W + 12, h: fh + 16 },
        dims: footDims,
      },
    ];
  },
};

export default field;
