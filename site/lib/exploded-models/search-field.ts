import { none, v, type Dim, type Model, type Paint, type Rect } from '../exploded-types';

/** The glyphs, as lines on a 24 grid: the magnifier and the close. */
const SEARCH = 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14ZM16 16l5 5';
const CLOSE = 'M6 6l12 12M18 6 6 18';

const PLACEHOLDER = 'Search by conversation title';
const TYPED = 'weekly plan';

/** The search field at the live size: 320 wide, 48 high. Three states: empty, focused (border and
    icon turn on), and typed (the text and the clear button appear). */
const searchField: Model = {
  id: 'search-field',
  name: 'Search field',
  names: [
    { id: 'text-field', label: 'Typed text', side: 'end' },
    { id: 'clear-button', label: 'Clear button', side: 'end' },
    { id: 'placeholder', label: 'Hint' },
    { id: 'search-icon', label: 'Search icon' },
    { id: 'focus-border', label: 'Focus border', side: 'end' },
    { id: 'surface', label: 'Surface' },
  ],
  gap: 36,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'focused', label: 'Focused' },
    { id: 'typed', label: 'Typed' },
  ],
  build(env, state) {
    const focused = state !== 'rest';
    const typed = state === 'typed';
    const W = 320;
    const H = 48;
    const slot = 48;
    const md = env.radius('md');
    const ty = (H - 24) / 2;
    const textW = W - 2 * slot;
    const hintW = env.text(PLACEHOLDER, 16, 400);
    const typedW = env.text(TYPED, 16, 400);
    const ix = (slot - 20) / 2;
    const iy = (H - 20) / 2;
    const cx = W - slot;

    const lvl = { surface: 0, border: 1, icon: 2, hint: 2, text: 3, clear: 3 };
    const whole: Rect = { x: -6, y: -8, w: W + 12, h: H + 16 };

    const textPaint: Paint = typed
      ? {
          kind: 'group',
          bits: [
            { x: slot, y: ty, w: typedW, h: 24, r: 0, paint: { kind: 'text', text: TYPED, size: 16, line: 24, weight: 400, color: v('ink-primary') } },
            { x: slot + typedW, y: ty + 2, w: 2, h: 20, r: 0, paint: { kind: 'box', fill: v('brand-primary') } },
          ],
        }
      : none;

    const clearPaint: Paint = typed
      ? {
          kind: 'group',
          bits: [
            { x: cx, y: 0, w: slot, h: H, r: 0, paint: none },
            { x: cx + ix, y: iy, w: 20, h: 20, r: 0, paint: { kind: 'icon', d: CLOSE, view: 24, stroke: 2, color: v('ink-secondary') } },
          ],
        }
      : none;

    const dimsSurface: Dim[] = [
      { kind: 'h', id: 'surface.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
      { kind: 'v', id: 'surface.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
      { kind: 'r', id: 'surface.corner', label: 'Corner', token: 'radius.md', x: 0, y: 0, r: md },
    ];

    return [
      {
        id: 'surface',
        label: 'Surface',
        side: 'start',
        level: lvl.surface,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: md,
        paint: { kind: 'box', fill: v('surfaces-surface2') },
        context: [],
        frame: whole,
        dims: dimsSurface,
      },
      {
        id: 'focus-border',
        label: 'Focus border',
        side: 'end',
        level: lvl.border,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: md,
        paint: focused ? { kind: 'box', ring: { w: 1, color: v('brand-primary') } } : none,
        context: ['surface'],
        frame: { x: -6, y: -8, w: 80, h: H + 16 },
        dims: [
          { kind: 'in', id: 'focus-border.stroke', label: 'Border', x1: 0, x2: 1, y: H / 2 },
          { kind: 'r', id: 'focus-border.corner', label: 'Corner', token: 'radius.md', x: 0, y: 0, r: md },
          { kind: 'v', id: 'focus-border.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'search-icon',
        label: 'Search icon',
        side: 'start',
        level: lvl.icon,
        x: 0,
        y: 0,
        w: slot,
        h: H,
        r: 0,
        paint: {
          kind: 'group',
          bits: [
            { x: 0, y: 0, w: slot, h: H, r: 0, paint: none },
            { x: ix, y: iy, w: 20, h: 20, r: 0, paint: { kind: 'icon', d: SEARCH, view: 24, stroke: 2, color: v(focused ? 'brand-primary' : 'ink-tertiary') } },
          ],
        },
        context: ['surface'],
        frame: { x: -6, y: -8, w: slot + 12, h: H + 16 },
        dims: [
          { kind: 'h', id: 'search-icon.slot', label: 'Slot', token: 'standardTapTarget', x1: 0, x2: slot, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'h', id: 'search-icon.glyph', label: 'Icon', token: 's5', x1: ix, x2: ix + 20, ya: iy + 20, yb: iy + 20, edge: H, side: 'below' },
          { kind: 'v', id: 'search-icon.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: H, xa: slot, xb: slot, edge: slot, side: 'end' },
        ],
      },
      {
        id: 'text-field',
        label: 'Typed text',
        side: 'end',
        level: lvl.text,
        x: slot,
        y: ty,
        w: textW,
        h: 24,
        r: 0,
        paint: textPaint,
        context: ['surface'],
        frame: { x: slot - 20, y: -8, w: typedW + 60, h: H + 16 },
        dims: [
          { kind: 'v', id: 'text-field.line', label: 'Line height', token: 'body 16/24', y1: ty, y2: ty + 24, xa: slot, xb: slot, edge: slot, side: 'start' },
          { kind: 'h', id: 'text-field.start', label: 'Start gap', token: 'standardTapTarget', x1: 0, x2: slot, ya: ty + 24, yb: ty + 24, edge: H, side: 'below' },
        ],
      },
      {
        id: 'placeholder',
        label: 'Hint',
        side: 'start',
        level: lvl.hint,
        x: slot,
        y: ty,
        w: hintW,
        h: 24,
        r: 0,
        paint: typed ? none : { kind: 'text', text: PLACEHOLDER, size: 16, line: 24, weight: 400, color: v('ink-secondary') },
        context: ['surface'],
        frame: { x: -6, y: -8, w: slot + hintW + 20, h: H + 16 },
        dims: [
          { kind: 'v', id: 'placeholder.line', label: 'Line height', token: 'body 16/24', y1: ty, y2: ty + 24, xa: slot, xb: slot, edge: slot, side: 'start' },
          { kind: 'h', id: 'placeholder.start', label: 'Start gap', token: 'standardTapTarget', x1: 0, x2: slot, ya: ty + 24, yb: ty + 24, edge: H, side: 'below' },
        ],
      },
      {
        id: 'clear-button',
        label: 'Clear button',
        side: 'end',
        level: lvl.clear,
        x: cx,
        y: 0,
        w: slot,
        h: H,
        r: 0,
        paint: clearPaint,
        context: ['surface'],
        frame: { x: cx - 26, y: -8, w: slot + 32, h: H + 16 },
        dims: [
          { kind: 'h', id: 'clear-button.width', label: 'Width', token: 'standardTapTarget', x1: cx, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'clear-button.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: H, xa: cx, xb: cx, edge: cx, side: 'start' },
          { kind: 'h', id: 'clear-button.icon', label: 'Icon', token: 's5', x1: cx + ix, x2: cx + ix + 20, ya: iy + 20, yb: iy + 20, edge: H, side: 'below' },
        ],
      },
    ];
  },
};

export default searchField;
