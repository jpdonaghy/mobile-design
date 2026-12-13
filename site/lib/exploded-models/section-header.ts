import { none, v, type Dim, type Model, type Piece, type Rect, type Solo } from '../exploded-types';

/** The glyphs, as lines on a 24 grid: the chevron, and the three dots of "more", each a small
    ring drawn thick enough to close. */
const CHEVRON = 'M9.5 6.5 15 12l-5.5 5.5';
const MORE = 'M12 5a1 1 0 1 0 0 2a1 1 0 1 0 0-2ZM12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2ZM12 17a1 1 0 1 0 0 2a1 1 0 1 0 0-2Z';

/** A share of a token, as the press wash is written. */
const share = (name: string, pct: number) => `color-mix(in srgb, ${v(name)} ${pct}%, transparent)`;

/** The smaller heading with its one action, as the "smaller" variant above shows it: "Upcoming
    bills" with "View all" and its arrow, the spec's numbers at the comfortable density, across a
    phone's width (360, a sample) and standing alone, so it keeps the whole air it owns above and
    below. The header has no surface of its own: the row and the air paint nothing. The states
    press the action, focus it, and fold it into the three-dot button that several actions
    become; the menu or sheet that button opens is another component and is not drawn. The last
    state is the small label used inside a card, with the same words and its value after them:
    the only place the value appears. The action's pieces stay where they stood there, empty. */
const sectionHeader: Model = {
  id: 'section-header',
  name: 'Section header',
  names: [
    { id: 'action-icon', label: 'Action icon', side: 'end' },
    { id: 'trailing-icon', label: 'Action arrow', side: 'end' },
    { id: 'action-label', label: 'Action label', side: 'end' },
    { id: 'focus-ring', label: 'Focus ring', side: 'end' },
    { id: 'press-layer', label: 'Press layer', side: 'end' },
    { id: 'action-slot', label: 'Action', side: 'end' },
    { id: 'trailing', label: 'Value' },
    { id: 'label', label: 'Label' },
    { id: 'row', label: 'Row' },
    { id: 'outer-spacing', label: 'Outer spacing' },
  ],
  gap: 40,
  // Nothing of its own lies under its text: a whole shadow would be a dark slab there.
  shade: 0.3,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'focused', label: 'Focused' },
    { id: 'more', label: 'More' },
    { id: 'card', label: 'In a card' },
  ],
  build(env, state) {
    const pressed = state === 'pressed';
    const focused = state === 'focused';
    const more = state === 'more';
    const card = state === 'card';

    // Down: the air above (grouped, 16), the row at its floor of 44, the air below (related, 12).
    // Everything in the row is centred on it.
    const W = 360;
    const top = 16;
    const bottom = 12;
    const rowH = 44;
    const rowY = top;
    const H = top + rowH + bottom;
    const line = 24;
    const labelY = rowY + (rowH - line) / 2;

    // Across: the gutter, the label taking what is left, 12, the action, the gutter.
    const pad = 20;
    const gapS3 = 12;
    const s2 = 8;
    const s1 = 4;
    const arrow = 18;
    const glyph = 20;
    const box = glyph + s2;
    const actText = 'View all';
    const actW = env.text(actText, 16, 500);
    const textSlotW = s2 + actW + s1 + arrow + s2;
    const slotW = more ? rowH : textSlotW;
    const slotX = W - pad - slotW;
    const labelW = slotX - gapS3 - pad;
    const labelText = 'Upcoming bills';
    const labelTextW = env.text(labelText, 16, 500);

    // The text action: its padded box, 32 high, centred in the 44 row; the label 8 in and 4 down,
    // then 4 and the 18 arrow. The three-dot button: a 28 round box centred in a 44 square, the
    // 20 glyph 4 inside it.
    const textX = W - pad - textSlotW;
    const textPress: Rect = { x: textX, y: rowY + (rowH - (s1 + line + s1)) / 2, w: textSlotW, h: s1 + line + s1 };
    const moreX = W - pad - rowH;
    const morePress: Rect = { x: moreX + (rowH - box) / 2, y: rowY + (rowH - box) / 2, w: box, h: box };
    const press = more ? morePress : textPress;
    const sm = env.radius('sm');
    const pressR = more ? box / 2 : sm;
    const actX = textX + s2;
    const actY = textPress.y + s1;
    const arrowX = actX + actW + s1;
    const arrowY = actY + (line - arrow) / 2;
    const iconX = morePress.x + s1;
    const iconY = morePress.y + s1;

    // The focus ring: 2 wide, 2 out from the box it goes round, its corners that much rounder.
    const ringW = 2;
    const ringGap = 2;
    const out = ringW + ringGap;
    const ring: Rect = { x: press.x - out, y: press.y - out, w: press.w + 2 * out, h: press.h + 2 * out };

    // The small label in a card: 16 of air over it, then the label on a 20 line, 8, and the value
    // on the same line. No side padding and no air below: the card's padding holds it, so it
    // stands where the header's text starts. In the header the value is never shown: its outline
    // stands where it would follow the heading.
    const lead = 16;
    const small = 20;
    const valueText = '1,240.50';
    const valueW = env.text(valueText, 14, 400);
    const smallLabelW = env.text(labelText, 14, 500);
    const smallW = smallLabelW + s2 + valueW;
    const valueX = card ? pad + smallLabelW + s2 : pad + labelTextW + s2;
    const valueY = card ? lead : labelY + (line - small) / 2;
    const smallFrame: Rect = { x: pad - 12, y: lead - 14, w: smallW + 24, h: small + 28 };
    const smallWhole: Rect = { x: pad - 12, y: -8, w: smallW + 24, h: lead + small + 16 };

    const link = v('wayfinding-link');
    const pressPaint: Solo = pressed ? { kind: 'box', fill: share('ink-primary', 6) } : none;
    const shown = (paint: Solo): Solo => (card ? none : paint);

    // How far forward each piece stands. The air lies on the floor and the row just over it; the
    // label and the action's tap area stand side by side on the row's plane. Over the tap area,
    // back to front as the spec has them: the press layer, the focus ring round it, the action's
    // label and its arrow beside it, then the icon, which takes the arrow's place.
    const at = {
      outer: 0,
      row: 0.6,
      label: 1.6,
      slot: 1.6,
      trailing: 2.2,
      press: 2.6,
      ring: 3.4,
      actLabel: 4.2,
      arrow: 4.6,
      icon: 5.2,
    };

    const whole: Rect = { x: -8, y: -8, w: W + 16, h: H + 16 };
    // The action and the gutter after it, with the end of the gap before it.
    const actionFrame: Rect = { x: slotX - 30, y: rowY - 14, w: W - slotX + 40, h: rowH + 28 };
    // The label's slot, from the screen's edge.
    const labelFrame: Rect = { x: -12, y: rowY - 14, w: pad + labelW + 24, h: rowH + 28 };
    const actionContent = more ? ['action-icon'] : ['action-label', 'trailing-icon'];

    const pressDims: Dim[] = more
      ? [
          { kind: 'h', id: 'press-layer.width', label: 'Width', token: 's5 + s2', x1: press.x, x2: press.x + press.w, ya: press.y, yb: press.y, edge: rowY, side: 'above' },
          { kind: 'v', id: 'press-layer.height', label: 'Height', token: 's5 + s2', y1: press.y, y2: press.y + press.h, xa: press.x + press.w, xb: press.x + press.w, edge: slotX + slotW, side: 'end' },
        ]
      : [
          { kind: 'v', id: 'press-layer.height', label: 'Height', y1: press.y, y2: press.y + press.h, xa: press.x + press.w, xb: press.x + press.w, edge: press.x + press.w, side: 'end' },
          { kind: 'r', id: 'press-layer.corner', label: 'Corner', token: 'radius.sm', x: press.x, y: press.y, r: sm },
        ];

    const pieces: Piece[] = [
      {
        id: 'outer-spacing',
        label: 'Outer spacing',
        side: 'start',
        level: at.outer,
        ...(card ? { x: pad, y: 0, w: smallW, h: lead + small } : { x: 0, y: 0, w: W, h: H }),
        r: 0,
        paint: none,
        context: card ? ['label', 'trailing'] : ['label', ...actionContent],
        frame: card ? smallWhole : whole,
        dims: card
          ? [{ kind: 'v', id: 'outer-spacing.above', label: 'Air above', token: 's4', y1: 0, y2: lead, xa: pad, xb: pad, edge: pad, side: 'start' }]
          : [
              { kind: 'v', id: 'outer-spacing.above', label: 'Air above', token: 'grouped', y1: 0, y2: rowY, xa: W, xb: W, edge: W, side: 'end' },
              { kind: 'v', id: 'outer-spacing.below', label: 'Air below', token: 'related', y1: rowY + rowH, y2: H, xa: W, xb: W, edge: W, side: 'end' },
            ],
      },
      {
        id: 'row',
        label: 'Row',
        side: 'start',
        level: at.row,
        ...(card ? { x: pad, y: lead, w: smallW, h: small } : { x: 0, y: rowY, w: W, h: rowH }),
        r: 0,
        paint: none,
        context: card ? ['label', 'trailing'] : ['label', ...actionContent],
        frame: card ? smallWhole : whole,
        dims: card
          ? [
              { kind: 'v', id: 'row.height', label: 'Height', y1: lead, y2: lead + small, xa: pad, xb: pad, edge: pad, side: 'start' },
              { kind: 'h', id: 'row.width', label: 'Width', x1: pad, x2: pad + smallW, ya: lead + small, yb: lead + small, edge: lead + small, side: 'below' },
            ]
          : [
              { kind: 'v', id: 'row.height', label: 'Height', token: 'touchTarget', y1: rowY, y2: rowY + rowH, xa: 0, xb: 0, edge: 0, side: 'start' },
              { kind: 'h', id: 'row.start', label: 'Start padding', token: 'padScreen', x1: 0, x2: pad, ya: rowY + rowH, yb: labelY + line, edge: rowY + rowH, side: 'below' },
              { kind: 'h', id: 'row.end', label: 'End padding', token: 'padScreen', x1: W - pad, x2: W, ya: rowY + rowH, yb: rowY + rowH, edge: rowY + rowH, side: 'below' },
            ],
      },
      {
        id: 'label',
        label: 'Label',
        side: 'start',
        level: at.label,
        ...(card ? { x: pad, y: lead, w: smallLabelW, h: small } : { x: pad, y: labelY, w: labelW, h: line }),
        r: 0,
        anchor: card ? { x: pad, y: lead + small / 2 } : { x: pad, y: labelY + line / 2 },
        // The slot it fills, and its one line at the start of it. In a card it is as wide as its
        // words, in the small label's style.
        paint: {
          kind: 'group',
          bits: card
            ? [
                { x: pad, y: lead, w: smallLabelW, h: small, r: 0, paint: none },
                { x: pad, y: lead, w: smallLabelW, h: small, r: 0, paint: { kind: 'text', text: labelText, size: 14, line: small, weight: 500, color: v('ink-secondary') } },
              ]
            : [
                { x: pad, y: labelY, w: labelW, h: line, r: 0, paint: none },
                { x: pad, y: labelY, w: labelTextW, h: line, r: 0, paint: { kind: 'text', text: labelText, size: 16, line, weight: 500, color: v('ink-secondary') } },
              ],
        },
        context: card ? ['trailing'] : [],
        frame: card ? smallFrame : labelFrame,
        dims: card
          ? [
              { kind: 'v', id: 'label.line', label: 'Line height', token: 'kicker 14/20', y1: lead, y2: lead + small, xa: pad, xb: pad, edge: pad, side: 'start' },
              { kind: 'h', id: 'label.gap', label: 'Gap', token: 's2', x1: pad + smallLabelW, x2: valueX, ya: lead, yb: lead, edge: lead, side: 'above' },
            ]
          : [
              { kind: 'v', id: 'label.line', label: 'Line height', token: 'heading3 16/24', y1: labelY, y2: labelY + line, xa: pad, xb: pad, edge: 0, side: 'start' },
              { kind: 'h', id: 'label.pad', label: 'Side padding', token: 'padScreen', x1: 0, x2: pad, ya: rowY + rowH, yb: labelY + line, edge: rowY + rowH, side: 'below' },
            ],
      },
      {
        id: 'action-slot',
        label: 'Action',
        side: 'end',
        level: at.slot,
        x: slotX,
        y: rowY,
        w: slotW,
        h: rowH,
        r: 0,
        paint: none,
        context: ['press-layer', ...actionContent],
        frame: actionFrame,
        dims: [
          { kind: 'v', id: 'action-slot.tap', label: 'Tap area', token: 'touchTarget', y1: rowY, y2: rowY + rowH, xa: slotX, xb: slotX, edge: slotX, side: 'start' },
          { kind: 'h', id: 'action-slot.gap', label: 'Gap', token: 's3', x1: slotX - gapS3, x2: slotX, ya: rowY, yb: rowY, edge: rowY, side: 'above' },
          { kind: 'h', id: 'action-slot.pad', label: 'Side padding', token: 'padScreen', x1: slotX + slotW, x2: W, ya: rowY + rowH, yb: rowY + rowH, edge: rowY + rowH, side: 'below' },
        ],
      },
      {
        id: 'press-layer',
        label: 'Press layer',
        side: 'end',
        level: at.press,
        ...press,
        r: pressR,
        paint: pressPaint,
        context: actionContent,
        frame: actionFrame,
        dims: pressDims,
      },
      {
        id: 'focus-ring',
        label: 'Focus ring',
        side: 'end',
        level: at.ring,
        ...ring,
        r: pressR + out,
        paint: focused ? { kind: 'box', ring: { w: ringW, color: v('wayfinding-focus') } } : none,
        // Only the box it goes round: the label's line would be cut by so close a frame.
        context: ['press-layer'],
        frame: { x: ring.x - 14, y: ring.y - 12, w: 56, h: 52 },
        dims: [
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', x: ring.x, y: ring.y, r: pressR + out },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', x1: ring.x, x2: ring.x + ringW, y: press.y + press.h / 2 - 5 },
          { kind: 'in', id: 'focus-ring.gap', label: 'Gap', token: 's1 / 2', x1: ring.x + ringW, x2: press.x, y: press.y + press.h / 2 + 5 },
        ],
      },
      {
        id: 'action-label',
        label: 'Action label',
        side: 'end',
        level: at.actLabel,
        x: actX,
        y: actY,
        w: actW,
        h: line,
        r: 0,
        paint: more ? none : shown({ kind: 'text', text: actText, size: 16, line, weight: 500, color: link }),
        context: ['press-layer', 'trailing-icon'],
        frame: { x: textX - 30, y: textPress.y - 16, w: actW + 70, h: textPress.h + 32 },
        dims: [
          { kind: 'v', id: 'action-label.line', label: 'Line height', token: 'label 16/24', y1: actY, y2: actY + line, xa: actX, xb: actX, edge: textX, side: 'start' },
          { kind: 'h', id: 'action-label.pad', label: 'Side padding', token: 's2', x1: textX, x2: actX, ya: textPress.y + textPress.h, yb: actY + line, edge: textPress.y + textPress.h, side: 'below' },
          { kind: 'v', id: 'action-label.top', label: 'Top padding', token: 's1', y1: textPress.y, y2: actY, xa: actX, xb: actX, edge: textX, side: 'start', level: 1 },
        ],
      },
      {
        id: 'trailing-icon',
        label: 'Action arrow',
        side: 'end',
        level: at.arrow,
        x: arrowX,
        y: arrowY,
        w: arrow,
        h: arrow,
        r: 0,
        // The glyph fills little of its box: the line ends at its point.
        anchor: { x: arrowX + (15 / 24) * arrow, y: arrowY + arrow / 2 },
        paint: more ? none : shown({ kind: 'icon', d: CHEVRON, view: 24, stroke: 2, color: link }),
        context: ['press-layer', 'action-label'],
        // The whole action, so the label beside it is not cut.
        frame: { x: textX - 14, y: textPress.y - 18, w: textSlotW + 48, h: textPress.h + 36 },
        dims: [
          { kind: 'h', id: 'trailing-icon.size', label: 'Size', x1: arrowX, x2: arrowX + arrow, ya: arrowY, yb: arrowY, edge: textPress.y, side: 'above' },
          { kind: 'h', id: 'trailing-icon.gap', label: 'Gap', token: 's1', x1: arrowX - s1, x2: arrowX, ya: actY + line, yb: arrowY + arrow, edge: textPress.y + textPress.h, side: 'below' },
          { kind: 'h', id: 'trailing-icon.end', label: 'End padding', token: 's2', x1: arrowX + arrow, x2: textX + textSlotW, ya: arrowY + arrow, yb: textPress.y + textPress.h, edge: textPress.y + textPress.h, side: 'below' },
        ],
      },
      {
        id: 'action-icon',
        label: 'Action icon',
        side: 'end',
        level: at.icon,
        x: iconX,
        y: iconY,
        w: glyph,
        h: glyph,
        r: 0,
        paint: more ? { kind: 'icon', d: MORE, view: 24, stroke: 2, color: v('ink-primary') } : none,
        context: ['press-layer'],
        frame: { x: moreX - 14, y: rowY - 12, w: rowH + 28, h: rowH + 24 },
        dims: [
          { kind: 'h', id: 'action-icon.size', label: 'Icon', token: 's5', x1: iconX, x2: iconX + glyph, ya: iconY, yb: iconY, edge: morePress.y, side: 'above' },
          { kind: 'h', id: 'action-icon.inset', label: 'Inset', token: 's1', x1: morePress.x, x2: iconX, ya: morePress.y + morePress.h / 2, yb: iconY + glyph, edge: morePress.y + morePress.h, side: 'below' },
        ],
      },
      {
        id: 'trailing',
        label: 'Value',
        side: 'start',
        level: at.trailing,
        x: valueX,
        y: valueY,
        w: valueW,
        h: 20,
        r: 0,
        paint: card ? { kind: 'text', text: valueText, size: 14, line: small, weight: 400, color: v('ink-secondary') } : none,
        context: ['label'],
        frame: card ? smallFrame : { x: pad - 12, y: rowY - 10, w: labelTextW + s2 + valueW + 36, h: rowH + 20 },
        dims: card
          ? [
              { kind: 'h', id: 'trailing.gap', label: 'Gap', token: 's2', x1: pad + smallLabelW, x2: valueX, ya: lead, yb: lead, edge: lead, side: 'above' },
              { kind: 'v', id: 'trailing.line', label: 'Line height', token: 'bodySmall 14/20', y1: lead, y2: lead + small, xa: valueX + valueW, xb: valueX + valueW, edge: valueX + valueW, side: 'end' },
            ]
          : [{ kind: 'h', id: 'trailing.gap', label: 'Gap', token: 's2', x1: pad + labelTextW, x2: valueX, ya: labelY, yb: valueY, edge: labelY, side: 'above' }],
      },
    ];
    return pieces;
  },
};

export default sectionHeader;
