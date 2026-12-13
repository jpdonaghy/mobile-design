import { none, v, type Bit, type Dim, type Model, type Paint, type Piece, type Rect, type Solo } from '../exploded-types';

/** The glyphs, as lines on a 24 grid: the arrow under the words, two arrows round a circle, a
    person with a plus, and an arrow out of a door. */
const CHEVRON = 'M6 9.5l6 6 6-6';
const CYCLE = 'M19 12a7 7 0 0 1-13.06 3.5M5.33 18.94 5.94 15.5l3.29 1.2M5 12a7 7 0 0 1 13.06-3.5M18.67 5.06l-.61 3.44-3.29-1.2';
const PERSON_ADD = 'M9 11.5a3.5 3.5 0 1 0 0-7a3.5 3.5 0 1 0 0 7ZM3 19.5c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M18.5 8v6M15.5 11h6';
const SIGN_OUT = 'M10 4.5H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.5h4M10.5 12h9.5M16.5 8.5 20 12l-3.5 3.5';

/** A share of a token, as the press wash is written. */
const share = (name: string, pct: number) => `color-mix(in srgb, ${v(name)} ${pct}%, transparent)`;

/** The menu opened by a few words, "Not you?", held open in place as the page shows it: the
    trigger, and under it the panel, its end on the trigger's end, with three account actions at
    the comfortable density. The page's sample has two rows; a third is added so the row that
    comes apart is a middle one, clear of the panel's rounded corners, which clip the rows' fills.
    The middle row's pieces come apart; the other rows' stay flat on the panel. The backdrop and
    the preview belong to the long-press kind's route, as a scrim does, and are not drawn; the
    panel's shadow cannot be drawn. The trigger's states are a closed menu; the rows' an open one. */
const actionMenu: Model = {
  id: 'action-menu',
  name: 'Action menu',
  names: [
    { id: 'trigger-label', label: 'Trigger text', side: 'end' },
    { id: 'trigger-icon', label: 'Trigger icon', side: 'end' },
    { id: 'focus-ring', label: 'Focus ring', side: 'end' },
    { id: 'press-layer', label: 'Press layer', side: 'end' },
    { id: 'trigger', label: 'Trigger', side: 'end' },
    { id: 'label', label: 'Label' },
    { id: 'glyph-slot', label: 'Icon' },
    { id: 'panel', label: 'Panel' },
    { id: 'divider', label: 'Divider' },
    { id: 'row', label: 'Row' },
  ],
  states: [
    { id: 'open', label: 'Open' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'focused', label: 'Focused' },
    { id: 'row-pressed', label: 'Row pressed' },
    { id: 'row-focused', label: 'Row focused' },
  ],
  gap: 40,
  // The trigger's states close the menu, and a closed menu paints nothing over the floor: a whole
  // shadow there would be a dark slab under its outlines.
  shade: 0.45,
  build(env, state) {
    /** The trigger's states come before the menu opens. */
    const closed = state === 'pressed' || state === 'focused';
    const triggerPressed = state === 'pressed';
    const triggerFocused = state === 'focused';
    const rowPressed = state === 'row-pressed';
    const rowFocused = state === 'row-focused';

    const sm = env.radius('sm');
    const lg = env.radius('lg');

    // The trigger: the label and the 16 arrow, 4 apart, padded 8 across and 4 down, in a tap
    // area 48 tall. Its end is the panel's end.
    const W = 248;
    const word = 'Not you?';
    const tw = env.text(word, 16, 500);
    const TW = 8 + tw + 4 + 16 + 8;
    const TX = W - TW;
    const tap: Rect = { x: TX, y: 0, w: TW, h: 48 };
    const box: Rect = { x: TX, y: 8, w: TW, h: 32 };
    const ring: Rect = { x: TX - 4, y: 4, w: TW + 8, h: 40 };
    const words: Rect = { x: TX + 8, y: 12, w: tw, h: 24 };
    const arrow: Rect = { x: TX + 8 + tw + 4, y: 16, w: 16, h: 16 };
    /** The word that opens the menu is link blue, as a text button's. */
    const brand = v('wayfinding-link');

    // The panel, 4 under the trigger: three rows of the least height with a hairline between.
    const top = 48 + 4;
    const rowH = 56;
    const rows: Rect[] = [0, 1, 2].map((i) => ({ x: 0, y: top + i * (rowH + 1), w: W, h: rowH }));
    const H = 3 * rowH + 2;
    const panel: Rect = { x: 0, y: top, w: W, h: H };
    const mid = rows[1]!;
    const dividers = [rows[0]!.y + rowH, rows[1]!.y + rowH];

    // Across a row: 24, the 18 glyph slot, 12, then the label filling what is left up to 24
    // from the end. Down: the one line of 24 stands in the middle of the row, the glyph in the
    // middle of the line.
    const pad = 24;
    const glyph = 18;
    const textX = pad + glyph + 12;
    const textW = W - pad - textX;
    const lineY = (r: Rect) => r.y + (rowH - 24) / 2;
    const labels = ['Switch account', 'Add another account', 'Sign out'];
    const glyphs = [CYCLE, PERSON_ADD, SIGN_OUT];
    const glyphBit = (i: number): Bit => ({
      x: pad,
      y: lineY(rows[i]!) + 3,
      w: glyph,
      h: glyph,
      r: 0,
      paint: closed ? none : { kind: 'icon', d: glyphs[i]!, view: 24, stroke: 1.8, color: v('ink-secondary') },
    });
    const labelBit = (i: number): Bit => ({
      x: textX,
      y: lineY(rows[i]!),
      w: textW,
      h: 24,
      r: 0,
      paint: closed ? none : { kind: 'text', text: labels[i]!, size: 16, line: 24, weight: 500, color: v('ink-primary') },
    });
    const midLine = lineY(mid);
    const midText = env.text(labels[1]!, 16, 500);

    // The middle row: a wash while pressed; the focus ring round the row's box while the keyboard
    // is on it, the box 16 in from each side of the panel (padScreen - s2 at the panel's 24).
    const md = env.radius('md');
    const boxX = pad - 8;
    const rowRing: Bit = {
      x: boxX - 4,
      y: mid.y - 4,
      w: W - 2 * boxX + 8,
      h: rowH + 8,
      r: Math.max(0, md - 6) + 4,
      paint: { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } },
    };
    const rowPaint: Paint = closed
      ? none
      : rowPressed
        ? { kind: 'box', fill: share('ink-primary', 6) }
        : rowFocused
          ? { kind: 'group', bits: [rowRing] }
          : none;

    // How far forward each piece stands. The panel stands just off the floor, so the top row's
    // words, a step over it, still fall on it. That step holds the rows on one plane: the middle
    // row's box, the hairlines, and the other rows' glyphs and labels.
    // The middle row's glyph and label come apart from there, high enough to clear the top row
    // they rise over. The trigger stands over the panel's top end, so it stands highest: its tap
    // area, the press layer, the ring round it, then what it shows.
    const at = {
      panel: 0.2,
      plane: 0.6,
      glyph: 2.6,
      label: 3,
      trigger: 2.6,
      press: 3,
      ring: 3.4,
      arrow: 3.8,
      words: 4.4,
    };

    // The trigger's plates frame it whole, with the panel's top under it.
    const triggerFrame: Rect = { x: TX - 14, y: -6, w: TW + 28, h: 48 + 4 + 14 };
    const rowsFrame: Rect = { x: -12, y: top - 10, w: W + 24, h: H + 20 };
    const textFrame: Rect = { x: -12, y: top - 6, w: textX + midText + 24, h: H + 12 };

    const focusDims: Dim[] = rowFocused
      ? [{ kind: 'in', id: 'row.bar', label: 'Focus bar', token: 'listRowAccentWidth', x1: 0, x2: 3, y: mid.y + rowH / 2 }]
      : [];

    const pieces: Piece[] = [
      {
        id: 'trigger',
        label: 'Trigger',
        side: 'end',
        level: at.trigger,
        ...tap,
        r: 0,
        paint: none,
        context: ['trigger-label', 'trigger-icon', 'panel'],
        frame: triggerFrame,
        dims: [
          { kind: 'v', id: 'trigger.height', label: 'Tap area', token: 'standardTapTarget', y1: 0, y2: 48, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'v', id: 'trigger.gap', label: 'Gap below', token: 's1', y1: 48, y2: top, xa: TX, xb: TX, edge: TX, side: 'start' },
        ],
      },
      {
        id: 'press-layer',
        label: 'Press layer',
        side: 'end',
        level: at.press,
        ...box,
        r: sm,
        paint: triggerPressed ? { kind: 'box', fill: share('ink-primary', 6) } : none,
        context: ['trigger-label', 'trigger-icon'],
        frame: triggerFrame,
        dims: [
          { kind: 'v', id: 'press-layer.height', label: 'Height', y1: box.y, y2: box.y + box.h, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'v', id: 'press-layer.pad', label: 'Top padding', token: 's1', y1: box.y, y2: words.y, xa: W - sm, xb: words.x + tw, edge: W, side: 'end', level: 1 },
          { kind: 'h', id: 'press-layer.side', label: 'Side padding', token: 's2', x1: TX, x2: words.x, ya: box.y + box.h, yb: words.y + 24, edge: tap.h, side: 'below' },
          { kind: 'r', id: 'press-layer.corner', label: 'Corner', token: 'radius.sm', x: box.x, y: box.y, r: sm },
        ],
      },
      {
        id: 'focus-ring',
        label: 'Focus ring',
        side: 'end',
        level: at.ring,
        ...ring,
        r: sm + 4,
        paint: triggerFocused ? { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } } : none,
        context: ['press-layer'],
        frame: { x: TX - 10, y: -2, w: 44, h: 52 },
        dims: [
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', x: ring.x, y: ring.y, r: sm + 4 },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', token: 's1 / 2', x1: ring.x, x2: ring.x + 2, y: 20 },
          { kind: 'in', id: 'focus-ring.gap', label: 'Gap', token: 's1 / 2', x1: ring.x + 2, x2: box.x, y: 28 },
        ],
      },
      {
        id: 'trigger-icon',
        label: 'Trigger icon',
        side: 'end',
        level: at.arrow,
        ...arrow,
        r: 0,
        paint: { kind: 'icon', d: CHEVRON, view: 24, stroke: 2, color: brand },
        context: ['press-layer', 'trigger-label'],
        frame: triggerFrame,
        dims: [
          { kind: 'h', id: 'trigger-icon.size', label: 'Size', token: 's4', x1: arrow.x, x2: arrow.x + 16, ya: arrow.y, yb: arrow.y, edge: box.y, side: 'above' },
          { kind: 'h', id: 'trigger-icon.gap', label: 'Gap before', token: 's1', x1: words.x + tw, x2: arrow.x, ya: words.y + 24, yb: arrow.y + 16, edge: box.y + box.h, side: 'below' },
          { kind: 'h', id: 'trigger-icon.pad', label: 'Side padding', token: 's2', x1: arrow.x + 16, x2: W, ya: arrow.y + 16, yb: box.y + box.h, edge: box.y + box.h, side: 'below' },
        ],
      },
      {
        id: 'trigger-label',
        label: 'Trigger text',
        side: 'end',
        level: at.words,
        ...words,
        r: 0,
        paint: { kind: 'text', text: word, size: 16, line: 24, weight: 500, color: brand },
        context: ['press-layer', 'trigger-icon'],
        frame: triggerFrame,
        dims: [
          { kind: 'v', id: 'trigger-label.line', label: 'Line height', token: 'label 16/24', y1: words.y, y2: words.y + 24, xa: words.x, xb: words.x, edge: TX, side: 'start' },
          { kind: 'h', id: 'trigger-label.pad', label: 'Side padding', token: 's2', x1: TX, x2: words.x, ya: box.y + box.h, yb: words.y + 24, edge: box.y + box.h, side: 'below' },
        ],
      },
      {
        id: 'panel',
        label: 'Panel',
        side: 'start',
        level: at.panel,
        ...panel,
        r: lg,
        ground: true,
        paint: closed ? none : { kind: 'box', fill: v('surfaces-surface'), ring: { w: 1, color: v('hairlines-line') } },
        context: [],
        frame: rowsFrame,
        dims: [
          { kind: 'h', id: 'panel.width', label: 'Width', token: 'actionMenuWidth', x1: 0, x2: W, ya: top, yb: top, edge: top, side: 'above' },
          { kind: 'r', id: 'panel.corner', label: 'Corner', token: 'radius.lg', x: 0, y: top, r: lg },
          { kind: 'in', id: 'panel.edge', label: 'Edge', x1: 0, x2: 1, y: top + H / 2 },
        ],
      },
      {
        id: 'row',
        label: 'Row',
        side: 'start',
        level: at.plane,
        ...mid,
        r: 0,
        paint: rowPaint,
        context: ['panel', 'divider'],
        frame: rowsFrame,
        dims: [
          { kind: 'v', id: 'row.height', label: 'Height', token: 'rowH', y1: mid.y, y2: mid.y + rowH, xa: W, xb: W, edge: W, side: 'end' },
          { kind: 'h', id: 'row.width', label: 'Width', x1: 0, x2: W, ya: mid.y, yb: mid.y, edge: mid.y, side: 'above' },
          ...focusDims,
        ],
      },
      {
        id: 'divider',
        label: 'Divider',
        side: 'start',
        level: at.plane,
        x: pad,
        y: dividers[0]!,
        w: W - 2 * pad,
        h: dividers[1]! + 1 - dividers[0]!,
        r: 0,
        anchor: { x: pad, y: dividers[0]! },
        paint: {
          kind: 'group',
          each: true,
          bits: dividers.map((y) => ({ x: pad, y, w: W - 2 * pad, h: 1, r: 0, paint: closed ? none : ({ kind: 'box', fill: v('hairlines-line') } as Solo) })),
        },
        context: ['panel'],
        frame: { x: -12, y: dividers[0]! - 20, w: 70, h: 41 },
        dims: [
          { kind: 'h', id: 'divider.inset', label: 'Inset', token: 's6', x1: 0, x2: pad, ya: dividers[0]!, yb: dividers[0]!, edge: dividers[0]!, side: 'above' },
          { kind: 'v', id: 'divider.line', label: 'Line', y1: dividers[0]!, y2: dividers[0]! + 1, xa: pad, xb: pad, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'glyph-slot',
        label: 'Icon',
        side: 'start',
        level: at.glyph,
        x: pad,
        y: midLine,
        w: glyph,
        h: 24,
        r: 0,
        paint: { kind: 'group', each: true, bits: [glyphBit(1)] },
        rest: { level: at.plane, bits: [glyphBit(0), glyphBit(2)] },
        seat: { x: pad + glyph / 2, y: midLine + 12 },
        context: ['panel', 'row', 'label'],
        frame: textFrame,
        dims: [
          { kind: 'h', id: 'glyph-slot.size', label: 'Size', token: 'listRowIcon', x1: pad, x2: pad + glyph, ya: midLine + 3, yb: midLine + 3, edge: midLine, side: 'above' },
          { kind: 'h', id: 'glyph-slot.pad', label: 'Side padding', token: 's6', x1: 0, x2: pad, ya: midLine + 24, yb: midLine + 21, edge: midLine + 24, side: 'below' },
          { kind: 'h', id: 'glyph-slot.gap', label: 'Gap', token: 's3', x1: pad + glyph, x2: textX, ya: midLine + 21, yb: midLine + 24, edge: midLine + 24, side: 'below' },
        ],
      },
      {
        id: 'label',
        label: 'Label',
        side: 'start',
        level: at.label,
        x: textX,
        y: midLine,
        w: textW,
        h: 24,
        r: 0,
        paint: { kind: 'group', each: true, bits: [labelBit(1)] },
        rest: { level: at.plane, bits: [labelBit(0), labelBit(2)] },
        seat: { x: textX + midText / 2, y: midLine + 12 },
        context: ['panel', 'row', 'glyph-slot'],
        frame: rowsFrame,
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'label 16/24', y1: midLine, y2: midLine + 24, xa: textX + textW, xb: textX + textW, edge: textX + textW, side: 'end' },
          { kind: 'h', id: 'label.pad', label: 'End padding', token: 's6', x1: textX + textW, x2: W, ya: midLine + 24, yb: midLine + 24, edge: midLine + 24, side: 'below' },
          { kind: 'h', id: 'label.width', label: 'Width', x1: textX, x2: textX + textW, ya: midLine, yb: midLine, edge: midLine, side: 'above' },
        ],
      },
    ];
    return pieces;
  },
};

export default actionMenu;
