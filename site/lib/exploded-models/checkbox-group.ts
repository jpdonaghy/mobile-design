import { none, v, type Bit, type Model, type Paint, type Rect } from '../exploded-types';

const CHECK = 'M2.5 6.5 5 9l4.5-5.5';

const REASONS = ['The price', 'How fast it arrives', 'The service I got', 'The range on offer'];
const NOTES: Array<string | undefined> = ['Cheaper than the others.', 'Two days or less.', undefined, undefined];
const MESSAGE = 'Maximum of 2 reasons selected';

/** What each state shows: which rows are chosen, which wait, and the one change in look. */
const FORMS: Record<string, { chosen: number[]; waiting: number[]; message: boolean; text: boolean; error: boolean }> = {
  empty: { chosen: [], waiting: [], message: false, text: false, error: false },
  one: { chosen: [1], waiting: [], message: false, text: false, error: false },
  limit: { chosen: [0, 2], waiting: [1, 3], message: true, text: false, error: false },
  text: { chosen: [], waiting: [], message: false, text: true, error: false },
  error: { chosen: [], waiting: [], message: false, text: false, error: true },
};

/** Four checkbox rows with a hairline under all but the last, and a message under them once the
    limit is reached: the spec's numbers at the comfortable density, 360 wide. */
const checkboxGroup: Model = {
  id: 'checkbox-group',
  name: 'Checkbox group',
  names: [
    { id: 'label', label: 'Label', side: 'end' },
    { id: 'supporting-text', label: 'Supporting text', side: 'end' },
    { id: 'indicator', label: 'Box' },
    { id: 'message', label: 'Message', side: 'end' },
    { id: 'hairline', label: 'Hairline' },
    { id: 'rows', label: 'Rows' },
    { id: 'group', label: 'Group' },
  ],
  gap: 34,
  shade: 0.25,
  states: [
    { id: 'empty', label: 'Empty' },
    { id: 'one', label: 'One chosen' },
    { id: 'limit', label: 'At the limit' },
    { id: 'text', label: 'With text' },
    { id: 'error', label: 'Error' },
  ],
  build(env, state) {
    const f = FORMS[state] ?? FORMS.empty!;
    const W = 360;
    const padX = 20;
    const box = 22;
    const gapX = 12;
    const rowH = 56;
    const textRowH = 12 + 24 + 1 + 20 + 12;
    const line = 1;
    const bx = padX;
    const tx = bx + box + gapX;
    const xs = env.radius('xs');
    const glyph = 12;

    // Where each row stands: the first two grow when they carry a line of text.
    const hs = REASONS.map((_, i) => (f.text && i < 2 ? textRowH : rowH));
    const tops: number[] = [];
    let y = 0;
    hs.forEach((h, i) => {
      tops.push(y);
      y += h + (i < REASONS.length - 1 ? line : 0);
    });
    const rowsH = y;
    const withNote = (i: number) => f.text && i < 2;
    const labelY = (i: number) => tops[i]! + (withNote(i) ? 12 : 16);
    const boxY = (i: number) => tops[i]! + (withNote(i) ? 14 : 17);
    const hairY = (i: number) => tops[i]! + hs[i]!;
    const labelWs = REASONS.map((t) => env.text(t, 16, 500));
    const labelMax = Math.max(...labelWs);

    // The supporting lines stand where they do in the 'with text' state, in every state.
    const notesAt = [37, textRowH + line + 37];
    const noteWs = NOTES.slice(0, 2).map((t) => env.text(t!, 14, 400));
    const noteMax = Math.max(...noteWs);
    const messageY = 227 + 4;
    const messageW = W - 2 * padX;
    const groupH = rowsH + (f.message ? 24 : 0);

    const ink = (i: number) => (f.waiting.includes(i) ? v('ink-quaternary') : v('ink-primary'));

    const boxBits: Bit[] = [];
    const glyphs: Bit[] = [];
    REASONS.forEach((_, i) => {
      const on = f.chosen.includes(i);
      const wait = f.waiting.includes(i);
      const border = on
        ? wait
          ? v('ink-quaternary')
          : v('brand-primary')
        : wait
          ? v('hairlines-line')
          : f.error
            ? v('negative-color')
            : v('hairlines-line-control');
      const fill = on ? (wait ? v('ink-quaternary') : v('brand-primary')) : undefined;
      boxBits.push({ x: bx, y: boxY(i), w: box, h: box, r: xs, paint: { kind: 'box', fill, ring: { w: 2, color: border } } });
      glyphs.push({
        x: bx + (box - glyph) / 2,
        y: boxY(i) + (box - glyph) / 2,
        w: glyph,
        h: glyph,
        r: 0,
        paint: on ? { kind: 'icon', d: CHECK, view: 12, stroke: 1.8, color: v('brand-ink') } : none,
      });
    });
    const indicatorBits = [...boxBits, ...glyphs];
    const labelBits: Bit[] = REASONS.map((t, i) => ({
      x: tx,
      y: labelY(i),
      w: labelWs[i]!,
      h: 24,
      r: 0,
      paint: { kind: 'text', text: t, size: 16, line: 24, weight: 500, color: ink(i) },
    }));
    const hairBits: Bit[] = [0, 1, 2].map((i) => ({
      x: 0,
      y: hairY(i),
      w: W,
      h: line,
      r: 0,
      paint: { kind: 'box', fill: v('hairlines-line') },
    }));
    const noteBits: Bit[] = [0, 1].map((i) => ({
      x: tx,
      y: notesAt[i]!,
      w: noteWs[i]!,
      h: 20,
      r: 0,
      paint: { kind: 'text', text: NOTES[i]!, size: 14, line: 20, weight: 400, color: v('ink-secondary') },
    }));
    const notePaint: Paint = f.text ? { kind: 'group', each: true, bits: noteBits } : none;

    const firstBoxY = boxY(0);
    const lastBoxBottom = boxY(3) + box;
    const whole: Rect = { x: 0, y: 0, w: W, h: groupH };
    const base = { r: 0 };
    const start = { ...base, side: 'start' as const };
    const end = { ...base, side: 'end' as const };

    return [
      {
        ...start,
        id: 'group',
        label: 'Group',
        level: 0,
        ...whole,
        paint: none,
        context: ['hairline'],
        frame: whole,
        dims: [
          { kind: 'h', id: 'group.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'group.height', label: 'Height', y1: 0, y2: groupH, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        ...start,
        id: 'rows',
        label: 'Rows',
        level: 0.5,
        x: 0,
        y: 0,
        w: W,
        h: rowsH,
        paint: none,
        context: [],
        frame: whole,
        dims: [
          { kind: 'h', id: 'rows.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'rows.height', label: 'Height', y1: 0, y2: rowsH, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'v', id: 'rows.row', label: 'Row height', token: 'rowH', y1: 0, y2: hs[0]!, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'h', id: 'rows.pad', label: 'Side padding', token: 'padScreen', x1: 0, x2: padX, ya: rowsH, yb: rowsH, edge: rowsH, side: 'below' },
          ...(f.text ? [{ kind: 'v' as const, id: 'rows.padTop', label: 'Top padding', token: 's3', y1: 0, y2: 12, xa: W, xb: W, edge: W, side: 'end' as const }] : []),
        ],
      },
      {
        ...start,
        id: 'hairline',
        label: 'Hairline',
        level: 1,
        x: 0,
        y: hairY(0),
        w: W,
        h: hairY(2) + line - hairY(0),
        paint: { kind: 'group', each: true, bits: hairBits },
        context: [],
        frame: { x: 0, y: hairY(0) - 20, w: W, h: 41 },
        dims: [
          { kind: 'h', id: 'hairline.width', label: 'Width', x1: 0, x2: W, ya: hairY(0), yb: hairY(0), edge: hairY(0), side: 'above' },
          { kind: 'v', id: 'hairline.line', label: 'Hairline', token: 'hairlines.line', y1: hairY(0), y2: hairY(0) + line, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        ...start,
        id: 'indicator',
        label: 'Box',
        level: 2.8,
        x: bx,
        y: firstBoxY,
        w: box,
        h: lastBoxBottom - firstBoxY,
        paint: { kind: 'group', each: true, bits: indicatorBits },
        context: [],
        frame: { x: 0, y: 0, w: 64, h: hs[0]! },
        dims: [
          { kind: 'h', id: 'indicator.width', label: 'Width', x1: bx, x2: bx + box, ya: firstBoxY, yb: firstBoxY, edge: firstBoxY, side: 'above' },
          { kind: 'v', id: 'indicator.height', label: 'Height', y1: firstBoxY, y2: firstBoxY + box, xa: bx, xb: bx, edge: bx, side: 'start' },
          { kind: 'in', id: 'indicator.border', label: 'Border', x1: bx, x2: bx + 2, y: firstBoxY + box / 2 },
          { kind: 'r', id: 'indicator.corner', label: 'Corner', token: 'radius.xs', x: bx, y: firstBoxY, r: xs },
        ],
      },
      {
        ...end,
        id: 'label',
        label: 'Label',
        level: 2.8,
        x: tx,
        y: labelY(0),
        w: labelMax,
        h: labelY(3) + 24 - labelY(0),
        paint: { kind: 'group', each: true, bits: labelBits },
        context: ['indicator'],
        frame: { x: 0, y: 0, w: tx + labelMax + 20, h: hs[0]! },
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'label 16/24', y1: labelY(0), y2: labelY(0) + 24, xa: tx + labelWs[0]!, xb: tx + labelWs[0]!, edge: tx + labelWs[0]!, side: 'end' },
          { kind: 'h', id: 'label.gap', label: 'Gap to box', token: 's3', x1: bx + box, x2: tx, ya: boxY(0), yb: labelY(0), edge: labelY(0), side: 'above' },
        ],
      },
      {
        ...end,
        id: 'supporting-text',
        label: 'Supporting text',
        level: 2.6,
        x: tx,
        y: notesAt[0]!,
        w: noteMax,
        h: notesAt[1]! + 20 - notesAt[0]!,
        paint: notePaint,
        context: ['label'],
        frame: { x: 0, y: 0, w: tx + noteMax + 24, h: textRowH },
        dims: [
          { kind: 'v', id: 'supporting-text.line', label: 'Line height', token: 'bodySmall 14/20', y1: notesAt[0]!, y2: notesAt[0]! + 20, xa: tx + noteWs[0]!, xb: tx + noteWs[0]!, edge: tx + noteWs[0]!, side: 'end' },
          { kind: 'v', id: 'supporting-text.gap', label: 'Gap', token: 'listRowLineGap', y1: labelY(0) + 24, y2: notesAt[0]!, xa: tx, xb: tx, edge: tx, side: 'start' },
        ],
      },
      {
        ...end,
        id: 'message',
        label: 'Message',
        level: 1.8,
        x: padX,
        y: messageY,
        w: messageW,
        h: 20,
        paint: f.message
          ? { kind: 'text', text: MESSAGE, size: 14, line: 20, weight: 400, color: v('ink-secondary') }
          : none,
        context: [],
        frame: { x: 0, y: 217, w: W, h: 44 },
        dims: [
          { kind: 'h', id: 'message.width', label: 'Width', x1: padX, x2: W - padX, ya: messageY + 20, yb: messageY + 20, edge: messageY + 20, side: 'below' },
          { kind: 'h', id: 'message.pad', label: 'Side padding', token: 'padScreen', x1: 0, x2: padX, ya: messageY, yb: messageY, edge: messageY, side: 'above' },
          { kind: 'v', id: 'message.line', label: 'Line height', token: 'bodySmall 14/20', y1: messageY, y2: messageY + 20, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'v', id: 'message.top', label: 'Top padding', token: 's1', y1: 227, y2: messageY, xa: padX, xb: padX, edge: padX, side: 'start' },
        ],
      },
    ];
  },
};

export default checkboxGroup;
