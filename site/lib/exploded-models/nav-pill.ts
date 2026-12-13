import { none, v, type Bit, type Model, type Rect, type Solo } from '../exploded-types';

/** The glyphs, as lines on a 24 grid: home, pay, savings, time, team, and the settings grid. */
const GLYPHS = [
  'M4 10 12 3.5 20 10v10.5h-5.5v-6h-5v6H4Z',
  'M1.5 4.5h17v10h-17ZM10 7.25a2.25 2.25 0 1 0 0 4.5a2.25 2.25 0 1 0 0-4.5ZM22.5 8v11h-17',
  'M19.6 8.4 17.7 6.5c0-.5.1-1 .3-1.4.3-.8-.3-1.6-1.1-1.6-1.4 0-2.6.7-3.4 1.9H8.4C5.4 5.4 3 7.7 3 10.6c0 2.5 2 9.4 2 9.4h4.4v-1.9h3V20h4.4l1.5-4.9 2.7-.9V8.4ZM8.6 9h4.2M16.1 10.6h.01',
  'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18ZM12 7v5l3.5 2.5',
  'M12 6a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5ZM7 18.5V17a5 5 0 0 1 10 0v1.5ZM5.5 9a2 2 0 1 0 0 4a2 2 0 1 0 0-4ZM18.5 9a2 2 0 1 0 0 4a2 2 0 1 0 0-4ZM2 18.5v-1a3.5 3.5 0 0 1 3.5-3.5M22 18.5v-1a3.5 3.5 0 0 0-3.5-3.5',
];
const GRID = 'M3.5 3.5h7v7h-7ZM13.5 3.5h7v7h-7ZM3.5 13.5h7v7h-7ZM13.5 13.5h7v7h-7Z';

/** One value in light and another in dark, the way the token file chooses between them. */
const byTheme = (light: string, dark: string) => `var(--aura-if-theme-light, ${light}) var(--aura-if-theme-dark, ${dark})`;
/** The glass tints: a share of the primary ink, dark on light and pale on dark. */
const tint = (share: string) => `color-mix(in srgb, ${v('ink-primary')} ${share}, transparent)`;
/** The lit rim round each glass shape: a share of white. */
const rim = `color-mix(in srgb, ${v('ink-on-inverse')} ${byTheme('50%', '11%')}, transparent)`;

/** The bar at a phone's width, with five workspaces, the settings circle and an unread dot on
    Pay, as the first variant above shows it: the spec's numbers, no home indicator. A state opens
    another workspace, and the selector slides there. */
const navPill: Model = {
  id: 'nav-pill',
  name: 'Nav pill',
  names: [
    { id: 'focus-ring', label: 'Focus ring' },
    { id: 'semantics-hit-overlay', label: 'Tap areas', side: 'end' },
    { id: 'badge-dot', label: 'Dot', side: 'end' },
    { id: 'destination-icon', label: 'Icon', side: 'end' },
    { id: 'selection-indicator', label: 'Selector' },
    { id: 'destination-capsule', label: 'Capsule', side: 'end' },
    { id: 'config-satellite', label: 'Settings' },
    { id: 'scroll-edge-backdrop', label: 'Fade' },
  ],
  states: [
    { id: 'first', label: 'First' },
    { id: 'second', label: 'Second' },
    { id: 'third', label: 'Third' },
    { id: 'focused', label: 'Focused' },
  ],
  build(_env, state) {
    const chosen = state === 'second' ? 1 : state === 'third' ? 2 : 0;
    const focused = state === 'focused';

    // The dock region, 112 high with no home indicator: the fade rises 24 over the 88 high bar
    // region, which holds the 64 high row with 12 above and below it.
    const W = 390;
    const dock = 112;
    const out = 12;
    const rowH = 64;
    const bar = 60;
    const rowY = dock - out - rowH;
    const barY = rowY + (rowH - bar) / 2;
    const rise = 24;

    // Across: the settings circle at the start, 9 to the capsule, which takes the rest.
    const satX = out;
    const capX = satX + bar + 9;
    const capW = W - out - capX;
    const n = GLYPHS.length;
    const slot = capW / n;
    const capR = bar / 2;

    // The selector is its slot inset by s1, fully rounded.
    const s1 = 4;
    const selX = (i: number) => capX + i * slot + s1;
    const selY = barY + s1;
    const selW = slot - 2 * s1;
    const selH = bar - 2 * s1;
    const selR = Math.min(selW, selH) / 2;

    // A 24 glyph centred in each slot; the dot 3 past the top end corner of Pay's.
    const icon = 24;
    const icX = (i: number) => capX + i * slot + (slot - icon) / 2;
    const icY = barY + (bar - icon) / 2;
    const dot = 6;
    const dotX = icX(1) + icon + 3 - dot;
    const dotY = icY - 3;
    const satIcon = 22;
    const satIcX = satX + (bar - satIcon) / 2;
    const satIcY = barY + (bar - satIcon) / 2;

    // The ring stands 2 off the selector's resting shape and is 2 wide.
    const ring: Rect = { x: selX(chosen) - 4, y: selY - 4, w: selW + 8, h: selH + 8 };
    const ringR = Math.min(ring.w, ring.h) / 2;

    /** The point on a round shape's top start (or top end) at 45 degrees: where a name's line meets it. */
    const shoulder = (x: number, y: number, r: number, end = false) => ({ x: end ? x - r + r * Math.SQRT1_2 : x + r - r * Math.SQRT1_2, y: y + r - r * Math.SQRT1_2 });

    const restInk = byTheme(v('ink-tertiary'), v('ink-secondary'));
    const glyph = (i: number): Solo => ({ kind: 'icon', d: GLYPHS[i]!, view: 24, stroke: 1.8, color: i === chosen ? v('wayfinding-active') : restInk });
    const slots: Bit[] = GLYPHS.map((_, i) => ({ x: capX + i * slot, y: rowY, w: slot, h: rowH, r: 0, paint: none }));
    /** The open slot and a little of its neighbours: what the plate frames for the small pieces. */
    const close: Rect = { x: capX + chosen * slot - 22, y: barY - 10, w: slot + 44, h: bar + 20 };
    const sx = selX(chosen);

    return [
      {
        id: 'scroll-edge-backdrop',
        label: 'Fade',
        side: 'start',
        level: 0,
        x: 0,
        y: 0,
        w: W,
        h: dock,
        r: 0,
        paint: none,
        context: ['destination-capsule', 'config-satellite'],
        frame: { x: -4, y: -4, w: W + 8, h: dock + 8 },
        dims: [
          { kind: 'h', id: 'scroll-edge-backdrop.width', label: 'Width', token: 'full', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          { kind: 'v', id: 'scroll-edge-backdrop.height', label: 'Dock', token: '88 + navScrimRise', y1: 0, y2: dock, xa: 0, xb: 0, edge: 0, side: 'start' },
          { kind: 'v', id: 'scroll-edge-backdrop.rise', label: 'Rise', token: 'navScrimRise', y1: 0, y2: rise, xa: W, xb: W, edge: W, side: 'end' },
        ],
      },
      {
        id: 'destination-capsule',
        label: 'Capsule',
        side: 'end',
        level: 1,
        x: capX,
        y: barY,
        w: capW,
        h: bar,
        r: capR,
        anchor: shoulder(capX + capW, barY, capR, true),
        paint: { kind: 'box', fill: tint('4.7%'), ring: { w: 1, color: rim } },
        context: ['scroll-edge-backdrop', 'config-satellite'],
        frame: { x: capX - 31, y: rowY - 14, w: W - capX + 37, h: dock - rowY + 18 },
        dims: [
          { kind: 'h', id: 'destination-capsule.width', label: 'Width', token: 'available', x1: capX, x2: capX + capW, ya: barY, yb: barY, edge: barY, side: 'above' },
          { kind: 'v', id: 'destination-capsule.height', label: 'Height', token: 'navBarExtent', y1: barY, y2: barY + bar, xa: capX + capW - capR, xb: capX + capW - capR, edge: W, side: 'end' },
          { kind: 'r', id: 'destination-capsule.corner', label: 'Corner', token: 'navBarExtent / 2', x: capX, y: barY, r: capR },
          { kind: 'h', id: 'destination-capsule.inset', label: 'End inset', token: 'navHorizontalInset', x1: capX + capW, x2: W, ya: barY + capR, yb: dock, edge: dock, side: 'below' },
        ],
      },
      {
        id: 'selection-indicator',
        label: 'Selector',
        side: 'start',
        level: 2,
        x: sx,
        y: selY,
        w: selW,
        h: selH,
        r: selR,
        anchor: shoulder(sx, selY, selR),
        paint: { kind: 'box', fill: tint(byTheme('8.6%', '23.4%')), ring: { w: 1, color: rim } },
        context: ['destination-capsule', 'destination-icon'],
        frame: close,
        dims: [
          { kind: 'h', id: 'selection-indicator.width', label: 'Width', token: 'slot - 2 x s1', x1: sx, x2: sx + selW, ya: selY + selR, yb: selY + selR, edge: barY, side: 'above' },
          { kind: 'v', id: 'selection-indicator.height', label: 'Height', token: 'navBarExtent - 2 x s1', y1: selY, y2: selY + selH, xa: sx + selW / 2, xb: sx + selW / 2, edge: sx + selW + s1, side: 'end' },
          { kind: 'v', id: 'selection-indicator.inset', label: 'Inset', token: 's1', y1: selY + selH, y2: barY + bar, xa: sx + selW / 2, xb: sx + selW / 2, edge: sx - s1, side: 'start' },
          { kind: 'r', id: 'selection-indicator.corner', label: 'Corner', token: 'radius.pill', x: sx, y: selY, r: selR },
        ],
      },
      {
        id: 'destination-icon',
        label: 'Icon',
        side: 'end',
        level: 3,
        x: icX(0),
        y: icY,
        w: icX(n - 1) + icon - icX(0),
        h: icon,
        r: 0,
        paint: { kind: 'group', each: true, bits: GLYPHS.map((_, i) => ({ x: icX(i), y: icY, w: icon, h: icon, r: 0, paint: glyph(i) })) },
        context: ['destination-capsule', 'selection-indicator', 'badge-dot', 'semantics-hit-overlay'],
        frame: close,
        dims: [
          { kind: 'h', id: 'destination-icon.size', label: 'Size', token: 'navIcon', x1: icX(chosen), x2: icX(chosen) + icon, ya: icY, yb: icY, edge: barY, side: 'above' },
          { kind: 'v', id: 'destination-icon.top', label: 'From the top', token: 'centred', y1: barY, y2: icY, xa: icX(chosen), xb: icX(chosen), edge: sx - s1, side: 'start' },
          { kind: 'h', id: 'destination-icon.side', label: 'From the side', token: 'centred', x1: sx - s1, x2: icX(chosen), ya: barY + bar, yb: icY + icon, edge: barY + bar, side: 'below' },
        ],
      },
      {
        id: 'badge-dot',
        label: 'Dot',
        side: 'end',
        level: 4,
        x: dotX - 1,
        y: dotY - 1,
        w: dot + 2,
        h: dot + 2,
        r: dot / 2 + 1,
        paint: { kind: 'box', fill: v('negative-color'), ring: { w: 1, color: v('surfaces-paper') } },
        context: ['destination-icon'],
        frame: { x: icX(1) - 6, y: icY - 12, w: icon + 22, h: icon + 18 },
        dims: [
          { kind: 'h', id: 'badge-dot.size', label: 'Size', token: 'navBadgeDot', x1: dotX, x2: dotX + dot, ya: dotY, yb: dotY, edge: dotY - 1, side: 'above', level: 1 },
          { kind: 'in', id: 'badge-dot.ring', label: 'Ring', x1: dotX - 1, x2: dotX, y: dotY + dot / 2 },
          { kind: 'h', id: 'badge-dot.end', label: 'Past the end', x1: icX(1) + icon, x2: dotX + dot, ya: icY, yb: dotY + dot / 2, edge: dotY - 1, side: 'above' },
          { kind: 'v', id: 'badge-dot.top', label: 'Past the top', y1: dotY, y2: icY, xa: dotX + dot / 2, xb: icX(1) + icon, edge: dotX + dot + 1, side: 'end' },
        ],
      },
      {
        id: 'config-satellite',
        label: 'Settings',
        side: 'start',
        level: 1,
        x: satX,
        y: barY,
        w: bar,
        h: bar,
        r: bar / 2,
        anchor: shoulder(satX, barY, bar / 2),
        paint: {
          kind: 'group',
          bits: [
            { x: satX, y: barY, w: bar, h: bar, r: bar / 2, paint: { kind: 'box', fill: tint('4.7%'), ring: { w: 1, color: rim } } },
            { x: satIcX, y: satIcY, w: satIcon, h: satIcon, r: 0, paint: { kind: 'icon', d: GRID, view: 24, stroke: 1.8, color: v('ink-tertiary') } },
          ],
        },
        context: ['scroll-edge-backdrop', 'destination-capsule'],
        frame: { x: -6, y: rowY - 14, w: capX + 22, h: dock - rowY + 18 },
        dims: [
          { kind: 'h', id: 'config-satellite.size', label: 'Size', token: 'navBarExtent', x1: satX, x2: satX + bar, ya: barY + bar / 2, yb: barY + bar / 2, edge: barY, side: 'above', level: 1 },
          { kind: 'h', id: 'config-satellite.icon', label: 'Icon', token: 'navSatelliteIcon', x1: satIcX, x2: satIcX + satIcon, ya: satIcY, yb: satIcY, edge: barY, side: 'above' },
          { kind: 'h', id: 'config-satellite.inset', label: 'Side inset', token: 'navHorizontalInset', x1: 0, x2: satX, ya: dock, yb: barY + bar / 2, edge: dock, side: 'below' },
          { kind: 'h', id: 'config-satellite.gap', label: 'Gap', token: 'navSatelliteGap', x1: satX + bar, x2: capX, ya: barY + bar / 2, yb: barY + capR, edge: dock, side: 'below' },
        ],
      },
      {
        id: 'semantics-hit-overlay',
        label: 'Tap areas',
        side: 'end',
        level: 5,
        x: capX,
        y: rowY,
        w: capW,
        h: rowH,
        r: 0,
        paint: { kind: 'group', each: true, bits: slots },
        context: ['scroll-edge-backdrop', 'destination-capsule', 'destination-icon'],
        frame: { x: capX - 30, y: rowY - 12, w: 2 * slot + 60, h: dock - rowY + 16 },
        dims: [
          { kind: 'h', id: 'semantics-hit-overlay.width', label: 'Width', token: 'one share', x1: capX, x2: capX + slot, ya: rowY, yb: rowY, edge: rowY, side: 'above' },
          { kind: 'v', id: 'semantics-hit-overlay.height', label: 'Height', token: 'navHeight', y1: rowY, y2: rowY + rowH, xa: capX, xb: capX, edge: capX, side: 'start' },
          { kind: 'v', id: 'semantics-hit-overlay.below', label: 'Below', token: 'navHorizontalInset', y1: rowY + rowH, y2: dock, xa: capX + 2 * slot, xb: capX + 2 * slot, edge: capX + 2 * slot, side: 'end' },
        ],
      },
      {
        id: 'focus-ring',
        label: 'Focus ring',
        side: 'start',
        level: 6,
        ...ring,
        r: ringR,
        anchor: shoulder(ring.x, ring.y, ringR),
        paint: focused ? { kind: 'box', ring: { w: 2, color: v('wayfinding-focus') } } : none,
        context: ['destination-capsule', 'selection-indicator', 'destination-icon'],
        frame: close,
        dims: [
          { kind: 'in', id: 'focus-ring.stroke', label: 'Stroke', token: 's1 / 2', x1: ring.x, x2: ring.x + 2, y: ring.y + ring.h / 2 },
          { kind: 'in', id: 'focus-ring.gap', label: 'Gap', token: 's1 / 2', x1: ring.x + ring.w - 4, x2: ring.x + ring.w - 2, y: ring.y + ring.h / 2 },
          { kind: 'r', id: 'focus-ring.corner', label: 'Corner', token: 'radius.pill', x: ring.x, y: ring.y, r: ringR },
        ],
      },
    ];
  },
};

export default navPill;
