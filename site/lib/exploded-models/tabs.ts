import { none, v, type Bit, type Model, type Piece, type Rect } from '../exploded-types';

/** The sections with counts, as the counts variant above shows them: a badge after a label,
    "9+" above nine, and a section with none. */
const TABS: Array<{ text: string; count?: string }> = [
  { text: 'Requests', count: '3' },
  { text: 'Messages', count: '9+' },
  { text: 'Files' },
];

/** A share of a token, as the press wash is written. */
const share = (name: string, pct: number) => `color-mix(in srgb, ${v(name)} ${pct}%, transparent)`;

/** The three sections at a phone's width: they fit, so nothing scrolls and the gutters do not
    fade, and the rest of the rail stays empty. The spec's numbers at the comfortable density. A
    state chooses the third section, and the bar slides there; the press wash and the focus
    outline stand on the first section, where the gallery holds them. */
const tabs: Model = {
  id: 'tabs',
  name: 'Tabs',
  names: [
    { id: 'count', label: 'Count', side: 'end' },
    { id: 'label', label: 'Label', side: 'end' },
    { id: 'bar', label: 'Bar' },
    { id: 'focus-ring', label: 'Focus outline' },
    { id: 'press-layer', label: 'Press wash' },
    { id: 'item', label: 'Tab', side: 'end' },
    { id: 'scroll-viewport', label: 'Viewport', side: 'end' },
    { id: 'edge-fades', label: 'Edge fades', side: 'end' },
    { id: 'rail-surface', label: 'Rail' },
  ],
  gap: 44,
  states: [
    { id: 'first', label: 'First' },
    { id: 'third', label: 'Third' },
    { id: 'pressed', label: 'Pressed' },
    { id: 'focused', label: 'Focused' },
  ],
  build(env, state) {
    const chosen = state === 'third' ? 2 : 0;
    // The gallery holds a press or a focus on the chosen section, the one a person is on.
    const held = 0;
    const pressed = state === 'pressed';
    const focused = state === 'focused';

    // Across: the 20 gutter, then each tab its label, any count 8 after it, and 16 either side
    // (48 at least), 4 apart. A label is as wide as its bold form, so choosing moves nothing.
    const W = 390;
    const gutter = 20;
    const s1 = 4;
    const s2 = 8;
    const s4 = 16;
    const tap = 48;
    const bar = 3;
    const hairline = 1;
    const ring = s1 / 2;
    const n = TABS.length;
    const lw = TABS.map(({ text }) => Math.ceil(Math.max(env.text(text, 14, 500), env.text(text, 14, 700))));
    /** A count's number, and the room it takes: the number rounded up, 8 each side. */
    const nw = TABS.map(({ count }) => (count ? env.text(count, 12, 500) : 0));
    const cw = TABS.map(({ count }, i) => (count ? Math.ceil(nw[i]!) + 2 * s2 : 0));
    const room = cw.map((w) => (w ? s2 + w : 0));
    const iw = TABS.map((_, i) => Math.max(tap, lw[i]! + room[i]! + 2 * s4));
    const ix: number[] = [];
    let x = gutter;
    for (let i = 0; i < n; i++) {
      ix.push(x);
      x += iw[i]! + s1;
    }
    const ie = (i: number) => ix[i]! + iw[i]!;
    /** Each tab's content, the label and any count, is centred in it. */
    const lx = (i: number) => ix[i]! + (iw[i]! - lw[i]! - room[i]!) / 2;
    const cx = (i: number) => lx(i) + lw[i]! + s2;
    const contentEnd = (i: number) => lx(i) + lw[i]! + room[i]!;

    // Down: one line of tab type, 20, gives the 48 floor. The content is centred over the 3 kept
    // for the bar, which lies on the rail's bottom edge, over the hairline. A count is the
    // badge's small size, 18 tall, centred on the label's line.
    const line = 20;
    const badge = 18;
    const H = Math.max(tap, line + 2 * s1 + bar);
    const ly = (H - bar - line) / 2;
    const cy = ly + line / 2 - badge / 2;
    const by = H - bar;

    // The press wash and the focus outline stop at the bar's top, round on all four corners.
    const sm = Math.min(env.radius('sm'), by / 2);
    const counted = TABS.flatMap((tab, i) => (tab.count ? [i] : []));

    /** What the plate frames for a piece on one tab, close. The 110 across sets the
        magnification, three or four times; the plate then shows more than the frame, by a margin
        fixed on screen, so how far it reaches depends on the window: some 157 to 196 px across,
        for windows from about 1200 to 1920 wide. The middle is set so that, across that range,
        the whole tab is in view and the plate's inner edge falls between the tab's end and the
        next tab's label (for the last tab, between the one before's count and the tab's start),
        where nothing of either is cut. */
    const near = 157;
    const far = 196;
    const close = (i: number): Rect => {
      const mid = i < n - 1 ? (ie(i) - near / 2 + (lx(i + 1) - far / 2)) / 2 : (ix[i]! + near / 2 + (contentEnd(i - 1) + far / 2)) / 2;
      return { x: mid - 55, y: -8, w: 110, h: H + 16 };
    };
    const whole: Rect = { x: -8, y: -8, w: W + 16, h: H + 16 };

    // How far forward each piece stands. The rail lies on the floor; every piece the rail's
    // height stands a full step over the one under it, so none is drawn on another's face. The
    // bar, under the wash and the outline, stands over them; the labels, above it in the tab and
    // never over it, stand over it, and the counts beside them over those.
    const at = {
      rail: 0,
      fades: 1,
      viewport: 2,
      item: 3,
      press: 4,
      focus: 5,
      bar: 6,
      label: 6.6,
      count: 7.2,
    };

    const items: Bit[] = TABS.map((_, i) => ({ x: ix[i]!, y: 0, w: iw[i]!, h: H, r: 0, paint: none }));
    const last = ie(n - 1);

    const pieces: Piece[] = [
      {
        id: 'rail-surface',
        label: 'Rail',
        side: 'start',
        level: at.rail,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: 0,
        ground: true,
        paint: {
          kind: 'group',
          bits: [
            { x: 0, y: 0, w: W, h: H, r: 0, paint: { kind: 'box', fill: v('surfaces-paper') } },
            { x: 0, y: H - hairline, w: W, h: hairline, r: 0, paint: { kind: 'box', fill: v('hairlines-line') } },
          ],
        },
        context: [],
        // Its start, close: the 1 px hairline only reads magnified. It is full width, which is the
        // host's (390 here is the sample strip), so its width gets no figure.
        frame: { x: -8, y: -8, w: 72, h: H + 16 },
        dims: [
          { kind: 'v', id: 'rail-surface.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: H, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'rail-surface.hairline', label: 'Hairline', y1: H - hairline, y2: H, xa: 0, xb: 0, edge: 0, side: 'start', level: 1 },
        ],
      },
      {
        id: 'edge-fades',
        label: 'Edge fades',
        side: 'end',
        level: at.fades,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: 0,
        // A mask across each gutter. These three sections fit, so neither fades.
        paint: {
          kind: 'group',
          each: true,
          bits: [
            { x: 0, y: 0, w: gutter, h: H, r: 0, paint: none },
            { x: W - gutter, y: 0, w: gutter, h: H, r: 0, paint: none },
          ],
        },
        context: ['rail-surface', 'label'],
        frame: whole,
        dims: [
          { kind: 'h', id: 'edge-fades.start', label: 'Start fade', token: 'padScreen', x1: 0, x2: gutter, ya: H, yb: H, edge: H, side: 'below' },
          { kind: 'h', id: 'edge-fades.end', label: 'End fade', token: 'padScreen', x1: W - gutter, x2: W, ya: H, yb: H, edge: H, side: 'below' },
        ],
      },
      {
        id: 'scroll-viewport',
        label: 'Viewport',
        side: 'end',
        level: at.viewport,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: 0,
        paint: none,
        context: ['rail-surface', 'item', 'label'],
        frame: whole,
        // It spans the full width, the host's (a sample here), so its width gets no figure.
        dims: [
          { kind: 'h', id: 'scroll-viewport.start', label: 'Start padding', token: 'padScreen', x1: 0, x2: gutter, ya: H, yb: H, edge: H, side: 'below' },
          { kind: 'h', id: 'scroll-viewport.end', label: 'End padding', token: 'padScreen', x1: W - gutter, x2: W, ya: H, yb: H, edge: H, side: 'below' },
        ],
      },
      {
        id: 'item',
        label: 'Tab',
        side: 'end',
        level: at.item,
        x: ix[0]!,
        y: 0,
        w: last - ix[0]!,
        h: H,
        r: 0,
        paint: { kind: 'group', each: true, bits: items },
        context: ['rail-surface', 'label', 'count'],
        frame: close(0),
        dims: [
          { kind: 'v', id: 'item.height', label: 'Height', token: 'standardTapTarget', y1: 0, y2: H, xa: ix[0]!, xb: ix[0]!, edge: 0, side: 'start' },
          { kind: 'h', id: 'item.gutter', label: 'Gutter', token: 'padScreen', x1: 0, x2: ix[0]!, ya: H, yb: H, edge: H, side: 'below' },
          { kind: 'h', id: 'item.gap', label: 'Gap', token: 's1', x1: ie(0), x2: ix[1]!, ya: H, yb: H, edge: H, side: 'below' },
        ],
      },
      {
        id: 'press-layer',
        label: 'Press wash',
        side: 'start',
        level: at.press,
        x: ix[held]!,
        y: 0,
        w: iw[held]!,
        h: by,
        r: sm,
        paint: pressed ? { kind: 'box', fill: share('ink-primary', 6) } : none,
        context: ['rail-surface', 'label', 'count', 'bar'],
        frame: close(held),
        dims: [
          { kind: 'v', id: 'press-layer.height', label: 'Height', token: 'standardTapTarget - tabsBarThickness', y1: 0, y2: by, xa: ie(held), xb: ie(held), edge: ie(held), side: 'end' },
          { kind: 'r', id: 'press-layer.corner', label: 'Corner', token: 'radius.sm', x: ix[held]!, y: 0, r: sm },
        ],
      },
      {
        id: 'focus-ring',
        label: 'Focus outline',
        side: 'start',
        level: at.focus,
        x: ix[held]!,
        y: 0,
        w: iw[held]!,
        h: by,
        r: sm,
        paint: focused ? { kind: 'box', ring: { w: ring, color: v('selection-outline') } } : none,
        context: ['rail-surface', 'label', 'count', 'bar'],
        frame: close(held),
        dims: [
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', token: 's1 / 2', x1: ix[held]!, x2: ix[held]! + ring, y: ly + line / 2 },
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', token: 'radius.sm', x: ix[held]!, y: 0, r: sm },
        ],
      },
      {
        id: 'bar',
        label: 'Bar',
        side: 'start',
        level: at.bar,
        x: ix[chosen]!,
        y: by,
        w: iw[chosen]!,
        h: bar,
        r: bar,
        corners: 'top',
        paint: { kind: 'box', fill: v('selection-indicator') },
        context: ['rail-surface', 'item', 'label', 'count'],
        frame: close(chosen),
        // As long as the whole tab, padding and any count with it.
        dims: [
          { kind: 'v', id: 'bar.thickness', label: 'Thickness', token: 'tabsBarThickness', y1: by, y2: H, xa: ie(chosen), xb: ie(chosen), edge: ie(chosen), side: 'end' },
          { kind: 'h', id: 'bar.length', label: 'Length', token: 'tab width', x1: ix[chosen]!, x2: ie(chosen), ya: H, yb: H, edge: H, side: 'below' },
          { kind: 'r', id: 'bar.corner', label: 'Corner', token: 'tabsBarThickness', x: ix[chosen]!, y: by, r: bar },
        ],
      },
      {
        id: 'label',
        label: 'Label',
        side: 'end',
        level: at.label,
        x: lx(0),
        y: ly,
        w: lx(n - 1) + lw[n - 1]! - lx(0),
        h: line,
        r: 0,
        paint: {
          kind: 'group',
          each: true,
          bits: TABS.map(({ text }, i) => ({
            x: lx(i),
            y: ly,
            w: lw[i]!,
            h: line,
            r: 0,
            paint: {
              kind: 'text',
              text,
              size: 14,
              line,
              weight: i === chosen ? 700 : 500,
              align: 'center',
              color: v(i === chosen ? 'ink-primary' : 'ink-secondary'),
            },
          })),
        },
        context: ['rail-surface', 'item', 'bar', 'count'],
        frame: close(chosen),
        // The chosen tab's start padding, above it, and the line on its start side.
        dims: [
          { kind: 'v', id: 'label.line', label: 'Line height', token: 'tab 14/20', y1: ly, y2: ly + line, xa: lx(chosen), xb: lx(chosen), edge: ix[chosen]!, side: 'start' },
          { kind: 'h', id: 'label.pad', label: 'Side padding', token: 's4', x1: ix[chosen]!, x2: lx(chosen), ya: ly, yb: 0, edge: 0, side: 'above' },
        ],
      },
      {
        id: 'count',
        label: 'Count',
        side: 'end',
        level: at.count,
        x: cx(counted[0]!),
        y: cy,
        w: cx(counted.at(-1)!) + cw[counted.at(-1)!]! - cx(counted[0]!),
        h: badge,
        r: 0,
        // The badge's own pill: its number with 8 either side, round ends.
        paint: {
          kind: 'group',
          each: true,
          bits: counted.flatMap((i) => [
            { x: cx(i), y: cy, w: nw[i]! + 2 * s2, h: badge, r: badge / 2, paint: { kind: 'box', fill: v('neutral-soft') } } satisfies Bit,
            {
              x: cx(i) + s2,
              y: cy + (badge - 12) / 2,
              w: nw[i]!,
              h: 12,
              r: 0,
              paint: { kind: 'text', text: TABS[i]!.count!, size: 12, line: 12, weight: 500, color: v('ink-secondary'), tabular: true },
            } satisfies Bit,
          ]),
        },
        context: ['rail-surface', 'item', 'label'],
        frame: close(counted[0]!),
        // The first tab's count: its gap from the label, above, and its height on its end side.
        dims: [
          { kind: 'h', id: 'count.gap', label: 'Gap', token: 's2', x1: lx(counted[0]!) + lw[counted[0]!]!, x2: cx(counted[0]!), ya: cy, yb: cy, edge: 0, side: 'above' },
          { kind: 'v', id: 'count.height', label: 'Height', token: 'Badge sm', y1: cy, y2: cy + badge, xa: cx(counted[0]!) + nw[counted[0]!]! + 2 * s2, xb: cx(counted[0]!) + nw[counted[0]!]! + 2 * s2, edge: ie(counted[0]!), side: 'end' },
        ],
      },
    ];
    return pieces;
  },
};

export default tabs;
