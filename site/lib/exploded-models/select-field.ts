import { none, v, type Model, type Paint, type Rect } from '../exploded-types';

/** The chevron down, as lines on a 24 grid. */
const CHEVRON = 'M6 9l6 6 6-6';
/** The chevron up, the open form's. */
const CHEVRON_UP = 'M6 15l6-6 6 6';

type Look = 'rest' | 'pressed' | 'focused' | 'loading';

/** The closed select inside its Field (select-field.md): the Field's label row, box and help line,
    and in the box one tap row with the value and an arrow. At the comfortable density and the
    width the gallery gives it. */
const selectField: Model = {
  id: 'select-field',
  name: 'Select field',
  names: [
    { id: 'required-mark', label: 'Required mark', side: 'end' },
    { id: 'label', label: 'Label' },
    { id: 'spinner', label: 'Spinner', side: 'end' },
    { id: 'count', label: 'Count', side: 'end' },
    { id: 'chevron', label: 'Arrow', side: 'end' },
    { id: 'value-text', label: 'Value' },
    { id: 'press-layer', label: 'Press layer', side: 'end' },
    { id: 'hit-area', label: 'Tap area' },
    { id: 'enclosure', label: 'Box', side: 'end' },
    { id: 'foot', label: 'Help line' },
  ],
  gap: 34,
  shade: 0.5,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'focused', label: 'Focused' },
    { id: 'loading', label: 'Loading' },
    { id: 'multi', label: 'Several picks' },
    { id: 'open', label: 'Open' },
  ],
  build(env, state) {
    const look = (['rest', 'pressed', 'focused', 'loading'].includes(state) ? state : 'rest') as Look;
    const loading = look === 'loading';
    const multi = state === 'multi';
    const open = state === 'open';
    const W = 320;
    const pad = 16;
    const md = env.radius('md');
    const sm = env.radius('sm');

    // The Field's label row, then the box 6 under it.
    const rowH = 20;
    const labelW = env.text('Policy', 14, 500);
    const bx = labelW + 2;
    const by = 0;
    const bw = env.text('*', 15, 700);
    const bh = rowH;
    const ey = rowH + 6;
    const eh = 48;

    // The tap row fills the box inside its padding; the value is one 24 high line, centred.
    const hx = pad;
    const hw = W - 2 * pad;
    const ty = ey + (eh - 24) / 2;
    // The multi form: the summary gives way to a count badge, 8 after it and 8 before the arrow.
    const cx = hx + 260 + 8;
    const badgeH = 22;
    const countText = '3';
    const countLw = env.text(countText, 12, 500);
    const badgeW = 10 + countLw + 10;
    const badgeX = cx - 8 - badgeW;
    const badgeY = ty + (24 - badgeH) / 2;
    const vw = multi ? badgeX - 8 - hx : 260;
    const cy = ty + (24 - 20) / 2 + 2;
    const sx = cx + 2;
    const sy = ty + 4;

    // The line below the box.
    const fy = ey + eh + 4;
    const fh = 20;

    const ink = loading ? 'ink-quaternary' : 'ink-primary';
    const border = look === 'focused' ? 'brand-primary' : 'hairlines-line-control';
    const fill = loading ? 'surfaces-surface2' : 'surfaces-surface';

    const press: Paint =
      look === 'pressed'
        ? { kind: 'box', fill: `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)` }
        : none;
    const chevron: Paint = loading
      ? none
      : { kind: 'icon', d: open ? CHEVRON_UP : CHEVRON, view: 24, stroke: 2, color: v('ink-tertiary') };
    const spinner: Paint = loading ? { kind: 'arc', stroke: 2, color: v('brand-primary') } : none;

    const at = { foot: 0.6, enclosure: 1.0, hit: 1.5, press: 2.0, value: 2.7, chevron: 2.7, spinner: 3.4, label: 4.0 };
    const boxFrame: Rect = { x: -6, y: ey - 8, w: W + 12, h: eh + 16 };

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
        paint: { kind: 'text', text: 'Policy', size: 14, line: 20, weight: 500, color: v('ink-primary') },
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
        context: [],
        frame: { x: bx - 14, y: -8, w: bw + 28, h: bh + 16 },
        dims: [],
      },
      {
        id: 'enclosure',
        label: 'Box',
        side: 'end',
        level: at.enclosure,
        ground: true,
        x: 0,
        y: ey,
        w: W,
        h: eh,
        r: md,
        paint: { kind: 'box', fill: v(fill), ring: { w: 1, color: v(border) } },
        context: [],
        frame: boxFrame,
        dims: [
          { kind: 'v', id: 'enclosure.height', label: 'Height', token: 'controlH', y1: ey, y2: ey + eh, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'r', id: 'enclosure.corner', label: 'Corner', token: 'radius.md', x: 0, y: ey, r: md },
          { kind: 'in', id: 'enclosure.stroke', label: 'Border', x1: W - 1, x2: W, y: ey + eh / 2 },
        ],
      },
      {
        id: 'hit-area',
        label: 'Tap area',
        side: 'start',
        level: at.hit,
        x: hx,
        y: ey,
        w: hw,
        h: eh,
        r: 0,
        paint: none,
        context: ['enclosure'],
        frame: boxFrame,
        dims: [
          { kind: 'v', id: 'hit-area.height', label: 'Height', token: 'standardTapTarget', y1: ey, y2: ey + eh, xa: hx + hw, xb: hx + hw, edge: W, side: 'end' },
          { kind: 'h', id: 'hit-area.start', label: 'Start padding', token: 's4', x1: 0, x2: hx, ya: ey + eh / 2, yb: ey + eh, edge: ey + eh, side: 'below' },
          { kind: 'h', id: 'hit-area.end', label: 'End padding', token: 's4', x1: hx + hw, x2: W, ya: ey + eh, yb: ey + eh / 2, edge: ey + eh, side: 'below' },
        ],
      },
      {
        id: 'press-layer',
        label: 'Press layer',
        side: 'end',
        level: at.press,
        x: hx,
        y: ty,
        w: hw,
        h: 24,
        r: sm,
        paint: press,
        context: ['enclosure'],
        frame: boxFrame,
        dims: [
          { kind: 'v', id: 'press-layer.height', label: 'Height', y1: ty, y2: ty + 24, xa: hx + hw, xb: hx + hw, edge: hx + hw, side: 'end' },
          { kind: 'r', id: 'press-layer.corner', label: 'Corner', token: 'radius.sm', x: hx, y: ty, r: sm },
        ],
      },
      {
        id: 'value-text',
        label: 'Value',
        side: 'start',
        level: at.value,
        x: hx,
        y: ty,
        w: vw,
        h: 24,
        r: 0,
        paint: { kind: 'text', text: multi ? 'Monday, Wednesday, +1' : 'Vacation', size: 16, line: 24, weight: 500, color: v(ink) },
        context: multi ? ['enclosure', 'count'] : ['enclosure', 'chevron'],
        frame: boxFrame,
        dims: [
          { kind: 'v', id: 'value-text.line', label: 'Line height', token: 'label 16/24', y1: ty, y2: ty + 24, xa: hx, xb: hx, edge: hx, side: 'start' },
          { kind: 'h', id: 'value-text.gap', label: multi ? 'Gap to count' : 'Gap to arrow', token: 's2', x1: hx + vw, x2: multi ? badgeX : cx, ya: ey + eh, yb: ey + eh, edge: ey + eh, side: 'below' },
        ],
      },
      {
        id: 'count',
        label: 'Count',
        side: 'end',
        level: at.chevron,
        x: badgeX,
        y: badgeY,
        w: badgeW,
        h: badgeH,
        r: badgeH / 2,
        absent: !multi,
        paint: {
          kind: 'group',
          bits: [
            { x: badgeX, y: badgeY, w: badgeW, h: badgeH, r: badgeH / 2, paint: { kind: 'box', fill: v('brand-primary') } },
            { x: badgeX, y: badgeY + (badgeH - 12) / 2, w: badgeW, h: 12, r: 0, paint: { kind: 'text', text: countText, size: 12, line: 12, weight: 500, color: v('brand-ink'), align: 'center' } },
          ],
        },
        context: ['enclosure', 'value-text', 'chevron'],
        frame: { x: badgeX - 28, y: ey - 8, w: badgeW + 20 + 8 + 56, h: eh + 16 },
        dims: [
          { kind: 'v', id: 'count.height', label: 'Height', token: 'md 22', y1: badgeY, y2: badgeY + badgeH, xa: badgeX, xb: badgeX, edge: badgeX - 14, side: 'start' },
          { kind: 'h', id: 'count.before', label: 'Gap before', token: 's2', x1: badgeX - 8, x2: badgeX, ya: badgeY + badgeH, yb: badgeY + badgeH, edge: ey + eh, side: 'below' },
          { kind: 'h', id: 'count.after', label: 'Gap after', token: 's2', x1: badgeX + badgeW, x2: cx, ya: badgeY + badgeH, yb: cy + 20, edge: ey + eh, side: 'below' },
        ],
      },
      {
        id: 'chevron',
        label: 'Arrow',
        side: 'end',
        level: at.chevron,
        x: cx,
        y: cy,
        w: 20,
        h: 20,
        r: 0,
        paint: chevron,
        context: ['enclosure'],
        frame: { x: cx - 24, y: ey - 8, w: 20 + 48, h: eh + 16 },
        dims: [
          { kind: 'h', id: 'chevron.size', label: 'Width', token: 's5', x1: cx, x2: cx + 20, ya: cy + 20, yb: cy + 20, edge: ey + eh, side: 'below' },
          { kind: 'v', id: 'chevron.height', label: 'Height', token: 's5', y1: cy, y2: cy + 20, xa: cx + 20, xb: cx + 20, edge: cx + 20, side: 'end' },
          { kind: 'v', id: 'chevron.offset', label: 'Optical offset', token: 's1 / 2', y1: ty + 2, y2: cy, xa: cx, xb: cx, edge: cx, side: 'start' },
        ],
      },
      {
        id: 'spinner',
        label: 'Spinner',
        side: 'end',
        level: at.spinner,
        x: sx,
        y: sy,
        w: 16,
        h: 16,
        r: 8,
        paint: spinner,
        context: ['enclosure'],
        frame: { x: cx - 24, y: ey - 8, w: 20 + 48, h: eh + 16 },
        dims: [
          { kind: 'h', id: 'spinner.size', label: 'Width', token: 's4', x1: sx, x2: sx + 16, ya: sy + 16, yb: sy + 16, edge: ey + eh, side: 'below' },
          { kind: 'v', id: 'spinner.height', label: 'Height', token: 's4', y1: sy, y2: sy + 16, xa: sx + 16, xb: sx + 16, edge: cx + 20, side: 'end' },
          { kind: 'in', id: 'spinner.stroke', label: 'Stroke', token: 's1 / 2', x1: sx + 14, x2: sx + 16, y: sy + 8 },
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
        paint: { kind: 'text', text: 'Pick one from the list', size: 14, line: 20, weight: 400, color: v('ink-secondary') },
        context: ['enclosure'],
        frame: { x: -6, y: fy - 10, w: W + 12, h: fh + 16 },
        dims: [
          { kind: 'v', id: 'foot.line', label: 'Line height', token: 'bodySmall 14/20', y1: fy, y2: fy + fh, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'foot.gap', label: 'Gap to box', token: 's1', y1: ey + eh, y2: fy, xa: W - md, xb: W, edge: W, side: 'end' },
        ],
      },
    ];
  },
};

export default selectField;
