import { none, v, type Bit, type Model, type Paint, type Rect } from '../exploded-types';

/** An alert glyph on a 24 grid: a circle with a bar and a dot. */
const ALERT = 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18ZM12 8v5M12 16v.01';

const QUESTION = 'Did you work on a holiday?';
const MESSAGE = 'Choose an answer to continue.';

type Pick = 'none' | 'yes' | 'no';
interface Form {
  pick: Pick;
  error?: boolean;
  /** The segment under the finger: 0 or 1. */
  pressed?: 0 | 1;
}

const FORMS: Record<string, Form> = {
  open: { pick: 'none' },
  yes: { pick: 'yes' },
  no: { pick: 'no' },
  pressed: { pick: 'yes', pressed: 1 },
  error: { pick: 'none', error: true },
};

/** A question with two answers, at the width the component's page gives it: the row pads 20 at
    the sides and 12 above and below, the question and its required mark, 12 down the control,
    4 down the line for a message. The control holds a pill and two segments. */
const binaryChoice: Model = {
  id: 'binary-choice',
  name: 'Binary choice',
  names: [
    { id: 'required-mark', label: 'Required mark', side: 'end' },
    { id: 'question', label: 'Question' },
    { id: 'segment', label: 'Segments', side: 'end' },
    { id: 'selection-pill', label: 'Pill', side: 'end' },
    { id: 'segmented-control', label: 'Control' },
    { id: 'message-lane', label: 'Message' },
    { id: 'row-container', label: 'Row' },
  ],
  gap: 30,
  shade: 0.3,
  states: [
    { id: 'open', label: 'No answer' },
    { id: 'yes', label: 'Yes' },
    { id: 'no', label: 'No' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'error', label: 'Error' },
  ],
  build(env, state) {
    const form = FORMS[state] ?? FORMS.open!;
    const W = 360;
    const H = 130;
    const padX = 20;
    const padY = 12;
    const md = env.radius('md');
    const inset = 3;

    // The question line, 24 high; the red asterisk 2 after it, in the same line.
    const qy = padY;
    const qh = 24;
    const qw = env.text(QUESTION, 16, 400);
    const bx = padX + qw + 2;
    const bh = qh;
    const by = qy;
    const bw = env.text('*', 15, 700);
    const danger = !!form.error;

    // The control: 46 high with its 1 px border, 12 under the question.
    const cx = padX;
    const cy = qy + qh + 12;
    const cw = W - 2 * padX;
    const ch = 46;
    const cr = Math.min(md, ch / 2);
    const innerX = cx + 1;
    const innerY = cy + 1;
    const innerW = cw - 2;
    const segW = innerW / 2;
    const segH = 44;
    const segX = (i: number) => innerX + i * segW;

    // The pill: half the inner width less the inset each side, a little shorter than the control.
    const pillW = (innerW - 2 * inset) / 2;
    const pillH = segH - 2 * inset;
    const pillY = innerY + inset;
    // It remembers the side it was last on, so unanswered it stays at the left.
    const side = form.pick === 'no' ? 1 : 0;
    const pillX = side === 0 ? innerX + inset : innerX + innerW - inset - pillW;
    const pillR = Math.max(0, md - inset);
    const showPill = form.pick !== 'none';

    // The message line, 4 under the control, 20 high whatever it holds.
    const my = cy + ch + 4;
    const mh = 20;
    const msgW = env.text(MESSAGE, 14, 400);

    // Labels, centred in their segments.
    const labels = ['Yes', 'No'];
    const lw = labels.map((t) => env.text(t, 14, 500));
    const ly = innerY + (segH - 20) / 2;
    const chosen = form.pick === 'yes' ? 0 : form.pick === 'no' ? 1 : -1;
    const segBits: Bit[] = [
      ...labels.map((text, i) => ({
        x: segX(i) + (segW - lw[i]!) / 2,
        y: ly,
        w: lw[i]!,
        h: 20,
        r: 0,
        paint: { kind: 'text' as const, text, size: 14, line: 20, weight: 500, color: v(i === chosen ? 'selection-on-indicator' : 'ink-secondary') },
      })),
    ];
    if (form.pressed !== undefined) {
      segBits.push({
        x: segX(form.pressed),
        y: innerY,
        w: segW,
        h: segH,
        r: Math.max(0, cr - 1),
        paint: { kind: 'box', fill: `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)` },
      });
    }

    const questionPaint: Paint = { kind: 'text', text: QUESTION, size: 16, line: 24, weight: 400, color: v('ink-primary') };
    const messagePaint: Paint = form.error
      ? {
          kind: 'group',
          bits: [
            { x: padX, y: my + 2, w: 16, h: 16, r: 0, paint: { kind: 'icon', d: ALERT, view: 24, stroke: 2, color: v('negative-color') } },
            { x: padX + 20, y: my, w: msgW, h: 20, r: 0, paint: { kind: 'text', text: MESSAGE, size: 14, line: 20, weight: 400, color: v('negative-color') } },
          ],
        }
      : none;

    const whole: Rect = { x: -8, y: -8, w: W + 16, h: H + 16 };
    const ctrlFrame: Rect = { x: cx - 12, y: cy - 10, w: cw + 24, h: ch + 20 };

    return [
      {
        id: 'row-container',
        label: 'Row',
        side: 'start',
        level: 0,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: 0,
        paint: none,
        context: ['question', 'required-mark', 'segmented-control', 'message-lane'],
        frame: whole,
        dims: [
          { kind: 'h', id: 'row.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: padX, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'row.top', label: 'Top padding', token: 's3', y1: 0, y2: padY, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'row.bottom', label: 'Bottom padding', token: 's3', y1: H - padY, y2: H, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        id: 'question',
        label: 'Question',
        side: 'start',
        level: 4.0,
        x: padX,
        y: qy,
        w: qw,
        h: qh,
        r: 0,
        paint: questionPaint,
        context: ['required-mark', 'segmented-control'],
        frame: { x: 0, y: -10, w: bx + bw + 20, h: cy + 24 },
        dims: [
          { kind: 'v', id: 'question.line', label: 'Line height', token: 'body 16/24', y1: qy, y2: qy + qh, xa: padX, xb: padX, edge: padX, side: 'start' },
          { kind: 'h', id: 'question.gap', label: 'Gap to the mark', token: 's1 / 2', x1: padX + qw, x2: bx, ya: qy, yb: qy, edge: qy, side: 'above' },
          { kind: 'v', id: 'question.below', label: 'Gap to control', token: 's3', y1: qy + qh, y2: cy, xa: padX + 6, xb: padX, edge: padX, side: 'start', level: 1 },
        ],
      },
      {
        id: 'required-mark',
        label: 'Required mark',
        side: 'end',
        level: 4.0,
        x: bx,
        y: by,
        w: bw,
        h: bh,
        r: 0,
        paint: { kind: 'text', text: '*', size: 15, line: bh, weight: 700, color: v('negative-color') },
        context: [],
        frame: { x: bx - 14, y: by - 14, w: bw + 28, h: bh + 28 },
        dims: [],
      },
      {
        id: 'segmented-control',
        label: 'Control',
        side: 'start',
        level: 1.1,
        ground: true,
        x: cx,
        y: cy,
        w: cw,
        h: ch,
        r: cr,
        paint: { kind: 'box', fill: v('surfaces-surface'), ring: { w: 1, color: v(danger ? 'negative-color' : 'hairlines-line-control') } },
        context: [],
        frame: ctrlFrame,
        dims: [
          { kind: 'v', id: 'control.height', label: 'Height', y1: cy, y2: cy + ch, xa: cx + cw, xb: cx + cw, edge: cx + cw, side: 'end' },
          { kind: 'r', id: 'control.corner', label: 'Corner', token: 'radius.md', x: cx, y: cy, r: cr },
          { kind: 'in', id: 'control.border', label: 'Border', x1: cx, x2: cx + 1, y: cy + ch / 2 },
        ],
      },
      {
        id: 'selection-pill',
        label: 'Pill',
        side: 'end',
        level: 2.2,
        x: pillX,
        y: pillY,
        w: pillW,
        h: pillH,
        r: pillR,
        paint: showPill ? { kind: 'box', fill: v('selection-indicator') } : none,
        context: ['segmented-control', 'segment'],
        frame: ctrlFrame,
        dims: [
          { kind: 'h', id: 'pill.width', label: 'Width', x1: pillX, x2: pillX + pillW, ya: pillY, yb: pillY, edge: cy, side: 'above' },
          { kind: 'v', id: 'pill.height', label: 'Height', y1: pillY, y2: pillY + pillH, xa: pillX + pillW, xb: pillX + pillW, edge: pillX + pillW, side: 'end' },
          { kind: 'v', id: 'pill.inset', label: 'Inset', token: 'binaryChoiceInset', y1: innerY, y2: pillY, xa: pillX + pillW, xb: pillX + pillW, edge: pillX + pillW + 24, side: 'end' },
          { kind: 'r', id: 'pill.corner', label: 'Corner', token: 'radius.md - 3', x: pillX, y: pillY, r: pillR },
        ],
      },
      {
        id: 'segment',
        label: 'Segments',
        side: 'end',
        level: 2.6,
        x: innerX,
        y: innerY,
        w: innerW,
        h: segH,
        r: 0,
        anchor: { x: segX(1) + (segW + lw[1]!) / 2, y: ly + 10 },
        paint: { kind: 'group', each: true, bits: segBits },
        context: ['segmented-control', 'selection-pill'],
        frame: ctrlFrame,
        dims: [
          { kind: 'h', id: 'segment.width', label: 'Width', token: '50%', x1: segX(0), x2: segX(1), ya: innerY, yb: innerY, edge: cy, side: 'above' },
          { kind: 'v', id: 'segment.height', label: 'Height', token: 'standardTapTarget', y1: innerY, y2: innerY + segH, xa: innerX, xb: innerX, edge: cx, side: 'start' },
          { kind: 'h', id: 'segment.pad', label: 'Side padding', token: 's4', x1: segX(1), x2: segX(1) + 16, ya: ly + 20, yb: ly + 20, edge: cy + ch, side: 'below' },
        ],
      },
      {
        id: 'message-lane',
        label: 'Message',
        side: 'start',
        level: 0.6,
        x: padX,
        y: my,
        w: cw,
        h: mh,
        r: 0,
        paint: messagePaint,
        context: [],
        frame: { x: padX - 14, y: my - 14, w: 20 + msgW + 28, h: mh + 24 },
        dims: [
          { kind: 'v', id: 'message.line', label: 'Line height', token: 'bodySmall 14/20', y1: my, y2: my + mh, xa: padX, xb: padX, edge: padX, side: 'start' },
          { kind: 'h', id: 'message.icon', label: 'Icon', token: 's4', x1: padX, x2: padX + 16, ya: my + 18, yb: my + 18, edge: my + mh, side: 'below' },
          { kind: 'h', id: 'message.gap', label: 'Icon gap', token: 's1', x1: padX + 16, x2: padX + 20, ya: my + 10, yb: my + 10, edge: my + mh, side: 'below', level: 1 },
        ],
      },
    ];
  },
};

export default binaryChoice;
