import { none, v, type Bit, type Dim, type Model, type Paint, type Rect } from '../exploded-types';

/** The glyphs, as lines on a 24 grid: the eye, the close and the danger x in a circle. */
const EYE = 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12ZM12 8.75a3.25 3.25 0 1 0 0 6.5a3.25 3.25 0 1 0 0-6.5Z';
const CLOSE = 'M6 6l12 12M18 6 6 18';
const CANCEL = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18ZM9 9l6 6M15 9l-6 6';

type Trailing = 'unit' | 'eye' | 'clear';
type Look = 'idle' | 'focus' | 'error';

/** What the Field holds in each state. The trailing place takes one thing at most, so the clear
    button is shown on an email field and the show button on a password field, as the variants
    above have them; the other states are the hours field with its unit. */
interface Form {
  label: string;
  required: boolean;
  value: string;
  trailing: Trailing;
  look: Look;
  help?: string;
  error?: string;
}

const FORMS: Record<string, Form> = {
  empty: { label: 'Hours', required: true, value: '', trailing: 'unit', look: 'idle', help: 'Available: 16 hours' },
  filled: { label: 'Hours', required: true, value: '7.5', trailing: 'unit', look: 'idle', help: 'Available: 16 hours' },
  focused: { label: 'Email', required: false, value: 'sam.rivera@example.com', trailing: 'clear', look: 'focus', help: 'Your receipt goes here.' },
  error: { label: 'Hours', required: true, value: '20.0', trailing: 'unit', look: 'error', error: 'Only 16 hours are available.' },
  password: { label: 'Password', required: false, value: '•'.repeat(14), trailing: 'eye', look: 'idle' },
};

/** A Field round a text input, the spec's numbers at the comfortable density: the label row, the
    box with the typing area and its one trailing thing, and the line below for help or an error. */
const textInput: Model = {
  id: 'text-input',
  name: 'Text input',
  names: [
    { id: 'required-mark', label: 'Required mark', side: 'end' },
    { id: 'clear-button', label: 'Clear button', side: 'end' },
    { id: 'eye-toggle', label: 'Show button', side: 'end' },
    { id: 'unit', label: 'Unit', side: 'end' },
    { id: 'label', label: 'Label' },
    { id: 'editable-region', label: 'Typing area' },
    { id: 'placeholder', label: 'Hint' },
    { id: 'enclosure', label: 'Box' },
    { id: 'foot', label: 'Help line' },
  ],
  gap: 36,
  states: [
    { id: 'empty', label: 'Empty' },
    { id: 'filled', label: 'Filled' },
    { id: 'focused', label: 'Focused' },
    { id: 'error', label: 'Error' },
    { id: 'password', label: 'Password' },
  ],
  build(env, state) {
    const form = FORMS[state] ?? FORMS.empty!;
    const W = 320;
    const pad = 16;
    const md = env.radius('md');

    // The label row: the label, then the red asterisk 2 after it, in the label's own 20 high line.
    const rowH = 20;
    const labelW = env.text(form.label, 14, 500);
    const bx = labelW + 2;
    const by = 0;
    const bw = env.text('*', 15, 700);
    const bh = rowH;

    // The box, 6 under the row, and the row inside it: the typing area centred, the trailing thing
    // at the end.
    const ey = rowH + 6;
    const eh = 48;
    const ry = ey + (eh - 44) / 2;
    const ly = ey + (eh - 24) / 2;
    const unitW = env.text('HOURS', 12, 400);
    const ux = W - pad - unitW;
    const uy = ey + (eh - 16) / 2;
    const tx = W - pad - 48;
    const ix = W - pad - 20;
    const iy = ey + (eh - 20) / 2;
    const rw = form.trailing === 'unit' ? ux - 8 - pad : tx - pad;
    const hintW = env.text('0.0', 16, 400);
    const valueW = env.text(form.value, 16, 400);

    // The line below: 4 under the box, 20 high whatever it holds.
    const fy = ey + eh + 4;
    const fh = 20;
    const msgW = env.text(form.error ?? '', 12, 400);

    const ring = v(form.look === 'error' ? 'negative-color' : form.look === 'focus' ? 'brand-primary' : 'hairlines-line-control');
    const region: Rect = { x: pad, y: ry, w: rw, h: 44 };
    const tap: Rect = { x: tx, y: ey, w: 48, h: 48 };
    const trailingId = form.trailing === 'unit' ? 'unit' : form.trailing === 'eye' ? 'eye-toggle' : 'clear-button';

    const regionPaint: Paint = form.value
      ? {
          kind: 'group',
          bits: [
            { ...region, r: 0, paint: none },
            { x: pad, y: ly, w: valueW, h: 24, r: 0, paint: { kind: 'text', text: form.value, size: 16, line: 24, weight: 400, color: v('ink-primary') } },
            ...(form.look === 'focus' ? [{ x: pad + valueW, y: ly + 2, w: 2, h: 20, r: 0, paint: { kind: 'box' as const, fill: v('brand-primary') } }] : []),
          ],
        }
      : none;
    const button = (d: string, color: string): Paint => ({
      kind: 'group',
      bits: [
        { ...tap, r: 0, paint: none },
        { x: ix, y: iy, w: 20, h: 20, r: 0, paint: { kind: 'icon', d, view: 24, stroke: 2, color } },
      ],
    });
    const errorBits: Bit[] = [
      { x: 0, y: fy + 1, w: 18, h: 18, r: 0, paint: { kind: 'icon', d: CANCEL, view: 24, stroke: 2, color: v('negative-color') } },
      { x: 26, y: fy + 2, w: msgW, h: 16, r: 0, paint: { kind: 'text', text: form.error ?? '', size: 12, line: 16, weight: 400, color: v('negative-color') } },
    ];
    const footPaint: Paint = form.error
      ? { kind: 'group', bits: errorBits }
      : form.help
        ? { kind: 'text', text: form.help, size: 14, line: 20, weight: 400, color: v('ink-secondary') }
        : none;

    // How far forward each piece stands. The line below is furthest back and the label row
    // furthest forward, so as the stack opens up and to the right nothing passes over the box.
    // In the box, the hint lies under the typing area; the unit is beside it; the two buttons,
    // which take the same place, stand a step apart over it.
    // The line below is a little off the floor, so it is clear of the shadow the rest throws there.
    // A form has one trailing thing, and the others are not in it: the label stands just above the
    // pieces that are.
    const at = { foot: 0.6, enclosure: 1.6, placeholder: 2.6, region: 3.6, unit: 3.6, eye: 4.6, clear: 4.6, label: form.trailing === 'unit' ? 4.6 : 5.6 };

    const boxFrame: Rect = { x: -6, y: ey - 8, w: W + 12, h: eh + 16 };
    const endFrame: Rect = { x: tx - 26, y: ey - 8, w: W - tx + 32, h: eh + 16 };
    const buttonDims = (id: string): Dim[] => [
      { kind: 'h', id: `${id}.width`, label: 'Width', token: 'standardTapTarget', x1: tx, x2: tx + 48, ya: ey, yb: ey, edge: ey, side: 'above' },
      { kind: 'v', id: `${id}.height`, label: 'Height', token: 'standardTapTarget', y1: ey, y2: ey + eh, xa: tx + 48, xb: tx + 48, edge: W, side: 'end' },
      { kind: 'h', id: `${id}.icon`, label: 'Icon', token: 's5', x1: ix, x2: ix + 20, ya: iy + 20, yb: iy + 20, edge: ey + eh, side: 'below' },
      { kind: 'h', id: `${id}.inset`, label: 'End padding', token: 's4', x1: W - pad, x2: W, ya: ey + eh, yb: ey + eh / 2, edge: ey + eh, side: 'below', level: 1 },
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
        paint: { kind: 'text', text: form.label, size: 14, line: 20, weight: 500, color: v('ink-primary') },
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
        absent: !form.required,
        paint: { kind: 'text', text: '*', size: 15, line: bh, weight: 700, color: v('negative-color') },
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
        paint: { kind: 'box', fill: v('surfaces-surface'), ring: { w: 1, color: ring } },
        context: [],
        frame: boxFrame,
        dims: [
          { kind: 'h', id: 'enclosure.width', label: 'Width', x1: 0, x2: W, ya: ey, yb: ey, edge: ey, side: 'above' },
          { kind: 'v', id: 'enclosure.height', label: 'Height', token: 'controlH', y1: ey, y2: ey + eh, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'r', id: 'enclosure.corner', label: 'Corner', token: 'radius.md', x: 0, y: ey, r: md },
          { kind: 'in', id: 'enclosure.stroke', label: 'Border', x1: W - 1, x2: W, y: ey + eh / 2 },
        ],
      },
      {
        id: 'placeholder',
        label: 'Hint',
        side: 'start',
        level: at.placeholder,
        x: pad,
        y: ly,
        w: hintW,
        h: 24,
        r: 0,
        paint: form.value ? none : { kind: 'text', text: '0.0', size: 16, line: 24, weight: 400, color: v('ink-secondary') },
        context: ['enclosure'],
        frame: { x: -6, y: ey - 8, w: pad + hintW + 30, h: eh + 16 },
        dims: [
          { kind: 'v', id: 'placeholder.line', label: 'Line height', token: 'fieldValue 16/24', y1: ly, y2: ly + 24, xa: pad, xb: pad, edge: 0, side: 'start' },
          { kind: 'h', id: 'placeholder.width', label: 'Width', x1: pad, x2: pad + hintW, ya: ly, yb: ly, edge: ey, side: 'above' },
          { kind: 'h', id: 'placeholder.inset', label: 'Side padding', token: 's4', x1: 0, x2: pad, ya: ey + eh / 2, yb: ly + 24, edge: ey + eh, side: 'below' },
        ],
      },
      {
        id: 'editable-region',
        label: 'Typing area',
        side: 'start',
        level: at.region,
        ...region,
        r: 0,
        paint: regionPaint,
        context: ['enclosure', trailingId],
        frame: boxFrame,
        dims: [
          { kind: 'h', id: 'editable-region.width', label: 'Width', x1: pad, x2: pad + rw, ya: ry, yb: ry, edge: ey, side: 'above' },
          { kind: 'v', id: 'editable-region.height', label: 'Height', token: 'touchTarget', y1: ry, y2: ry + 44, xa: pad, xb: pad, edge: 0, side: 'start' },
          { kind: 'h', id: 'editable-region.inset', label: 'Side padding', token: 's4', x1: 0, x2: pad, ya: ey + eh / 2, yb: ry + 44, edge: ey + eh, side: 'below' },
        ],
      },
      {
        id: 'unit',
        label: 'Unit',
        side: 'end',
        level: at.unit,
        x: ux,
        y: uy,
        w: unitW,
        h: 16,
        r: 0,
        absent: form.trailing !== 'unit',
        paint: { kind: 'text', text: 'HOURS', size: 12, line: 16, weight: 400, tabular: true, color: v('ink-secondary') },
        context: ['enclosure', 'editable-region'],
        frame: { x: ux - 32, y: ey - 8, w: W - ux + 38, h: eh + 16 },
        dims: [
          { kind: 'h', id: 'unit.gap', label: 'Gap', token: 's2', x1: ux - 8, x2: ux, ya: ry, yb: uy, edge: ey, side: 'above' },
          { kind: 'v', id: 'unit.line', label: 'Line height', token: 'metadata 12/16', y1: uy, y2: uy + 16, xa: ux + unitW, xb: ux + unitW, edge: W, side: 'end' },
          { kind: 'h', id: 'unit.inset', label: 'End padding', token: 's4', x1: W - pad, x2: W, ya: uy + 16, yb: ey + eh / 2, edge: ey + eh, side: 'below' },
        ],
      },
      {
        id: 'eye-toggle',
        label: 'Show button',
        side: 'end',
        level: at.eye,
        ...tap,
        r: 0,
        absent: form.trailing !== 'eye',
        paint: button(EYE, v('ink-secondary')),
        context: ['enclosure', 'editable-region'],
        frame: endFrame,
        dims: buttonDims('eye-toggle'),
      },
      {
        id: 'clear-button',
        label: 'Clear button',
        side: 'end',
        level: at.clear,
        ...tap,
        r: 0,
        absent: form.trailing !== 'clear',
        paint: button(CLOSE, v('ink-quaternary')),
        context: ['enclosure', 'editable-region'],
        frame: endFrame,
        dims: buttonDims('clear-button'),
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
        dims: form.error
          ? [
              { kind: 'v', id: 'foot.line', label: 'Line height', token: 'bodySmall 14/20', y1: fy, y2: fy + fh, xa: 0, xb: 0, edge: 0, side: 'start' },
              { kind: 'v', id: 'foot.gap', label: 'Gap to box', token: 's1', y1: ey + eh, y2: fy, xa: md, xb: 0, edge: 0, side: 'start', level: 1 },
              { kind: 'h', id: 'foot.icon', label: 'Icon', x1: 0, x2: 18, ya: fy + 19, yb: fy + 19, edge: fy + fh, side: 'below' },
              { kind: 'h', id: 'foot.iconGap', label: 'Icon gap', token: 's2', x1: 18, x2: 26, ya: fy + 10, yb: fy + 18, edge: fy + fh, side: 'below', level: 1 },
            ]
          : [
              { kind: 'v', id: 'foot.line', label: 'Line height', token: 'bodySmall 14/20', y1: fy, y2: fy + fh, xa: 0, xb: 0, edge: 0, side: 'start' },
              { kind: 'v', id: 'foot.gap', label: 'Gap to box', token: 's1', y1: ey + eh, y2: fy, xa: W - md, xb: W, edge: W, side: 'end' },
              { kind: 'h', id: 'foot.width', label: 'Width', x1: 0, x2: W, ya: fy + fh, yb: fy + fh, edge: fy + fh, side: 'below' },
            ],
      },
    ];
  },
};

export default textInput;
