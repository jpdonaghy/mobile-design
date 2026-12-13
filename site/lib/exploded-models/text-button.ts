import { none, v, type Model, type Rect } from '../exploded-types';

/** The glyphs, as lines: a plus and a chevron on an 18 grid, three dots on a 20 grid. */
const PLUS = 'M9 4v10M4 9h10';
const CHEVRON = 'M6.5 4 11.5 9 6.5 14';
const MORE = 'M10 4h.01M10 10h.01M10 16h.01';

const textButton: Model = {
  id: 'text-button',
  name: 'Text button',
  names: [
    { id: 'icon', label: 'Icon', side: 'end' },
    { id: 'trailing-icon', label: 'Trailing icon', side: 'end' },
    { id: 'label', label: 'Label', side: 'end' },
    { id: 'leading-icon', label: 'Leading icon' },
    { id: 'press-layer', label: 'Press wash', side: 'end' },
    { id: 'padded-content', label: 'Padded content' },
    { id: 'hit-area', label: 'Tap area' },
  ],
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'label', label: 'Label only' },
    { id: 'icon', label: 'Icon only' },
  ],
  gap: 34,
  shade: 0.35,
  build(env, state) {
    const only = state === 'icon';
    const bare = state === 'label';
    const tap = 48;
    const H = 32;
    const padX = 8;
    const padY = 4;
    const glyph = 18;
    const gapIcon = 4;
    const line = 24;
    const text = 'See all';
    const lw = env.text(text, 16, 500);
    const top = (tap - H) / 2;

    // The label form: icons at both ends, or the label alone.
    // Every piece stands where it paints; a state only changes the box round them.
    const full = padX + glyph + gapIcon + lw + gapIcon + glyph + padX;
    const W = Math.max(tap, full);
    const fx0 = (W - full) / 2;
    const leadFx = fx0 + padX;
    const labelFx = leadFx + glyph + gapIcon;
    const trailFx = labelFx + lw + gapIcon;
    // The icon-only form: a 36 box, its glyph 20, centred in the tap area.
    const box = 36;
    const bx = (W - box) / 2;
    const by = (tap - box) / 2;
    const gl = 20;
    const tx = only ? (W - tap) / 2 : 0;
    const tw = only ? tap : W;

    const px = only ? bx : bare ? labelFx - padX : fx0;
    const py = only ? by : top;
    const pw = only ? box : bare ? lw + 2 * padX : full;
    const ph = only ? box : H;
    const r = only ? box / 2 : env.radius('sm');
    const rTok = only ? 'radius.pill' : 'radius.sm';

    const ly = top + padY;
    const iy = top + (H - glyph) / 2;
    const gx = bx + (box - gl) / 2;
    const gy = by + (box - gl) / 2;

    const ink = v('wayfinding-link');
    const wash = `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)`;
    const whole: Rect = { x: -4, y: -4, w: W + 8, h: tap + 8 };
    const pill: Rect = { x: fx0 - 4, y: top - 4, w: full + 8, h: H + 8 };
    const base = { side: 'start' as const, r: 0, frame: whole };

    const lblX = labelFx;
    const lblFrame: Rect = { x: lblX - 14, y: top - 4, w: lw + 28, h: H + 8 };

    return [
      {
        ...base,
        id: 'hit-area',
        label: 'Tap area',
        level: 0,
        x: tx,
        y: 0,
        w: tw,
        h: tap,
        paint: none,
        context: ['padded-content'],
        dims: [
          { kind: 'h', id: 'hit-area.width', label: 'Least width', token: 'standardTapTarget', x1: tx, x2: tx + tap, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'hit-area.height', label: 'Least height', token: 'standardTapTarget', y1: 0, y2: tap, xa: tx, xb: tx, edge: 0, side: 'start' },
        ],
      },
      {
        ...base,
        id: 'padded-content',
        label: 'Padded content',
        level: 1,
        x: px,
        y: py,
        w: pw,
        h: ph,
        r,
        paint: none,
        context: ['hit-area'],
        frame: whole,
        dims: only
          ? [
              { kind: 'h', id: 'padded-content.width', label: 'Width', x1: px, x2: px + pw, ya: py, yb: py, edge: 0, side: 'above' },
              { kind: 'v', id: 'padded-content.height', label: 'Height', y1: py, y2: py + ph, xa: px, xb: px, edge: 0, side: 'start' },
              { kind: 'r', id: 'padded-content.corner', label: 'Corner', token: rTok, x: px, y: py, r },
            ]
          : [
              { kind: 'v', id: 'padded-content.height', label: 'Height', y1: py, y2: py + ph, xa: px, xb: px, edge: 0, side: 'start' },
              { kind: 'h', id: 'padded-content.side', label: 'Side padding', token: 's2', x1: px, x2: px + padX, ya: py + ph, yb: py + ph, edge: tap, side: 'below' },
              { kind: 'v', id: 'padded-content.top', label: 'Top padding', token: 's1', y1: py, y2: py + padY, xa: px + pw, xb: px + pw, edge: W, side: 'end' },
            ],
      },
      {
        ...base,
        id: 'press-layer',
        label: 'Press wash',
        level: 2,
        side: 'end',
        x: px,
        y: py,
        w: pw,
        h: ph,
        r,
        paint: state === 'pressed' ? { kind: 'box', fill: wash } : none,
        context: ['hit-area'],
        dims: [
          ...(only ? [{ kind: 'h' as const, id: 'press-layer.width', label: 'Width', x1: px, x2: px + pw, ya: py, yb: py, edge: 0, side: 'above' as const }] : []),
          { kind: 'v', id: 'press-layer.height', label: 'Height', y1: py, y2: py + ph, xa: px, xb: px, edge: 0, side: 'start' },
          { kind: 'r', id: 'press-layer.corner', label: 'Corner', token: rTok, x: px, y: py, r },
        ],
      },
      {
        ...base,
        id: 'leading-icon',
        label: 'Leading icon',
        level: 3,
        x: leadFx,
        y: iy,
        w: glyph,
        h: glyph,
        paint: state === 'rest' || state === 'pressed' ? { kind: 'icon', d: PLUS, view: 18, stroke: 1.8, color: ink } : none,
        context: ['padded-content', 'label'],
        frame: pill,
        dims: [
          { kind: 'h', id: 'leading-icon.size', label: 'Size', x1: leadFx, x2: leadFx + glyph, ya: iy, yb: iy, edge: top, side: 'above' },
          { kind: 'h', id: 'leading-icon.inset', label: 'Inset', token: 's2', x1: fx0, x2: leadFx, ya: iy + glyph, yb: iy + glyph, edge: top + H, side: 'below' },
          { kind: 'h', id: 'leading-icon.gap', label: 'Gap', token: 's1', x1: leadFx + glyph, x2: labelFx, ya: iy + glyph, yb: ly + line, edge: top + H, side: 'below', level: 1 },
        ],
      },
      {
        ...base,
        id: 'label',
        label: 'Label',
        level: 4,
        side: 'end',
        x: lblX,
        y: ly,
        w: lw,
        h: line,
        paint: only ? none : { kind: 'text', text, size: 16, line, weight: 500, color: ink },
        context: ['padded-content'],
        frame: lblFrame,
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'label 16/24', y1: ly, y2: ly + line, xa: lblX, xb: lblX, edge: lblX - 14, side: 'start' },
          { kind: 'v', id: 'label.top', label: 'Top padding', token: 's1', y1: top, y2: ly, xa: lblX + lw, xb: lblX + lw, edge: lblX + lw + 14, side: 'end' },
        ],
      },
      {
        ...base,
        id: 'trailing-icon',
        label: 'Trailing icon',
        level: 5,
        side: 'end',
        x: trailFx,
        y: iy,
        w: glyph,
        h: glyph,
        paint: state === 'rest' || state === 'pressed' ? { kind: 'icon', d: CHEVRON, view: 18, stroke: 1.8, color: ink } : none,
        context: ['padded-content', 'label'],
        frame: pill,
        dims: [
          { kind: 'h', id: 'trailing-icon.size', label: 'Size', x1: trailFx, x2: trailFx + glyph, ya: iy, yb: iy, edge: top, side: 'above' },
          { kind: 'h', id: 'trailing-icon.gap', label: 'Gap', token: 's1', x1: trailFx - gapIcon, x2: trailFx, ya: ly + line, yb: iy + glyph, edge: top + H, side: 'below' },
          { kind: 'h', id: 'trailing-icon.inset', label: 'Inset', token: 's2', x1: trailFx + glyph, x2: fx0 + full, ya: iy + glyph, yb: iy + glyph, edge: top + H, side: 'below', level: 1 },
        ],
      },
      {
        ...base,
        id: 'icon',
        label: 'Icon',
        level: 6,
        side: 'end',
        x: gx,
        y: gy,
        w: gl,
        h: gl,
        paint: only ? { kind: 'icon', d: MORE, view: 20, stroke: 2.4, color: v('ink-primary') } : none,
        context: ['padded-content'],
        frame: { x: bx - 12, y: by - 12, w: box + 24, h: box + 24 },
        dims: [
          { kind: 'h', id: 'icon.size', label: 'Size', x1: gx, x2: gx + gl, ya: gy, yb: gy, edge: by, side: 'above' },
          { kind: 'h', id: 'icon.inset', label: 'Inset', x1: bx, x2: gx, ya: gy + gl, yb: gy + gl, edge: by + box, side: 'below' },
          { kind: 'v', id: 'icon.box', label: 'Box', y1: by, y2: by + box, xa: bx, xb: bx, edge: bx, side: 'start' },
        ],
      },
    ];
  },
};

export default textButton;
