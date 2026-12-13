import { none, v, type Bit, type Model, type Paint, type Piece, type Rect, type Solo } from '../exploded-types';

/** The glyphs, as lines on a 24 grid: a receipt with a torn foot, and the chevron. */
const RECEIPT = 'M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5ZM9 8h6M9 12h6M9 16h3.5';
const CHEVRON = 'M9.5 6.5 15 12l-5.5 5.5';

/** A share of a token, as the press wash is written. */
const share = (name: string, pct: number) => `color-mix(in srgb, ${v(name)} ${pct}%, transparent)`;

/** One row with every piece that can stand in a row at once: a receipt in its tile, a title with a
    badge after it, a subtitle, a badge on its own line, a meta line, a value with a line under it,
    a tag at the end and the chevron. The spec's numbers at the comfortable density, at a phone's
    width. The states are the same row pressed, focused, and nested under a
    folder row, where its rail shows. */
const listRow: Model = {
  id: 'list-row',
  name: 'List row',
  names: [
    { id: 'focus-ring', label: 'Focus ring' },
    { id: 'press-layer', label: 'Press layer', side: 'end' },
    { id: 'title-badge', label: 'Title badge', side: 'end' },
    { id: 'right-value', label: 'Value', side: 'end' },
    { id: 'chevron', label: 'Chevron', side: 'end' },
    { id: 'trailing', label: 'Trailing', side: 'end' },
    { id: 'right-sub', label: 'Under value', side: 'end' },
    { id: 'right-column', label: 'End column', side: 'end' },
    { id: 'text-column', label: 'Text', side: 'end' },
        { id: 'title', label: 'Title' },
    { id: 'subtitle', label: 'Subtitle' },
    { id: 'badge', label: 'Badge' },
    { id: 'meta', label: 'Meta' },
    { id: 'leading-slot', label: 'Leading' },
    { id: 'rail', label: 'Rail' },
    { id: 'row-surface', label: 'Row' },
    { id: 'bottom-hairline', label: 'Hairline' },
  ],
  gap: 40,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'focused', label: 'Focused' },
    { id: 'nested', label: 'Nested' },
  ],
  build(env, state) {
    const pressed = state === 'pressed';
    const nested = state === 'nested';

    // Across: the row's own side padding, the well and its gap, the text, then from the end the
    // chevron, the tag and the end column, 8 apart. A nested row starts 18 + 8 further in, under
    // its folder's title.
    const W = 390;
    const gutter = 20;
    /** The row's box for the focus ring: padScreen - s2 in from each side, corners md - 6. */
    const boxX = gutter - 8;
    const boxR = Math.max(0, env.radius('md') - 6);
    const start = gutter + (nested ? 18 + 8 : 0);
    const well = 40;
    const textX = start + well + 12;
    const chevron = 26;
    const chevX = W - gutter - chevron;
    const pill = 18;
    const chip = (label: string) => 8 + env.text(label, 12, 500) + 8;
    const trailW = chip('PDF');
    const trailX = chevX - 8 - trailW;
    const valueText = '$812.40';
    const underText = 'Net pay';
    const valueW = env.text(valueText, 16, 500);
    const underW = env.text(underText, 14, 400);
    const rcW = Math.max(valueW, underW);
    const rcEnd = trailX - 8;
    const rcX = rcEnd - rcW;
    const tcW = rcX - 8 - textX;

    // Down: 12 of padding, then the title line, 1, the subtitle, 8, the badge, 4, the meta line,
    // and 12 more. Everything else is centred on the text.
    const pad = 12;
    const titleY = pad;
    const subY = titleY + 24 + 1;
    const badgeY = subY + 20 + 8;
    const metaY = badgeY + pill + 4;
    const tcH = metaY + 20 - pad;
    const H = pad + tcH + pad;
    const mid = pad + tcH / 2;
    const leadY = mid - well / 2;
    const rcH = 24 + 1 + 20;
    const rcY = mid - rcH / 2;
    const trailY = mid - pill / 2;
    const chevY = mid - chevron / 2;
    const md = env.radius('md');

    const titleText = 'Payslip';
    const titleW = env.text(titleText, 16, 500);
    const tbW = chip('New');
    const tbX = textX + titleW + 8;
    const tbY = titleY + (24 - pill) / 2;
    const subText = 'Mar 1 to Mar 15';
    const subW = env.text(subText, 14, 400);
    const badgeW = chip('Bonus');
    const metaText = 'Added Mar 16';
    const metaW = env.text(metaText, 14, 400);
    const underX = rcEnd - underW;
    const valueX = rcEnd - valueW;

    const text = (value: string, size: number, line: number, weight: number, color: string, tabular?: boolean): Solo => ({
      kind: 'text',
      text: value,
      size,
      line,
      weight,
      color: v(color),
      ...(tabular ? { tabular } : {}),
    });
    /** A badge drawn whole: its pill and its word. */
    const badge = (x: number, y: number, w: number, label: string, fill: string, ink: string): Paint => ({
      kind: 'group',
      bits: [
        { x, y, w, h: pill, r: pill / 2, paint: { kind: 'box', fill: v(fill) } },
        { x, y, w, h: pill, r: pill / 2, paint: { kind: 'text', text: label, size: 12, line: pill, weight: 500, align: 'center', color: v(ink) } },
      ],
    });
    const surfacePaint: Paint = none;
    const tile: Bit[] = [
      { x: start, y: leadY, w: well, h: well, r: md, paint: { kind: 'box', fill: v('surfaces-surface2') } },
      { x: start + 11, y: leadY + 11, w: 18, h: 18, r: 0, paint: { kind: 'icon', d: RECEIPT, view: 24, stroke: 1.8, color: v('ink-secondary') } },
    ];

    // How far forward each piece stands. The hairline lies on the floor and the row just over it.
    // Over the row stand what lays the content out: the two columns, which paint nothing, and
    // the rail at the start edge. Over those, what the row shows: the well, then the
    // lines of text, each a little over the one under it, so the top line stands highest; at the
    // end the line under the value, the tag, the chevron and the value, each over the one before,
    // so no name's line passes over another piece. The press wash lies over all of it, and the
    // focus ring round the row's box over that.
    // The steps are chosen so that the names on each side stand in the order their pieces do and
    // their lines never cross.
    const at = {
      hairline: 0,
      surface: 0.3,
      text: 2.3,
      end: 2.5,
      rail: 2.8,
      under: 3.2,
      trailing: 3.5,
      chevron: 3.8,
      leading: 4,
      value: 4.25,
      // The lines of text stand well apart, so each is seen as a piece of its own.
      meta: 5.15,
      badge: 5.6,
      subtitle: 6.05,
      title: 6.5,
      press: 8.4,
      // The focus ring is in front of the wash, as the spec's order has it.
      focus: 9.3,
    };

    const whole: Rect = { x: -8, y: -8, w: W + 16, h: H + 16 };
    /** The start of the row, for the thin pieces there. */
    const startEdge: Rect = { x: -8, y: -6, w: 78, h: H + 13 };
    const lineFrame = (y: number, h: number, x2: number): Rect => ({ x: textX - 34, y: y - 16, w: x2 - textX + 70, h: h + 32 });
    const endFrame: Rect = { x: rcX - 30, y: rcY - 22, w: W - rcX + 38, h: rcH + 44 };

    const pieces: Piece[] = [
      {
        id: 'row-surface',
        label: 'Row',
        side: 'start',
        level: at.surface,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: 0,
        paint: surfacePaint,
        context: ['leading-slot', 'title', 'title-badge', 'subtitle', 'badge', 'meta', 'right-value', 'right-sub', 'trailing', 'chevron', 'bottom-hairline'],
        frame: whole,
        dims: [
          { kind: 'h', id: 'row-surface.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'row-surface.height', label: 'Height', token: 'at least rowH', y1: 0, y2: H, xa: W, xb: W, edge: W, side: 'end', level: 1 },
          nested
            ? { kind: 'h', id: 'row-surface.pad', label: 'Start padding', token: 'padScreen + listRowIcon + s2', x1: 0, x2: start, ya: H, yb: leadY + well, edge: H, side: 'below' }
            : { kind: 'h', id: 'row-surface.pad', label: 'Side padding', token: 'padScreen', x1: 0, x2: start, ya: H, yb: leadY + well, edge: H, side: 'below' },
          { kind: 'v', id: 'row-surface.top', label: 'Top padding', token: 's3', y1: 0, y2: pad, xa: W, xb: textX + tcW, edge: W, side: 'end' },
        ],
      },
      {
        id: 'bottom-hairline',
        label: 'Hairline',
        side: 'start',
        level: at.hairline,
        x: 0,
        y: H,
        w: W,
        h: 1,
        r: 0,
        paint: { kind: 'box', fill: v('hairlines-line') },
        context: ['row-surface'],
        frame: { x: -8, y: H - 24, w: W + 16, h: 34 },
        dims: [
          { kind: 'h', id: 'bottom-hairline.width', label: 'Width', x1: 0, x2: W, ya: H + 1, yb: H + 1, edge: H + 1, side: 'below' },
          { kind: 'v', id: 'bottom-hairline.height', label: 'Height', y1: H, y2: H + 1, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'rail',
        label: 'Rail',
        side: 'start',
        level: at.rail,
        x: gutter + 9 - 0.5,
        y: 0,
        w: 1,
        h: H + 1,
        r: 0,
        paint: nested ? { kind: 'box', fill: v('hairlines-line-strong') } : none,
        context: ['row-surface', 'bottom-hairline', 'leading-slot'],
        frame: startEdge,
        dims: [
          { kind: 'in', id: 'rail.width', label: 'Width', x1: gutter + 8.5, x2: gutter + 9.5, y: mid },
          { kind: 'h', id: 'rail.offset', label: 'Start', token: 'padScreen + 9 - 0.5', x1: 0, x2: gutter + 8.5, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'rail.height', label: 'Height', y1: 0, y2: H + 1, xa: gutter + 8.5, xb: gutter + 8.5, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'leading-slot',
        label: 'Leading',
        side: 'start',
        level: at.leading,
        x: start,
        y: leadY,
        w: well,
        h: well,
        r: md,
        paint: { kind: 'group', bits: tile },
        context: ['row-surface', 'title', 'subtitle', 'badge'],
        frame: { x: start - 22, y: leadY - 26, w: well + 12 + 52, h: well + 52 },
        dims: [
          { kind: 'h', id: 'leading-slot.well', label: 'Well', token: 'listRowWell', x1: start, x2: start + well, ya: leadY, yb: leadY, edge: leadY, side: 'above' },
          { kind: 'h', id: 'leading-slot.gap', label: 'Gap', token: 's3', x1: start + well, x2: textX, ya: leadY, yb: leadY, edge: leadY, side: 'above' },
          { kind: 'h', id: 'leading-slot.icon', label: 'Icon', token: 'listRowIcon', x1: start + 11, x2: start + 29, ya: leadY + 29, yb: leadY + 29, edge: leadY + well, side: 'below' },
          { kind: 'r', id: 'leading-slot.corner', label: 'Corner', token: 'radius.md', x: start, y: leadY, r: md },
        ],
      },
      {
        id: 'text-column',
        label: 'Text',
        side: 'end',
        level: at.text,
        x: textX,
        y: pad,
        w: tcW,
        h: tcH,
        r: 0,
        paint: none,
        context: ['title', 'title-badge', 'subtitle', 'badge', 'meta', 'leading-slot', 'right-value', 'right-sub'],
        frame: whole,
        dims: [
          { kind: 'h', id: 'text-column.width', label: 'Width', x1: textX, x2: textX + tcW, ya: pad, yb: pad, edge: 0, side: 'above' },
          { kind: 'v', id: 'text-column.top', label: 'Top padding', token: 's3', y1: 0, y2: pad, xa: textX, xb: textX, edge: 0, side: 'start' },
          { kind: 'h', id: 'text-column.gap', label: 'Gap', token: 's2', x1: textX + tcW, x2: rcX, ya: pad + tcH, yb: rcY + rcH, edge: H, side: 'below' },
        ],
      },
      {
        id: 'title',
        label: 'Title',
        side: 'start',
        level: at.title,
        x: textX,
        y: titleY,
        w: titleW,
        h: 24,
        r: 0,
        paint: text(titleText, 16, 24, 500, nested ? 'ink-secondary' : 'ink-primary'),
        context: ['title-badge', 'subtitle'],
        frame: lineFrame(titleY, 24, tbX + tbW),
        dims: [
          { kind: 'v', id: 'title.line', label: 'Line height', token: 'label 16/24', y1: titleY, y2: titleY + 24, xa: textX, xb: textX, edge: textX, side: 'start' },
          { kind: 'h', id: 'title.width', label: 'Width', x1: textX, x2: textX + titleW, ya: titleY, yb: titleY, edge: titleY, side: 'above' },
        ],
      },
      {
        id: 'title-badge',
        label: 'Title badge',
        side: 'end',
        level: at.title,
        x: tbX,
        y: tbY,
        w: tbW,
        h: pill,
        r: pill / 2,
        anchor: { x: tbX + tbW, y: tbY },
        paint: badge(tbX, tbY, tbW, 'New', 'info-soft', 'info-color'),
        context: ['title'],
        frame: { x: tbX - 40, y: titleY - 14, w: tbW + 70, h: 52 },
        dims: [
          { kind: 'h', id: 'title-badge.gap', label: 'Gap', token: 's2', x1: tbX - 8, x2: tbX, ya: titleY, yb: tbY, edge: titleY, side: 'above' },
          { kind: 'v', id: 'title-badge.height', label: 'Height', y1: tbY, y2: tbY + pill, xa: tbX + tbW, xb: tbX + tbW, edge: tbX + tbW, side: 'end' },
          { kind: 'h', id: 'title-badge.width', label: 'Width', x1: tbX, x2: tbX + tbW, ya: tbY + pill, yb: tbY + pill, edge: titleY + 24, side: 'below' },
        ],
      },
      {
        id: 'subtitle',
        label: 'Subtitle',
        side: 'start',
        level: at.subtitle,
        x: textX,
        y: subY,
        w: subW,
        h: 20,
        r: 0,
        paint: text(subText, 14, 20, 400, 'ink-secondary'),
        context: ['title', 'badge'],
        frame: lineFrame(titleY, subY + 20 - titleY, Math.max(textX + subW, textX + titleW)),
        dims: [
          { kind: 'v', id: 'subtitle.line', label: 'Line height', token: 'bodySmall 14/20', y1: subY, y2: subY + 20, xa: textX, xb: textX, edge: textX, side: 'start' },
          { kind: 'v', id: 'subtitle.gap', label: 'Gap', token: 'listRowLineGap', y1: titleY + 24, y2: subY, xa: textX + titleW, xb: textX + subW, edge: textX + Math.max(titleW, subW), side: 'end' },
        ],
      },
      {
        id: 'badge',
        label: 'Badge',
        side: 'start',
        level: at.badge,
        x: textX,
        y: badgeY,
        w: badgeW,
        h: pill,
        r: pill / 2,
        paint: badge(textX, badgeY, badgeW, 'Bonus', 'neutral-soft', 'ink-secondary'),
        context: ['subtitle', 'meta'],
        frame: lineFrame(subY, metaY - subY, textX + Math.max(subW, badgeW)),
        dims: [
          { kind: 'v', id: 'badge.gap', label: 'Gap', token: 's2', y1: subY + 20, y2: badgeY, xa: textX, xb: textX, edge: textX, side: 'start' },
          { kind: 'v', id: 'badge.height', label: 'Height', y1: badgeY, y2: badgeY + pill, xa: textX + badgeW, xb: textX + badgeW, edge: textX + badgeW, side: 'end' },
        ],
      },
      {
        id: 'meta',
        label: 'Meta',
        side: 'start',
        level: at.meta,
        x: textX,
        y: metaY,
        w: metaW,
        h: 20,
        r: 0,
        paint: text(metaText, 14, 20, 400, 'ink-secondary'),
        context: ['badge', 'row-surface'],
        frame: lineFrame(badgeY, H - badgeY, textX + Math.max(metaW, badgeW)),
        dims: [
          { kind: 'v', id: 'meta.line', label: 'Line height', token: 'bodySmall 14/20', y1: metaY, y2: metaY + 20, xa: textX, xb: textX, edge: textX, side: 'start' },
          { kind: 'v', id: 'meta.gap', label: 'Gap', token: 's1', y1: badgeY + pill, y2: metaY, xa: textX + badgeW, xb: textX + metaW, edge: textX + Math.max(badgeW, metaW), side: 'end' },
          { kind: 'v', id: 'meta.bottom', label: 'Bottom padding', token: 's3', y1: metaY + 20, y2: H, xa: textX + metaW, xb: textX + metaW, edge: textX + Math.max(badgeW, metaW), side: 'end' },
        ],
      },
      {
        id: 'right-column',
        label: 'End column',
        side: 'end',
        level: at.end,
        x: rcX,
        y: rcY,
        w: rcW,
        h: rcH,
        r: 0,
        paint: none,
        context: ['right-value', 'right-sub', 'trailing'],
        frame: endFrame,
        dims: [
          { kind: 'h', id: 'right-column.width', label: 'Width', x1: rcX, x2: rcEnd, ya: rcY, yb: rcY, edge: rcY, side: 'above' },
          { kind: 'v', id: 'right-column.height', label: 'Height', y1: rcY, y2: rcY + rcH, xa: rcX, xb: rcX, edge: rcX, side: 'start' },
          { kind: 'h', id: 'right-column.gap', label: 'Gap', token: 's2', x1: rcEnd, x2: trailX, ya: rcY + rcH, yb: trailY + pill, edge: rcY + rcH, side: 'below' },
        ],
      },
      {
        id: 'right-value',
        label: 'Value',
        side: 'end',
        level: at.value,
        x: valueX,
        y: rcY,
        w: valueW,
        h: 24,
        r: 0,
        paint: text(valueText, 16, 24, 500, 'ink-primary', true),
        context: ['right-sub'],
        frame: endFrame,
        dims: [
          { kind: 'v', id: 'right-value.line', label: 'Line height', token: 'label 16/24', y1: rcY, y2: rcY + 24, xa: valueX, xb: valueX, edge: rcX, side: 'start' },
          { kind: 'h', id: 'right-value.width', label: 'Width', x1: valueX, x2: rcEnd, ya: rcY, yb: rcY, edge: rcY, side: 'above' },
        ],
      },
      {
        id: 'right-sub',
        label: 'Under value',
        side: 'end',
        level: at.under,
        x: underX,
        y: rcY + 25,
        w: underW,
        h: 20,
        r: 0,
        paint: text(underText, 14, 20, 400, 'ink-secondary'),
        context: ['right-value'],
        frame: endFrame,
        dims: [
          { kind: 'v', id: 'right-sub.line', label: 'Line height', token: 'bodySmall 14/20', y1: rcY + 25, y2: rcY + rcH, xa: underX, xb: underX, edge: rcX, side: 'start' },
          { kind: 'v', id: 'right-sub.gap', label: 'Gap', token: 'listRowLineGap', y1: rcY + 24, y2: rcY + 25, xa: rcEnd, xb: rcEnd, edge: rcEnd, side: 'end' },
        ],
      },
      {
        id: 'trailing',
        label: 'Trailing',
        side: 'end',
        level: at.trailing,
        x: trailX,
        y: trailY,
        w: trailW,
        h: pill,
        r: pill / 2,
        paint: badge(trailX, trailY, trailW, 'PDF', 'neutral-soft', 'ink-secondary'),
        context: ['right-value', 'right-sub', 'chevron'],
        frame: { x: trailX - 30, y: trailY - 30, w: trailW + 60, h: pill + 60 },
        dims: [
          { kind: 'h', id: 'trailing.width', label: 'Width', x1: trailX, x2: trailX + trailW, ya: trailY, yb: trailY, edge: trailY, side: 'above' },
          { kind: 'v', id: 'trailing.height', label: 'Height', y1: trailY, y2: trailY + pill, xa: trailX + trailW, xb: trailX + trailW, edge: trailX + trailW, side: 'end' },
          { kind: 'h', id: 'trailing.gap', label: 'Gap', token: 's2', x1: rcEnd, x2: trailX, ya: rcY + rcH, yb: trailY + pill, edge: rcY + rcH, side: 'below' },
        ],
      },
      {
        id: 'chevron',
        label: 'Chevron',
        side: 'end',
        level: at.chevron,
        x: chevX,
        y: chevY,
        w: chevron,
        h: chevron,
        r: 0,
        // The glyph fills little of its box: the line ends at its point.
        anchor: { x: chevX + (15 / 24) * chevron, y: mid },
        paint: { kind: 'icon', d: CHEVRON, view: 24, stroke: 2, color: v('ink-quaternary') },
        context: ['trailing', 'row-surface'],
        frame: { x: trailX - 14, y: chevY - 26, w: W - trailX + 22, h: chevron + 52 },
        dims: [
          { kind: 'h', id: 'chevron.size', label: 'Size', x1: chevX, x2: chevX + chevron, ya: chevY, yb: chevY, edge: chevY, side: 'above' },
          { kind: 'h', id: 'chevron.gap', label: 'Gap', token: 's2', x1: trailX + trailW, x2: chevX, ya: trailY + pill, yb: chevY + chevron, edge: chevY + chevron, side: 'below' },
          { kind: 'h', id: 'chevron.pad', label: 'Side padding', token: 'padScreen', x1: chevX + chevron, x2: W, ya: chevY + chevron, yb: chevY + chevron, edge: chevY + chevron, side: 'below' },
        ],
      },
      {
        id: 'press-layer',
        label: 'Press layer',
        side: 'end',
        level: at.press,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: 0,
        anchor: { x: W, y: 0 },
        paint: pressed ? { kind: 'box', fill: share('ink-primary', 6) } : none,
        context: ['row-surface', 'leading-slot', 'title', 'title-badge', 'subtitle', 'badge', 'meta', 'right-value', 'right-sub', 'trailing', 'chevron', 'bottom-hairline'],
        frame: whole,
        dims: [
          { kind: 'h', id: 'press-layer.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'press-layer.height', label: 'Height', y1: 0, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        side: 'start',
        id: 'focus-ring',
        label: 'Focus ring',
        level: at.focus,
        x: boxX - 4,
        y: -4,
        w: W - 2 * boxX + 8,
        h: H + 8,
        r: boxR + 4,
        paint: state === 'focused' ? { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } } : none,
        context: ['row-surface', 'leading-slot'],
        frame: { x: -8, y: -8, w: 96, h: H + 16 },
        dims: [
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', x: boxX - 4, y: -4, r: boxR + 4 },
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', x1: boxX - 4, x2: boxX - 2, y: 24 },
          { kind: 'in', id: 'focus-ring.gap', label: 'Gap', token: 's1 / 2', x1: boxX - 2, x2: boxX, y: 24 + 12 },
          { kind: 'h', id: 'focus-ring.inset', label: 'Inset', token: 'padScreen - s2', x1: 0, x2: boxX, ya: H, yb: H, edge: H, side: 'below' },
        ],
      },
    ];
    return pieces;
  },
};

export default listRow;
