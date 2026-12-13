import { none, v, type Bit, type Model, type Piece, type Rect, type Solo } from '../exploded-types';

/** The glyphs, as lines on a 24 grid: the settled check, the neutral calendar and the chevron. */
const CHECK = 'M5 12.5 9.5 17 19 7.5';
const CALENDAR = 'M5 6h14v14H5ZM5 10.5h14M9 3.5v4M15 3.5v4';
const CHEVRON = 'M9.5 6.5 15 12l-5.5 5.5';

/** A share of a token, as the press wash is written. */
const share = (name: string, pct: number) => `color-mix(in srgb, ${v(name)} ${pct}%, transparent)`;

/** A box in the spec's 40 design box: x, y, w, h, corner. */
type Cut = [number, number, number, number, number];
/** One sheet of a paper scene: its outline, its card, its lift `k`, and the holes it is cut with,
    with the card that shows through them (the sheet under it, of the same outline). */
interface Sheet {
  box: Cut;
  card: string;
  k: number;
  holes?: Cut[];
  under?: string;
}

/** The document scene of the compact card's art slot, as the spec's Artwork reference writes it:
    its sheets back to front. */
const DOCUMENT: Sheet[] = [
  { box: [15, 4, 18, 28, 2.7], card: 'paper-cards-white', k: 0.4 },
  { box: [15, 4, 18, 28, 2.7], card: 'paper-cards-slate', k: 1, holes: [[17.7, 8.5, 12.6, 20, 1.1]], under: 'paper-cards-white' },
  { box: [21, 5.6, 6, 1.8, 0.8], card: 'paper-cards-ink', k: 0.06 },
  { box: [20, 13, 8, 2.8, 0.5], card: 'paper-cards-pale', k: 0.06 },
  { box: [20, 18, 5, 2.8, 0.5], card: 'paper-cards-pale', k: 0.06 },
  { box: [20, 24, 8, 2.8, 0.6], card: 'paper-cards-accent', k: 0.25 },
  { box: [5, 15, 14, 19, 1.3], card: 'paper-cards-pale', k: 0.3 },
  {
    box: [5, 15, 14, 19, 1.3],
    card: 'paper-cards-white',
    k: 0.8,
    holes: [
      [8, 19, 8, 2.6, 0.5],
      [8, 24, 8, 2.6, 0.5],
      [8, 29, 5, 2.6, 0.5],
    ],
    under: 'paper-cards-pale',
  },
];
/** The scene's place in the slot: `translate(-1.253 -1.253) scale(1.1186)`. */
const DOC_T = -1.253;
const DOC_S = 1.1186;
/** The paper's shadow (`shadows.paper`): three unblurred copies of a sheet, copy i moved
    (0.45 k i, 0.75 k i) and grown by half of 0.9 k i all round, in slot px after the scene's
    transform; at night a rim copy moved (-0.5, -0.6) lights the top and left edges. */
const COPIES = 3;
const COPY_X = 0.45;
const COPY_Y = 0.75;
const SPREAD = 0.9;
const RIM_X = -0.5;
const RIM_Y = -0.6;

/** How far the square end of a band across a round corner of radius r stands in from the corner's
    box, so the band ends where the curve crosses its middle. */
const trim = (r: number, band: number) => (band / 2 < r ? r - Math.sqrt(r * r - (r - band / 2) ** 2) : 0);
/** The bench draws a line of ink round a faint box more than 4 px across; a band of shadow is kept
    narrower, so it shows as the soft step it is. */
const THIN = 4;

/** A paper scene as flat boxes, in the slot at (ox, oy): each sheet's three shadow copies, its rim
    and its face, back to front, as the widget paints them. A copy is drawn as the part of it the
    face leaves showing: a band along the end and one along the bottom (with these lifts no copy
    shows at the top or the start), tucked a little under the face so its round corners are
    filled. The rim shows as a band along the top and one along the start. A hole shows the sheet
    under it, with the part of the copies and rim that falls inside it: a copy's hole is the hole
    moved with it and shrunk by its growth, so inside the hole the copy lies along its top and
    start, and the rim along its end and bottom. */
function paperScene(sheets: Sheet[], ox: number, oy: number): Bit[] {
  const bits: Bit[] = [];
  const at = ([x, y, w, h, r]: Cut) => ({ x: ox + DOC_T + x * DOC_S, y: oy + DOC_T + y * DOC_S, w: w * DOC_S, h: h * DOC_S, r: r * DOC_S });
  const box = (x0: number, y0: number, x1: number, y1: number, r: number, fill: string): void => {
    if (x1 - x0 > 0.01 && y1 - y0 > 0.01) bits.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, r, paint: { kind: 'box', fill } });
  };
  const shadow = v('charts-paper-shadow');
  const rim = v('charts-paper-rim');
  for (const sheet of sheets) {
    const s = at(sheet.box);
    const k = sheet.k;
    const [x1, y1] = [s.x + s.w, s.y + s.h];
    for (let i = 1; i <= COPIES; i++) {
      const grow = (SPREAD * k * i) / 2;
      const R = s.r + grow;
      const [cx0, cy0] = [s.x + COPY_X * k * i - grow, s.y + COPY_Y * k * i - grow];
      const [cx1, cy1] = [x1 + COPY_X * k * i + grow, y1 + COPY_Y * k * i + grow];
      const tuckX = Math.max(0, Math.min(s.r, THIN - (cx1 - x1)));
      const tuckY = Math.max(0, Math.min(s.r, THIN - (cy1 - y1)));
      const end = trim(R, cx1 - x1);
      box(x1 - tuckX, cy0 + end, cx1, cy1 - end, 0, shadow);
      box(cx0 + trim(R, cy1 - y1), y1 - tuckY, x1 - tuckX, cy1, 0, shadow);
    }
    const [rx0, ry0] = [s.x + RIM_X, s.y + RIM_Y];
    const tuck = Math.min(s.r, THIN + RIM_X);
    box(rx0, ry0 + trim(s.r, -RIM_X), s.x + tuck, y1 + RIM_Y - trim(s.r, -RIM_X), 0, rim);
    box(s.x + tuck, ry0, x1 + RIM_X - trim(s.r, -RIM_Y), s.y + Math.min(s.r, THIN + RIM_Y), 0, rim);
    bits.push({ x: s.x, y: s.y, w: s.w, h: s.h, r: s.r, paint: { kind: 'box', fill: v(sheet.card) } });
    for (const cut of sheet.holes ?? []) {
      const h = at(cut);
      const [hx1, hy1] = [h.x + h.w, h.y + h.h];
      bits.push({ ...h, paint: { kind: 'box', fill: v(sheet.under ?? sheet.card) } });
      for (let i = 1; i <= COPIES; i++) {
        const side = Math.min(h.x + SPREAD * k * i, hx1);
        box(h.x, h.y, side, hy1, 0, shadow);
        box(side, h.y, hx1, Math.min(h.y + (COPY_Y + SPREAD / 2) * k * i, hy1), 0, shadow);
      }
      box(hx1 + RIM_X, h.y, hx1, hy1, 0, rim);
      box(h.x, hy1 + RIM_Y, hx1 + RIM_X, hy1, 0, rim);
    }
  }
  return bits;
}

/** One value row as a full-width strip, the spec's own example: a settled receipt with its icon
    disc, its kicker, the detail under it and the value with its arrow, the whole column one
    pressable. The states are that column pressed, the row with nothing waiting, and a compact
    card, the one kind where the face, the art and the title stand: a compact card holds a
    headline, never a value. The spec's part list leaves out the support line, the action and
    the card's lane: they are not drawn. The card's shadow, a blur, cannot be drawn; the paper
    shadows of its art are hard-edged copies, and are. */
const actionRow: Model = {
  id: 'action-row',
  name: 'Action row',
  names: [
    { id: 'press-layer', label: 'Press layer', side: 'end' },
    { id: 'chevron', label: 'Arrow', side: 'end' },
    { id: 'content-column', label: 'Text', side: 'end' },
    { id: 'face', label: 'Face', side: 'end' },
    { id: 'surface', label: 'Surface', side: 'end' },
    { id: 'title', label: 'Title' },
    { id: 'kicker', label: 'Kicker' },
    { id: 'kicker-detail', label: 'Detail' },
    { id: 'value', label: 'Value' },
    { id: 'artwork', label: 'Art' },
    { id: 'icon', label: 'Icon' },
    { id: 'leading-icon-disc', label: 'Icon disc' },
  ],
  gap: 40,
  states: [
    { id: 'rest', label: 'Rest' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'neutral', label: 'Neutral' },
    { id: 'compact', label: 'Compact' },
  ],
  build(env, state) {
    const pressed = state === 'pressed';
    const neutral = state === 'neutral';
    const compact = state === 'compact';
    const strip = !compact;

    // The strip, across: padScreen, the 40 disc, s5, the content column, then s2 and the text
    // button the action is, whose label and its two 8 paddings take the end. Down: s3, the column
    // (kicker, s1, detail, s1, value, s1, support), s3. The disc is centred on the column.
    const W = 400;
    const padX = 20;
    const padY = 12;
    const s1 = 4;
    const s2 = 8;
    const disc = 40;
    const glyph = 20;
    const discX = padX;
    const colX = discX + disc + 20;
    const action = 16 + env.text('Unapprove', 16, 500);
    const colW = W - padX - s2 - action - colX;
    const colY = padY;
    const kickerY = colY;
    const detailY = kickerY + 20 + s1;
    const valueY = detailY + 20 + s1;
    const supportY = valueY + 28 + s1;
    const colH = supportY + 20 - colY;
    const H = colY + colH + padY;
    const discY = colY + (colH - disc) / 2;
    const iconX = discX + (disc - glyph) / 2;
    const iconY = discY + (disc - glyph) / 2;

    const kickerText = 'Period total';
    const detailText = 'Aug 10 – 23';
    const valueText = '38:00';
    const kickerW = env.text(kickerText, 14, 500);
    const detailW = env.text(detailText, 14, 400);
    // The value is set with tabular figures: a digit is measured as a 4, whose own width is the
    // face's tabular one.
    const valueW = env.text(valueText.replace(/[0-9]/g, '4'), 24, 700, -0.24);
    const chevX = colX + valueW + s2;
    const chevY = valueY + (28 - glyph) / 2;
    const lineW = Math.max(kickerW, detailW, valueW + s2 + glyph);

    // The compact card: a face as wide as the card less its 92 lane, 16 above and below, 18 at
    // the sides; the 40 art, 12, then the title over the support, 6 apart. The art is centred on
    // that column.
    const lane = 92;
    const faceW = W - lane;
    const inset = 18;
    const block = 16;
    const art = 40;
    const titleX = inset + art + 12;
    const titleY = block;
    const textH = 24 + 6 + 20;
    const CH = block + textH + block;
    const artX = inset;
    const artY = block + (textH - art) / 2;
    const titleText = 'Add a receipt';
    const titleW = env.text(titleText, 16, 500);

    const rLg = env.radius('lg');
    const rSm = env.radius('sm');

    const text = (value: string, size: number, line: number, weight: number, color: string, extra: { track?: number; tabular?: boolean } = {}): Solo => ({
      kind: 'text',
      text: value,
      size,
      line,
      weight,
      color: v(color),
      ...extra,
    });

    // How far forward each piece stands. The surface lies on the floor; the disc and its glyph
    // stand clear of its back edge, so their lines reach them in the open. Then the face that
    // holds the card's art, the column and the art on it, the press wash over the column, and
    // the lines of the column, the top one highest. The title stands highest of all: in the card
    // it is where the strip's kicker and detail are, and the spec puts it in front of them. The
    // steps are chosen so that no name's line runs along another piece's edge.
    const at = {
      surface: 0,
      disc: 0.95,
      icon: 1.4,
      face: 2.15,
      column: 2.55,
      art: 2.75,
      press: 3.45,
      value: 4,
      detail: 4.45,
      kicker: 4.9,
      title: 5.5,
    };

    const stripWhole: Rect = { x: -8, y: -8, w: W + 16, h: H + 16 };
    const cardWhole: Rect = { x: -8, y: -8, w: W + 16, h: CH + 16 };
    /** The start of the column, where the lines of text stand. */
    const lines = (y: number, h: number): Rect => ({ x: colX - 40, y, w: lineW + 80, h });
    const cardStart: Rect = { x: -8, y: -8, w: titleX + titleW + 16, h: CH + 16 };

    const surfaceFill = neutral ? v('surfaces-paper') : `color-mix(in srgb, ${v('brand-soft')} 18%, ${v('surfaces-paper')})`;
    const surfaceBits: Bit[] = [
      { x: 0, y: 0, w: W, h: H, r: 0, paint: { kind: 'box', fill: surfaceFill } },
      { x: 0, y: 0, w: W, h: 1, r: 0, paint: { kind: 'box', fill: v('hairlines-line') } },
      { x: 0, y: H - 1, w: W, h: 1, r: 0, paint: { kind: 'box', fill: v('hairlines-line') } },
    ];
    const artBits = paperScene(DOCUMENT, artX, artY);

    const pieces: Piece[] = [
      strip
        ? {
            id: 'surface',
            label: 'Surface',
            side: 'end',
            level: at.surface,
            x: 0,
            y: 0,
            w: W,
            h: H,
            r: 0,
            ground: true,
            paint: { kind: 'group', bits: surfaceBits },
            context: [],
            frame: stripWhole,
            dims: [
              { kind: 'h', id: 'surface.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
              { kind: 'v', id: 'surface.height', label: 'Height', y1: 0, y2: H, xa: W, xb: W, edge: W, side: 'end' },
              { kind: 'v', id: 'surface.border', label: 'Border', y1: 0, y2: 1, xa: 0, xb: 0, edge: 0, side: 'start' },
            ],
          }
        : {
            id: 'surface',
            label: 'Surface',
            side: 'end',
            level: at.surface,
            x: 0,
            y: 0,
            w: W,
            h: CH,
            r: rLg,
            ground: true,
            paint: { kind: 'box', fill: v('surfaces-surface'), ring: { w: 1, color: v('hairlines-line') } },
            context: [],
            frame: cardWhole,
            dims: [
              { kind: 'h', id: 'surface.width', label: 'Width', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
              { kind: 'v', id: 'surface.height', label: 'Height', y1: 0, y2: CH, xa: W, xb: W, edge: W, side: 'end' },
              { kind: 'r', id: 'surface.corner', label: 'Corner', token: 'radius.lg', x: 0, y: 0, r: rLg },
              { kind: 'in', id: 'surface.border', label: 'Border', x1: 0, x2: 1, y: CH / 2 },
            ],
          },
      {
        id: 'leading-icon-disc',
        label: 'Icon disc',
        side: 'start',
        level: at.disc,
        x: discX,
        y: discY,
        w: disc,
        h: disc,
        r: disc / 2,
        paint: strip ? { kind: 'box', fill: v(neutral ? 'surfaces-surface2' : 'positive-color') } : none,
        context: ['surface', 'icon', 'kicker', 'kicker-detail', 'value', 'chevron'],
        frame: { x: -8, y: 0, w: chevX + glyph + 16, h: H },
        dims: [
          { kind: 'h', id: 'leading-icon-disc.size', label: 'Disc', token: 's8', x1: discX, x2: discX + disc, ya: discY, yb: discY, edge: discY, side: 'above' },
          { kind: 'h', id: 'leading-icon-disc.pad', label: 'Side padding', token: 'padScreen', x1: 0, x2: discX, ya: discY + disc, yb: discY + disc, edge: discY + disc, side: 'below' },
          { kind: 'h', id: 'leading-icon-disc.gap', label: 'Gap', token: 's5', x1: discX + disc, x2: colX, ya: discY + disc, yb: discY + disc, edge: discY + disc, side: 'below' },
        ],
      },
      {
        id: 'icon',
        label: 'Icon',
        side: 'start',
        level: at.icon,
        x: iconX,
        y: iconY,
        w: glyph,
        h: glyph,
        r: 0,
        paint: strip
          ? { kind: 'icon', d: neutral ? CALENDAR : CHECK, view: 24, stroke: 2, color: v(neutral ? 'ink-tertiary' : 'surfaces-paper') }
          : none,
        context: ['leading-icon-disc'],
        frame: { x: discX - 12, y: discY - 12, w: disc + 24, h: disc + 24 },
        dims: [
          { kind: 'h', id: 'icon.size', label: 'Size', token: 's5', x1: iconX, x2: iconX + glyph, ya: iconY, yb: iconY, edge: discY, side: 'above' },
          { kind: 'v', id: 'icon.height', label: 'Height', y1: iconY, y2: iconY + glyph, xa: iconX + glyph, xb: iconX + glyph, edge: discX + disc, side: 'end' },
        ],
      },
      {
        id: 'face',
        label: 'Face',
        side: 'end',
        level: at.face,
        x: 0,
        y: 0,
        w: faceW,
        h: CH,
        r: 0,
        paint: none,
        context: ['surface', 'artwork', 'title'],
        frame: cardWhole,
        dims: [
          { kind: 'h', id: 'face.width', label: 'Width', x1: 0, x2: faceW, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'h', id: 'face.lane', label: 'Lane', token: 'actionRowLaneWidth', x1: faceW, x2: W, ya: CH, yb: CH, edge: CH, side: 'below' },
          { kind: 'v', id: 'face.top', label: 'Top padding', token: 'actionRowCompactBlock', y1: 0, y2: titleY, xa: titleX + titleW, xb: titleX + titleW, edge: titleX + titleW, side: 'end' },
        ],
      },
      {
        id: 'artwork',
        label: 'Art',
        side: 'start',
        level: at.art,
        x: artX,
        y: artY,
        w: art,
        h: art,
        r: 0,
        paint: compact ? { kind: 'group', bits: artBits } : none,
        context: ['surface', 'title'],
        frame: cardStart,
        dims: [
          { kind: 'h', id: 'artwork.size', label: 'Art', token: 'actionRowArt', x1: artX, x2: artX + art, ya: artY, yb: artY, edge: artY, side: 'above' },
          { kind: 'h', id: 'artwork.pad', label: 'Side padding', token: 'actionRowInset', x1: 0, x2: artX, ya: artY + art, yb: artY + art, edge: artY + art, side: 'below' },
          { kind: 'h', id: 'artwork.gap', label: 'Gap', token: 'actionRowCompactArtGap', x1: artX + art, x2: titleX, ya: artY + art, yb: titleY + 24, edge: artY + art, side: 'below' },
        ],
      },
      {
        id: 'content-column',
        label: 'Text',
        side: 'end',
        level: at.column,
        x: colX,
        y: colY,
        w: colW,
        h: colH,
        r: 0,
        // The press wash stands over its top: the line ends low on its end edge, in the clear.
        anchor: { x: colX + colW, y: colY + 0.7 * colH },
        paint: none,
        context: ['surface', 'leading-icon-disc', 'icon', 'kicker', 'kicker-detail', 'value', 'chevron'],
        frame: stripWhole,
        dims: [
          { kind: 'v', id: 'content-column.height', label: 'Height', y1: colY, y2: colY + colH, xa: colX + colW, xb: colX + colW, edge: colX + colW, side: 'end' },
          { kind: 'v', id: 'content-column.top', label: 'Top padding', token: 's3', y1: 0, y2: colY, xa: colX, xb: colX, edge: colX, side: 'start' },
          { kind: 'h', id: 'content-column.gap', label: 'Gap', token: 's5', x1: discX + disc, x2: colX, ya: discY + disc, yb: colY + colH, edge: colY + colH, side: 'below' },
        ],
      },
      {
        id: 'press-layer',
        label: 'Press layer',
        side: 'end',
        level: at.press,
        x: colX,
        y: colY,
        w: colW,
        h: colH,
        r: rSm,
        anchor: { x: colX + colW, y: colY },
        paint: pressed ? { kind: 'box', fill: share('ink-primary', 6) } : none,
        // The value it opens stands faintly on it; the lines over the corner are left off, so the
        // corner's measure is clear.
        context: ['surface', 'value', 'chevron'],
        frame: { x: colX - 24, y: -8, w: colW + 48, h: H + 16 },
        dims: [
          { kind: 'v', id: 'press-layer.height', label: 'Height', token: 'at least controlH', y1: colY, y2: colY + colH, xa: colX + colW, xb: colX + colW, edge: colX + colW, side: 'end' },
          { kind: 'r', id: 'press-layer.corner', label: 'Corner', token: 'radius.sm', x: colX, y: colY, r: rSm },
        ],
      },
      {
        id: 'kicker',
        label: 'Kicker',
        side: 'start',
        level: at.kicker,
        x: colX,
        y: kickerY,
        w: kickerW,
        h: 20,
        r: 0,
        paint: strip ? text(kickerText, 14, 20, 500, 'ink-secondary') : none,
        context: ['kicker-detail'],
        frame: lines(-4, 64),
        dims: [
          { kind: 'v', id: 'kicker.line', label: 'Line height', token: 'kicker 14/20', y1: kickerY, y2: kickerY + 20, xa: colX, xb: colX, edge: colX, side: 'start' },
          { kind: 'v', id: 'kicker.gap', label: 'Gap below', token: 's1', y1: kickerY + 20, y2: detailY, xa: colX + kickerW, xb: colX + detailW, edge: colX + Math.max(kickerW, detailW), side: 'end' },
        ],
      },
      {
        id: 'kicker-detail',
        label: 'Detail',
        side: 'start',
        level: at.detail,
        x: colX,
        y: detailY,
        w: detailW,
        h: 20,
        r: 0,
        paint: strip ? text(detailText, 14, 20, 400, 'ink-secondary') : none,
        context: ['kicker', 'value', 'chevron'],
        frame: lines(4, 92),
        dims: [
          { kind: 'v', id: 'kicker-detail.line', label: 'Line height', token: 'bodySmall 14/20', y1: detailY, y2: detailY + 20, xa: colX, xb: colX, edge: colX, side: 'start' },
          { kind: 'v', id: 'kicker-detail.gap', label: 'Gap below', token: 's1', y1: detailY + 20, y2: valueY, xa: colX + detailW, xb: chevX + glyph, edge: chevX + glyph, side: 'end' },
        ],
      },
      {
        id: 'title',
        label: 'Title',
        side: 'start',
        level: at.title,
        x: titleX,
        y: titleY,
        w: titleW,
        h: 24,
        r: 0,
        paint: compact ? text(titleText, 16, 24, 500, 'ink-primary') : none,
        context: ['surface', 'artwork'],
        frame: cardStart,
        dims: [
          { kind: 'v', id: 'title.line', label: 'Line height', token: 'bodyStrong 16/24', y1: titleY, y2: titleY + 24, xa: titleX + titleW, xb: titleX + titleW, edge: titleX + titleW, side: 'end' },
          { kind: 'v', id: 'title.top', label: 'Top padding', token: 'actionRowCompactBlock', y1: 0, y2: titleY, xa: titleX, xb: titleX, edge: titleX, side: 'start' },
          { kind: 'h', id: 'title.gap', label: 'Gap', token: 'actionRowCompactArtGap', x1: artX + art, x2: titleX, ya: artY + art, yb: titleY + 24, edge: artY + art, side: 'below' },
        ],
      },
      {
        id: 'value',
        label: 'Value',
        side: 'start',
        level: at.value,
        x: colX,
        y: valueY,
        w: valueW,
        h: 28,
        r: 0,
        paint: strip ? text(valueText, 24, 28, 700, 'ink-primary', { track: -0.24, tabular: true }) : none,
        context: ['surface', 'kicker-detail', 'chevron'],
        frame: lines(30, 94),
        dims: [
          { kind: 'v', id: 'value.line', label: 'Line height', token: 'headlineSmall 24/28', y1: valueY, y2: valueY + 28, xa: colX, xb: colX, edge: colX, side: 'start' },
          { kind: 'v', id: 'value.gap', label: 'Gap above', token: 's1', y1: detailY + 20, y2: valueY, xa: colX + detailW, xb: chevX + glyph, edge: chevX + glyph, side: 'end' },
          { kind: 'h', id: 'value.arrow', label: 'Gap to arrow', token: 's2', x1: colX + valueW, x2: chevX, ya: valueY + 28, yb: chevY + glyph, edge: valueY + 28, side: 'below' },
        ],
      },
      {
        id: 'chevron',
        label: 'Arrow',
        side: 'end',
        level: at.value,
        x: chevX,
        y: chevY,
        w: glyph,
        h: glyph,
        r: 0,
        // The glyph fills little of its box: the line ends at its point.
        anchor: { x: chevX + (15 / 24) * glyph, y: chevY + glyph / 2 },
        paint: strip ? { kind: 'icon', d: CHEVRON, view: 24, stroke: 2, color: v('ink-quaternary') } : none,
        context: ['surface', 'value'],
        frame: { x: colX - 20, y: valueY - 20, w: chevX + glyph + 40 - colX, h: 28 + 40 },
        dims: [
          { kind: 'v', id: 'chevron.size', label: 'Size', token: 's5', y1: chevY, y2: chevY + glyph, xa: chevX + glyph, xb: chevX + glyph, edge: chevX + glyph, side: 'end' },
          { kind: 'h', id: 'chevron.gap', label: 'Gap', token: 's2', x1: colX + valueW, x2: chevX, ya: valueY + 28, yb: chevY + glyph, edge: valueY + 28, side: 'below' },
        ],
      },
    ];
    return pieces;
  },
};

export default actionRow;
