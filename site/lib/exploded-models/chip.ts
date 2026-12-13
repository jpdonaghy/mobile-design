import { none, v, type Model, type Paint, type Piece, type Rect } from '../exploded-types';

/** The glyphs, as lines on a 14 grid: a calendar, a chevron, a cross and a check. */
const CALENDAR = 'M2 3.5h10v8.5H2ZM2 6h10M4.75 1.75v3M9.25 1.75v3';
const CHEVRON = 'M3 5l4 4 4-4';
const CLOSE = 'M3.5 3.5l7 7M10.5 3.5l-7 7';
const CHECK = 'M2.75 7.5l2.5 2.5 6-6';

const chip: Model = {
  id: 'chip',
  name: 'Chip',
  names: [
    { id: 'trailing-icon', label: 'Trailing icon', side: 'end' },
    { id: 'arrow', label: 'Arrow', side: 'end' },
    { id: 'remove-icon', label: 'Remove icon', side: 'end' },
    { id: 'label', label: 'Label', side: 'end' },
    { id: 'leading-icon', label: 'Leading icon' },
    { id: 'check', label: 'Check' },
    { id: 'press-layer', label: 'Press wash', side: 'end' },
    { id: 'pill-container', label: 'Pill' },
    { id: 'touch-target-padding', label: 'Tap area', side: 'end' },
  ],
  states: [
    { id: 'off', label: 'Off' },
    { id: 'on', label: 'On' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'icons', label: 'With icons' },
    { id: 'removable', label: 'Removable' },
    { id: 'dropdown', label: 'Dropdown' },
  ],
  gap: 26,
  build(env, state) {
    const on = state === 'on';
    const icons = state === 'icons';
    const removable = state === 'removable';
    // A chip that opens a list, showing the value chosen: drawn selected, with an arrow at its end.
    const dropdown = state === 'dropdown';
    // A filter people turn on and off: off, on, and off under a finger.
    const choice = !icons && !removable && !dropdown;
    // A chip people can remove is a pick already made: it is drawn selected.
    const pair = on || removable || dropdown;
    const tap = 44;
    const H = 32;
    const top = (tap - H) / 2;
    const pad = 12;
    const icon = 14;
    const line = 20;
    const gapLead = 8;
    const gapTrail = 4;
    // The check's box starts 10 in and the label 2 after it. Off, half of what the two take
    // goes to each side: the pill is as wide off as on, and the label sits centred.
    const checkX = 10;
    const gapCheck = 2;
    const padOn = checkX + icon + gapCheck;
    const padOff = (padOn + pad) / 2;
    const text = removable ? 'Monday' : icons ? 'This week' : dropdown ? '2025' : 'Pending';
    // The arrow's box stands 4 after the value and 8 before the pill's end.
    const endArrow = 8;
    // The cross's box stands 6 after the label and 9 before the pill's end: the cross itself is
    // then 12 from the end, as the label is from the start.
    const gapRemove = 6;
    const endRemove = 9;
    const lw = env.text(text, 14, 500);
    const W = removable
      ? pad + lw + gapRemove + icon + endRemove
      : dropdown
        ? pad + lw + gapTrail + icon + endArrow
        : icons
        ? pad + icon + gapLead + lw + gapTrail + icon + pad
        : padOn + lw + pad;
    const r = H / 2;
    const ink = pair ? v('selection-on-indicator') : v('ink-secondary');
    const lx = pad;
    const labelX = removable || dropdown ? pad : icons ? pad + icon + gapLead : on ? padOn : padOff;
    const trailX = labelX + lw + gapTrail;
    const iy = top + (H - icon) / 2;
    const rx = W - endRemove - icon;
    const ax = labelX + lw + gapTrail;
    const ly = top + (H - line) / 2;
    const whole: Rect = { x: -4, y: -4, w: W + 8, h: tap + 8 };
    const wash = `color-mix(in srgb, ${v('ink-primary')} 6%, transparent)`;
    const pill: Paint = pair
      ? { kind: 'box', fill: v('selection-indicator') }
      : { kind: 'box', fill: v('surfaces-surface2'), ring: { w: 1, color: v('hairlines-line') } };
    const base = { side: 'start' as const, r: 0, frame: whole };
    const pieces: Piece[] = [
      {
        ...base,
        id: 'touch-target-padding',
        label: 'Tap area',
        level: 0,
        side: 'end',
        x: 0,
        y: 0,
        w: W,
        h: tap,
        paint: none,
        context: ['pill-container'],
        dims: [
          { kind: 'h', id: 'touch-target-padding.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'touch-target-padding.height', label: 'Height', token: 'touchTarget', y1: 0, y2: tap, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'touch-target-padding.inset', label: 'Padding', y1: 0, y2: top, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        ...base,
        id: 'pill-container',
        label: 'Pill',
        level: 1,
        x: 0,
        y: top,
        w: W,
        h: H,
        r,
        paint: pill,
        context: [],
        frame: { x: -4, y: top - 4, w: W + 8, h: H + 8 },
        dims: [
          { kind: 'h', id: 'pill-container.width', label: 'Width', x1: 0, x2: W, ya: top, yb: top, edge: top, side: 'above' },
          { kind: 'v', id: 'pill-container.height', label: 'Height', token: 'minimumTapTarget', y1: top, y2: top + H, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'r', id: 'pill-container.corner', label: 'Corner', token: 'radius.pill', x: 0, y: top, r },
          ...(pair ? [] : [{ kind: 'in' as const, id: 'pill-container.border', label: 'Border', x1: W - 1, x2: W, y: top + H / 2 }]),
        ],
      },
      {
        ...base,
        id: 'press-layer',
        label: 'Press wash',
        level: 2,
        side: 'end',
        x: 0,
        y: top,
        w: W,
        h: H,
        r,
        paint: state === 'pressed' ? { kind: 'box', fill: wash } : none,
        context: ['pill-container'],
        frame: { x: -4, y: top - 4, w: W + 8, h: H + 8 },
        dims: [
          { kind: 'h', id: 'press-layer.width', label: 'Width', x1: 0, x2: W, ya: top, yb: top, edge: top, side: 'above' },
          { kind: 'v', id: 'press-layer.height', label: 'Height', y1: top, y2: top + H, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        ...base,
        id: 'check',
        label: 'Check',
        level: on ? 3 : 6,
        x: checkX,
        y: iy,
        w: icon,
        h: icon,
        paint: { kind: 'icon', d: CHECK, view: 14, stroke: 1.5, color: ink },
        context: ['pill-container', 'label'],
        frame: { x: -4, y: top - 4, w: W + 8, h: H + 8 },
        dims: [
          { kind: 'h', id: 'check.size', label: 'Size', x1: checkX, x2: checkX + icon, ya: iy, yb: iy, edge: top, side: 'above' },
          { kind: 'h', id: 'check.inset', label: 'From the start', x1: 0, x2: checkX, ya: iy + icon, yb: iy + icon, edge: top + H, side: 'below' },
          { kind: 'h', id: 'check.gap', label: 'Gap', token: 's1 / 2', x1: checkX + icon, x2: padOn, ya: iy + icon, yb: ly + line, edge: top + H, side: 'below', level: 1 },
        ],
      },
      {
        ...base,
        id: 'leading-icon',
        label: 'Leading icon',
        level: 3,
        x: lx,
        y: iy,
        w: icon,
        h: icon,
        paint: { kind: 'icon', d: CALENDAR, view: 14, stroke: 1.5, color: ink },
        context: ['pill-container', 'label'],
        // The icon with the whole label beside it: a label cut short would look like a mistake.
        frame: { x: -4, y: top - 4, w: labelX + lw + 8, h: H + 8 },
        dims: [
          { kind: 'h', id: 'leading-icon.size', label: 'Size', x1: lx, x2: lx + icon, ya: iy, yb: iy, edge: top, side: 'above' },
          { kind: 'h', id: 'leading-icon.inset', label: 'Inset', token: 's3', x1: 0, x2: lx, ya: iy + icon, yb: iy + icon, edge: top + H, side: 'below' },
          { kind: 'h', id: 'leading-icon.gap', label: 'Gap', token: 's2', x1: lx + icon, x2: labelX, ya: iy + icon, yb: ly + line, edge: top + H, side: 'below', level: 1 },
        ],
      },
      {
        ...base,
        id: 'label',
        label: 'Label',
        level: on || icons ? 4 : 3,
        side: 'end',
        x: labelX,
        y: ly,
        w: lw,
        h: line,
        paint: { kind: 'text', text, size: 14, line, weight: 500, color: ink },
        context: removable ? ['pill-container', 'remove-icon'] : dropdown ? ['pill-container', 'arrow'] : on ? ['pill-container', 'check'] : ['pill-container'],
        // A choice shows its whole pill, so the room each side of the label can be read.
        frame: choice
          ? { x: -4, y: top - 4, w: W + 8, h: H + 8 }
          : { x: labelX - 14, y: top, w: removable ? lw + gapRemove + icon + 28 : dropdown ? lw + gapTrail + icon + 28 : lw + 28, h: H },
        dims: [
          { kind: 'h', id: 'label.width', label: 'Width', x1: labelX, x2: labelX + lw, ya: ly, yb: ly, edge: top, side: 'above' },
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'chip 14/20', y1: ly, y2: ly + line, xa: labelX, xb: labelX, edge: labelX - 14, side: 'start' },
          { kind: 'v', id: 'label.inset', label: 'Above', y1: top, y2: ly, xa: labelX + lw, xb: labelX + lw, edge: labelX + lw + 14, side: 'end' },
          ...(removable ? [{ kind: 'h' as const, id: 'label.gap', label: 'Gap to the cross', token: 's1 × 1.5', x1: labelX + lw, x2: rx, ya: ly + line, yb: iy + icon, edge: top + H, side: 'below' as const }] : []),
          ...(choice && !on
            ? [
                { kind: 'h' as const, id: 'label.start', label: 'Padding at the start', x1: 0, x2: labelX, ya: ly + line, yb: ly + line, edge: top + H, side: 'below' as const },
                { kind: 'h' as const, id: 'label.end', label: 'Padding at the end', x1: labelX + lw, x2: W, ya: ly + line, yb: ly + line, edge: top + H, side: 'below' as const },
              ]
            : []),
          ...(dropdown ? [{ kind: 'h' as const, id: 'label.start', label: 'Padding at the start', token: 's3', x1: 0, x2: labelX, ya: ly + line, yb: ly + line, edge: top + H, side: 'below' as const }] : []),
          ...(on ? [{ kind: 'h' as const, id: 'label.end', label: 'Padding at the end', token: 's3', x1: labelX + lw, x2: W, ya: ly + line, yb: ly + line, edge: top + H, side: 'below' as const }] : []),
        ],
      },
      {
        ...base,
        id: 'trailing-icon',
        label: 'Trailing icon',
        level: 5,
        side: 'end',
        x: trailX,
        y: iy,
        w: icon,
        h: icon,
        paint: { kind: 'icon', d: CHEVRON, view: 14, stroke: 1.5, color: ink },
        context: ['pill-container', 'label'],
        frame: { x: labelX - 4, y: top - 4, w: W - labelX + 8, h: H + 8 },
        dims: [
          { kind: 'h', id: 'trailing-icon.size', label: 'Size', x1: trailX, x2: trailX + icon, ya: iy, yb: iy, edge: top, side: 'above' },
          { kind: 'h', id: 'trailing-icon.gap', label: 'Gap', token: 's1', x1: trailX - gapTrail, x2: trailX, ya: ly + line, yb: iy + icon, edge: top + H, side: 'below' },
          { kind: 'h', id: 'trailing-icon.inset', label: 'Inset', token: 's3', x1: trailX + icon, x2: W, ya: iy + icon, yb: iy + icon, edge: top + H, side: 'below', level: 1 },
        ],
      },
      {
        ...base,
        id: 'arrow',
        label: 'Arrow',
        level: dropdown ? 5 : 6,
        side: 'end',
        x: ax,
        y: iy,
        w: icon,
        h: icon,
        paint: { kind: 'icon', d: CHEVRON, view: 14, stroke: 1.5, color: ink },
        context: ['pill-container', 'label'],
        frame: { x: labelX - 4, y: top - 4, w: W - labelX + 8, h: H + 8 },
        dims: [
          { kind: 'h', id: 'arrow.size', label: 'Size', x1: ax, x2: ax + icon, ya: iy, yb: iy, edge: top, side: 'above' },
          { kind: 'h', id: 'arrow.gap', label: 'Gap', token: 's1', x1: ax - gapTrail, x2: ax, ya: ly + line, yb: iy + icon, edge: top + H, side: 'below' },
          { kind: 'h', id: 'arrow.end', label: 'End padding', token: 's2', x1: ax + icon, x2: W, ya: iy + icon, yb: iy + icon, edge: top + H, side: 'below', level: 1 },
        ],
      },
      {
        ...base,
        id: 'remove-icon',
        label: 'Remove icon',
        level: removable ? 4 : 6,
        side: 'end',
        x: rx,
        y: iy,
        w: icon,
        h: icon,
        paint: { kind: 'icon', d: CLOSE, view: 14, stroke: 1.5, color: ink },
        context: ['pill-container', 'label'],
        // The cross with the whole label before it and the pill's end after it.
        frame: { x: labelX - 4, y: top - 4, w: W - labelX + 8, h: H + 8 },
        dims: [
          { kind: 'h', id: 'remove-icon.size', label: 'Size', x1: rx, x2: rx + icon, ya: iy, yb: iy, edge: top, side: 'above' },
          { kind: 'h', id: 'remove-icon.gap', label: 'Gap', token: 's1 × 1.5', x1: rx - gapRemove, x2: rx, ya: ly + line, yb: iy + icon, edge: top + H, side: 'below' },
          { kind: 'h', id: 'remove-icon.end', label: 'From the end', x1: rx + icon, x2: W, ya: iy + icon, yb: iy + icon, edge: top + H, side: 'below', level: 1 },
        ],
      },
    ];
    // Every form lists every piece. The ones a form does not have stay where they would stand.
    const gone = dropdown
      ? ['check', 'leading-icon', 'trailing-icon', 'remove-icon']
      : removable
      ? ['check', 'leading-icon', 'trailing-icon', 'arrow']
      : icons
        ? ['check', 'remove-icon', 'arrow']
        : on
          ? ['leading-icon', 'trailing-icon', 'remove-icon', 'arrow']
          : ['check', 'leading-icon', 'trailing-icon', 'remove-icon', 'arrow'];
    return pieces.map((piece) => (gone.includes(piece.id) ? { ...piece, absent: true } : piece));
  },
};

export default chip;
