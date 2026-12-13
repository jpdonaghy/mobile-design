import { none, v, type Bit, type Model, type Piece, type Rect } from '../exploded-types';

const ARROW = 'M5 12h14M13 6l6 6-6 6';
const byTheme = (light: string, dark: string) => `var(--aura-if-theme-light, ${light}) var(--aura-if-theme-dark, ${dark})`;

/** The bar at the specimen's phone width, comfortable density, holding one full-width button. A
    state swaps the step the button names, or gives the bar a home indicator's inset, a sample. */
const pageFooter: Model = {
  id: 'page-footer',
  name: 'Page footer',
  names: [
    { id: 'child', label: 'Child', side: 'end' },
    { id: 'safe-area-padding', label: 'Safe-area padding' },
    { id: 'foot-surface', label: 'Foot surface' },
  ],
  gap: 44,
  states: [
    { id: 'approve', label: 'Approve' },
    { id: 'next', label: 'Next step' },
    { id: 'inset', label: 'Home bar' },
  ],
  build(env, state) {
    const W = 390;
    const padX = 20;
    const padTop = 20;
    const btnH = 48;
    const inset = state === 'inset';
    // 12 below the child, or the device's bottom inset when larger: 34 is a sample.
    const padBottom = inset ? 34 : 12;
    const H = padTop + btnH + padBottom;
    const md = env.radius('md');
    const label = state === 'next' ? 'Continue' : 'Approve';
    const next = state === 'next';

    const btn: Rect = { x: padX, y: padTop, w: W - 2 * padX, h: btnH };
    const textW = env.text(label, 16, 500);
    const icon = 20;
    const gap = 8;
    const run = next ? textW + gap + icon : textW;
    const tx = btn.x + (btn.w - run) / 2;
    const bits: Bit[] = [
      { ...btn, r: md, paint: { kind: 'box', fill: v('brand-primary') } },
      { x: tx, y: btn.y + 12, w: textW, h: 24, r: 0, paint: { kind: 'text', text: label, size: 16, line: 24, weight: 500, color: v('brand-ink') } },
    ];
    if (next) bits.push({ x: tx + textW + gap, y: btn.y + (btnH - icon) / 2, w: icon, h: icon, r: 0, paint: { kind: 'icon', d: ARROW, view: 24, stroke: 2, color: v('brand-ink') } });

    const whole: Rect = { x: -8, y: -8, w: W + 16, h: H + 16 };
    const at = { surface: 0, padding: 1.1, child: 2.2 };

    const pieces: Piece[] = [
      {
        id: 'foot-surface',
        label: 'Foot surface',
        side: 'start',
        level: at.surface,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: 0,
        ground: true,
        paint: {
          kind: 'group',
          bits: [
            { x: 0, y: 0, w: W, h: H, r: 0, paint: { kind: 'box', fill: byTheme(v('surfaces-surface'), v('surfaces-surface2')) } },
            { x: 0, y: 0, w: W, h: 1, r: 0, paint: { kind: 'box', fill: v('hairlines-line-strong') } },
          ],
        },
        context: [],
        frame: whole,
        dims: [
          { kind: 'h', id: 'foot-surface.width', label: 'Width', token: 'full', x1: 0, x2: W, ya: 0, yb: 0, edge: 0, side: 'above' },
          ...(inset ? [] : [{ kind: 'v' as const, id: 'foot-surface.height', label: 'Height', token: 'child + s5 + s3', y1: 0, y2: H, xa: W, xb: W, edge: W, side: 'end' as const }]),
          { kind: 'v', id: 'foot-surface.border', label: 'Top border', token: 'hairlines.lineStrong', y1: 0, y2: 1, xa: 0, xb: 0, edge: 0, side: 'start' },
        ],
      },
      {
        id: 'safe-area-padding',
        label: 'Safe-area padding',
        side: 'start',
        level: at.padding,
        x: 0,
        y: 0,
        w: W,
        h: H,
        r: 0,
        paint: none,
        context: ['foot-surface', 'child'],
        frame: whole,
        dims: [
          { kind: 'h', id: 'safe-area-padding.side', label: 'Side padding', token: 'padScreen', x1: 0, x2: padX, ya: H, yb: padTop + btnH, edge: H, side: 'below' },
          { kind: 'v', id: 'safe-area-padding.top', label: 'Top padding', token: 's5', y1: 0, y2: padTop, xa: 0, xb: padX, edge: 0, side: 'start' },
          // The bottom is the device's own inset when larger: 34 is a sample, so no figure for it then.
          ...(inset ? [] : [{ kind: 'v' as const, id: 'safe-area-padding.bottom', label: 'Bottom padding', token: 's3', y1: padTop + btnH, y2: H, xa: W - padX, xb: W, edge: W, side: 'end' as const }]),
        ],
      },
      {
        id: 'child',
        label: 'Child',
        side: 'end',
        level: at.child,
        x: btn.x,
        y: btn.y,
        w: btn.w,
        h: btn.h,
        r: md,
        paint: { kind: 'group', bits },
        context: ['safe-area-padding'],
        frame: { x: -8, y: -8, w: W + 16, h: padTop + btnH + 28 },
        dims: [
          { kind: 'h', id: 'child.width', label: 'Width', token: 'full - 2 x padScreen', x1: btn.x, x2: btn.x + btn.w, ya: btn.y, yb: btn.y, edge: 0, side: 'above' },
          { kind: 'v', id: 'child.height', label: 'Height', token: 'controlH', y1: btn.y, y2: btn.y + btnH, xa: btn.x + btn.w, xb: btn.x + btn.w, edge: btn.x + btn.w, side: 'end' },
        ],
      },
    ];
    return pieces;
  },
};

export default pageFooter;
