import { none, v, type Model, type Piece, type Rect, type Solo } from '../exploded-types';

/** The download glyph: an arrow onto its tray, as lines on a 24 grid. */
const DOWNLOAD = 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14';

/** A share of a token, as the press wash is written. */
const share = (name: string, pct: number) => `color-mix(in srgb, ${v(name)} ${pct}%, transparent)`;

/** The footer row as the "with metadata" variant shows it: a text action with its download glyph,
    and "PDF" at the end. The action stands 12 toward the start, so its label meets the
    container's gutter (20, a sample; the container sets it). The row is 360 across, a sample.
    The press wash and the unavailable look both paint on the action's padded box; the 48 tap
    area paints nothing. */
const sectionFooter: Model = {
  id: 'section-footer',
  name: 'Section footer',
  names: [
    { id: 'label', label: 'Label', side: 'end' },
    { id: 'trailing-metadata', label: 'Metadata', side: 'end' },
    { id: 'leading-icon', label: 'Icon' },
    { id: 'action', label: 'Action' },
    { id: 'hit-area', label: 'Tap area' },
  ],
  gap: 40,
  shade: 0.3,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'disabled', label: 'Unavailable' },
  ],
  build(env, state) {
    const pressed = state === 'pressed';
    const off = state === 'disabled';

    const W = 360;
    const tap = 48;
    const gutter = 20;
    const s1 = 4;
    const s2 = 8;
    const s3 = 12;
    const line = 24;
    const glyph = 18;
    const boxH = line + 2 * s1;
    const labelW = env.text('Download statement', 16, 500);
    const metaW = env.text('PDF', 14, 500);
    const metaH = 20;

    const hitX = gutter - s3;
    const actW = s2 + glyph + s1 + labelW + s2;
    const boxY = (tap - boxH) / 2;
    const iconX = hitX + s2;
    const iconY = boxY + (boxH - glyph) / 2;
    const labelX = iconX + glyph + s1;
    const labelY = boxY + s1;
    const metaX = W - gutter - metaW;
    const metaY = (tap - metaH) / 2;
    const sm = env.radius('sm');

    const ink = off ? v('ink-quaternary') : v('wayfinding-link');
    const wash: Solo = pressed
      ? { kind: 'box', fill: share('ink-primary', 6) }
      : off
        ? { kind: 'box', fill: v('surfaces-surface2'), ring: { w: 1, color: v('hairlines-line') } }
        : none;

    const hit: Rect = { x: hitX, y: 0, w: actW, h: tap };
    const actionFrame: Rect = { x: hitX - 24, y: -14, w: actW + 48, h: tap + 28 };

    const pieces: Piece[] = [
      {
        id: 'action',
        label: 'Action',
        side: 'start',
        level: 0.6,
        x: hitX,
        y: boxY,
        w: actW,
        h: boxH,
        r: sm,
        paint: wash,
        context: ['hit-area', 'leading-icon', 'label'],
        frame: actionFrame,
        dims: [
          { kind: 'v', id: 'action.height', label: 'Height', token: 's1 + 24 + s1', y1: boxY, y2: boxY + boxH, xa: hitX + actW, xb: hitX + actW, edge: hitX + actW, side: 'end' },
          { kind: 'h', id: 'action.pad', label: 'Side padding', token: 's2', x1: hitX, x2: hitX + s2, ya: boxY + boxH, yb: boxY + boxH, edge: boxY + boxH, side: 'below' },
          { kind: 'r', id: 'action.corner', label: 'Corner', token: 'radius.sm', x: hitX, y: boxY, r: sm },
        ],
      },
      {
        id: 'hit-area',
        label: 'Tap area',
        side: 'start',
        level: 0,
        ...hit,
        r: 0,
        paint: none,
        context: ['action'],
        frame: actionFrame,
        dims: [
          { kind: 'v', id: 'hit-area.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: tap, xa: hitX, xb: hitX, edge: hitX, side: 'start' },
          { kind: 'h', id: 'hit-area.offset', label: 'Offset to the gutter', token: 's3', x1: hitX, x2: gutter, ya: tap, yb: tap, edge: tap, side: 'below' },
        ],
      },
      {
        id: 'leading-icon',
        label: 'Icon',
        side: 'start',
        level: 1.2,
        x: iconX,
        y: iconY,
        w: glyph,
        h: glyph,
        r: 0,
        paint: { kind: 'icon', d: DOWNLOAD, view: 24, stroke: 2, color: ink },
        context: ['action', 'label'],
        frame: actionFrame,
        dims: [
          { kind: 'h', id: 'leading-icon.size', label: 'Size', x1: iconX, x2: iconX + glyph, ya: iconY, yb: iconY, edge: boxY, side: 'above' },
          { kind: 'h', id: 'leading-icon.gap', label: 'Gap', token: 's1', x1: iconX + glyph, x2: labelX, ya: iconY + glyph, yb: labelY + line, edge: boxY + boxH, side: 'below' },
        ],
      },
      {
        id: 'label',
        label: 'Label',
        side: 'end',
        level: 1.6,
        x: labelX,
        y: labelY,
        w: labelW,
        h: line,
        r: 0,
        paint: { kind: 'text', text: 'Download statement', size: 16, line, weight: 500, color: ink },
        context: ['action', 'leading-icon'],
        frame: actionFrame,
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'label 16/24', y1: labelY, y2: labelY + line, xa: labelX + labelW, xb: labelX + labelW, edge: hitX + actW, side: 'end' },
          { kind: 'v', id: 'label.top', label: 'Top padding', token: 's1', y1: boxY, y2: labelY, xa: labelX, xb: labelX, edge: hitX, side: 'start' },
        ],
      },
      {
        id: 'trailing-metadata',
        label: 'Metadata',
        side: 'end',
        level: 1.4,
        x: metaX,
        y: metaY,
        w: metaW,
        h: metaH,
        r: 0,
        paint: { kind: 'text', text: 'PDF', size: 14, line: metaH, weight: 500, color: v('ink-secondary') },
        context: [],
        frame: { x: metaX - 40, y: -14, w: metaW + 80, h: tap + 28 },
        dims: [
          { kind: 'v', id: 'trailing-metadata.line', label: 'Line height', token: 'labelSmall 14/20', y1: metaY, y2: metaY + metaH, xa: metaX, xb: metaX, edge: metaX, side: 'start' },
          { kind: 'v', id: 'trailing-metadata.top', label: 'Gap above', y1: 0, y2: metaY, xa: metaX + metaW, xb: metaX + metaW, edge: metaX + metaW, side: 'end' },
        ],
      },
    ];
    return pieces;
  },
};

export default sectionFooter;
